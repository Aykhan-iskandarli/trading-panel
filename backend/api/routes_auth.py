"""Login (see api/auth.py and api/users.py).

GET  /api/auth/me              login on? who is logged in? Google offered?
POST /api/auth/register        email, password, name, news, invite -> code emailed (no session yet);
                               with AUTH_EMAIL_VERIFY=0: session cookie at once, no code
POST /api/auth/verify          email, code -> address confirmed, session cookie
POST /api/auth/login           email, password -> session cookie (403 not_verified: confirm first)
POST /api/auth/resend          email, purpose (verify | reset) -> a new code (at most once a minute)
POST /api/auth/forgot          email -> a reset code if the account exists (the answer never says)
POST /api/auth/reset           email, code, password -> new password, other sessions end
POST /api/auth/google          Google ID token -> session cookie (account made or linked)
GET  /api/auth/invite/{code}   is this Mentorship invite link on, and its name
POST /api/auth/logout          forget the session
"""
from __future__ import annotations

import logging
import threading
import time

import requests
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from . import mailer
from .auth import (
    COOKIE, SESSION_DAYS, auth_settings, current_user, forget_user, new_session, session_from_scope, sign_session,
)
from .users import AuthError, User, admin_emails, check_password, norm_email, user_store

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/auth")

MIN_PASSWORD = 8
LOGIN_FAILS = 10                  # wrong passwords per email within LOGIN_WINDOW
LOGIN_WINDOW = 15 * 60
GOOGLE_TOKENINFO = "https://oauth2.googleapis.com/tokeninfo"
GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}

_fails: dict[str, list[float]] = {}
_fails_lock = threading.Lock()


class RegisterIn(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=256)
    name: str = Field(default="", max_length=80)
    news: bool = False
    invite: str | None = Field(default=None, max_length=64)
    lang: str = "az"


class VerifyIn(BaseModel):
    email: str = Field(max_length=254)
    code: str = Field(max_length=12)


class LoginIn(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=256)


class ResendIn(BaseModel):
    email: str = Field(max_length=254)
    purpose: str = "verify"
    lang: str = "az"


class ForgotIn(BaseModel):
    email: str = Field(max_length=254)
    lang: str = "az"


class ResetIn(BaseModel):
    email: str = Field(max_length=254)
    code: str = Field(max_length=12)
    password: str = Field(max_length=256)


class GoogleIn(BaseModel):
    credential: str = Field(max_length=8192)
    news: bool = False
    invite: str | None = Field(default=None, max_length=64)


def _secure(request: Request) -> bool:
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    return proto.split(",")[0].strip() == "https"


def _valid_email(email: str) -> bool:
    local, _, domain = email.partition("@")
    return bool(local) and "." in domain and " " not in email and len(email) <= 254


def _open_session(user: User, request: Request, response: Response) -> dict:
    store = user_store()
    store.touch_login(user.id)
    forget_user(user.id)
    session = new_session(user)
    response.set_cookie(COOKIE, sign_session(session, auth_settings().secret), max_age=SESSION_DAYS * 86400,
                        httponly=True, samesite="lax", secure=_secure(request), path="/")
    return {"user": user.public()}


def _fail(err: AuthError) -> HTTPException:
    return HTTPException(err.status, err.detail)


async def _send(email: str, purpose: str, lang: str) -> None:
    code = user_store().new_code(email, purpose)
    try:
        await run_in_threadpool(mailer.send_code, email, code, purpose, lang)
    except Exception:  # noqa: BLE001 - the mail server's error is logged, the user is told to retry
        log.exception("sending the %s code to %s failed", purpose, email)
        raise HTTPException(502, "mail_failed") from None


def _too_many(email: str) -> bool:
    now = time.time()
    with _fails_lock:
        recent = [t for t in _fails.get(email, []) if now - t < LOGIN_WINDOW]
        _fails[email] = recent
        return len(recent) >= LOGIN_FAILS


def _count_fail(email: str) -> None:
    with _fails_lock:
        _fails.setdefault(email, []).append(time.time())


@router.get("/me")
def me(request: Request) -> dict:
    cfg = auth_settings()
    user = current_user(session_from_scope(request.scope, cfg.secret)) if cfg.enabled else None
    return {
        "enabled": cfg.enabled,
        "configured": True,
        "google_client_id": cfg.google_client_id or None,
        "email_verify": cfg.email_verify,
        "user": user.public() if user else None,
    }


@router.post("/register")
async def register(body: RegisterIn, request: Request, response: Response) -> dict:
    email = norm_email(body.email)
    if not _valid_email(email):
        raise HTTPException(400, "email")
    if len(body.password) < MIN_PASSWORD:
        raise HTTPException(400, "weak_password")
    store = user_store()
    # Admin addresses always prove the email with a code, even while verification is off.
    verify_off = not auth_settings().email_verify and email not in admin_emails()
    # Without the code nobody proves the address: an existing account is never overwritten.
    if verify_off and store.by_email(email) is not None:
        raise HTTPException(409, "email_taken")
    try:
        user = store.register(email, body.password, body.name.strip()[:80], body.news, body.invite)
    except AuthError as e:
        raise _fail(e) from None
    if verify_off:
        return _open_session(user, request, response)
    try:
        await _send(email, "verify", body.lang)
    except AuthError:
        pass                           # asked again within a minute: the code sent before still works
    return {"ok": True}


@router.post("/verify")
def verify(body: VerifyIn, request: Request, response: Response) -> dict:
    store = user_store()
    user = store.by_email(body.email)
    if user is None:
        raise HTTPException(400, "code_expired")
    try:
        store.use_code(user.email, "verify", body.code)
    except AuthError as e:
        raise _fail(e) from None
    store.mark_verified(user.id)
    return _open_session(store.by_id(user.id), request, response)  # type: ignore[arg-type]


@router.post("/login")
async def login(body: LoginIn, request: Request, response: Response) -> dict:
    email = norm_email(body.email)
    if _too_many(email):
        raise HTTPException(429, "too_many")
    store = user_store()
    user = store.by_email(email)
    ok = await run_in_threadpool(check_password, body.password, user.password_hash if user else None)
    if not user or not ok:
        _count_fail(email)
        raise HTTPException(401, "bad_credentials")
    if not user.verified and (auth_settings().email_verify or email in admin_emails()):
        raise HTTPException(403, "not_verified")
    return _open_session(user, request, response)


@router.post("/resend")
async def resend(body: ResendIn) -> dict:
    purpose = "reset" if body.purpose == "reset" else "verify"
    user = user_store().by_email(body.email)
    wanted = user is not None and (purpose == "reset" or not user.verified)
    if wanted:
        try:
            await _send(user.email, purpose, body.lang)  # type: ignore[union-attr]
        except AuthError as e:
            raise _fail(e) from None
    return {"ok": True}


@router.post("/forgot")
async def forgot(body: ForgotIn) -> dict:
    email = norm_email(body.email)
    if not _valid_email(email):
        raise HTTPException(400, "email")
    if user_store().by_email(email):
        try:
            await _send(email, "reset", body.lang)
        except AuthError as e:
            raise _fail(e) from None
    return {"ok": True}


@router.post("/reset")
def reset(body: ResetIn) -> dict:
    if len(body.password) < MIN_PASSWORD:
        raise HTTPException(400, "weak_password")
    store = user_store()
    user = store.by_email(body.email)
    if user is None:
        raise HTTPException(400, "code_expired")
    try:
        store.use_code(user.email, "reset", body.code)
    except AuthError as e:
        raise _fail(e) from None
    store.set_password(user.id, body.password)
    forget_user(user.id)
    return {"ok": True}


def _google_identity(credential: str, client_id: str) -> dict | None:
    """Google's own check of the ID token; None when it is not for our app or not confirmed."""
    try:
        r = requests.get(GOOGLE_TOKENINFO, params={"id_token": credential}, timeout=10)
    except requests.RequestException:
        return None
    if r.status_code != 200:
        return None
    info = r.json()
    if info.get("aud") != client_id or info.get("iss") not in GOOGLE_ISSUERS:
        return None
    if str(info.get("email_verified")).lower() != "true" or not info.get("email") or not info.get("sub"):
        return None
    if int(info.get("exp", 0)) < time.time():
        return None
    return info


@router.post("/google")
async def google(body: GoogleIn, request: Request, response: Response) -> dict:
    cfg = auth_settings()
    if not cfg.google_client_id:
        raise HTTPException(400, "google_failed")
    info = await run_in_threadpool(_google_identity, body.credential, cfg.google_client_id)
    if info is None:
        raise HTTPException(401, "google_failed")
    name = info.get("name") or info.get("given_name") or ""
    user = user_store().google_account(info["sub"], info["email"], name[:80], body.news, body.invite)
    return _open_session(user, request, response)


@router.get("/invite/{code}")
def invite(code: str) -> dict:
    found = user_store().invite(code[:64])
    if not found or not found["active"]:
        return {"valid": False, "name": None}
    return {"valid": True, "name": found["name"] or None}


@router.post("/logout")
def logout(request: Request, response: Response) -> dict:
    response.delete_cookie(COOKIE, path="/", secure=_secure(request), httponly=True, samesite="lax")
    return {"ok": True}
