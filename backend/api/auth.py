"""Login: email + password (confirmed with an emailed code) or Google; a signed session cookie.

- The cookie (HttpOnly, 30 days) holds only the user id, a token version and the expiry, signed with
  AUTH_SECRET. Name and role are read from data/users.db on every request (cached for a few
  seconds), so a VIP given or taken away in the admin panel counts at once, and a password reset
  ends the other sessions (token_version).
- Every /api request needs the cookie, except /api/auth/* and /api/health. /api/admin/* also
  accepts the server-to-server key ZEN_ADMIN_API_KEY (header X-Admin-Key): the Jarvis admin panel's
  backend uses it to list users and manage VIP / invite links. That key never goes to a browser.

Settings (backend/.env):
  AUTH_ENABLED=1     login on (local development leaves it off: the app is open)
  AUTH_REQUIRED=1    production: login on and AUTH_DISABLED is ignored
  AUTH_DISABLED=1    login off (unless AUTH_REQUIRED=1)
  AUTH_SECRET        cookie signing key (default: a random key kept in data/auth_secret)
  GOOGLE_CLIENT_ID   set: "Continue with Google" is offered
  ADMIN_EMAILS       these accounts are admins
  ZEN_ADMIN_API_KEY  the key for /api/admin/* (Jarvis)
  SMTP_*             see api/mailer.py
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import os
import secrets
import threading
import time
from dataclasses import dataclass

from market.config import DATA_DIR

from .access import path_allowed
from .users import User, admin_emails, user_store

log = logging.getLogger(__name__)

COOKIE = "zen_session"
SESSION_DAYS = int(os.environ.get("AUTH_SESSION_DAYS", "30"))
OPEN_PATHS = ("/api/auth/", "/api/health")
ADMIN_PATHS = ("/api/admin/",)
ADMIN_KEY_HEADER = b"x-admin-key"
USER_CACHE_SECONDS = 10


def _secret_from_file() -> bytes:
    path = DATA_DIR / "auth_secret"
    try:
        return bytes.fromhex(path.read_text().strip())
    except (OSError, ValueError):
        key = secrets.token_bytes(32)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(key.hex())
        return key


@dataclass(frozen=True)
class AuthSettings:
    secret: bytes
    required: bool
    enabled_flag: bool = False
    disabled: bool = False
    google_client_id: str = ""
    admin_api_key: str = ""
    # AUTH_EMAIL_VERIFY=0: a password signup logs in at once, no emailed code (turned on again later).
    email_verify: bool = True

    @property
    def enabled(self) -> bool:
        if self.required:
            return True
        return self.enabled_flag and not self.disabled

    @classmethod
    def from_env(cls) -> "AuthSettings":
        secret = os.environ.get("AUTH_SECRET", "").strip()
        return cls(
            secret=secret.encode() if secret else _secret_from_file(),
            required=os.environ.get("AUTH_REQUIRED", "0") == "1",
            enabled_flag=os.environ.get("AUTH_ENABLED", "0") == "1",
            disabled=os.environ.get("AUTH_DISABLED", "0") == "1",
            google_client_id=os.environ.get("GOOGLE_CLIENT_ID", "").strip(),
            admin_api_key=os.environ.get("ZEN_ADMIN_API_KEY", "").strip(),
            email_verify=os.environ.get("AUTH_EMAIL_VERIFY", "1") != "0",
        )


# ---------------------------------------------------------------------------------------------
# the signed cookie


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def sign_session(payload: dict, secret: bytes) -> str:
    body = _b64(json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode())
    mac = _b64(hmac.new(secret, body.encode(), hashlib.sha256).digest())
    return f"{body}.{mac}"


def read_session(token: str | None, secret: bytes, now: float | None = None) -> dict | None:
    if not token or "." not in token:
        return None
    body, mac = token.rsplit(".", 1)
    expected = _b64(hmac.new(secret, body.encode(), hashlib.sha256).digest())
    if not hmac.compare_digest(expected, mac):
        return None
    try:
        payload = json.loads(_unb64(body))
    except ValueError:
        return None
    if int(payload.get("exp", 0)) < (now if now is not None else time.time()):
        return None
    return payload


def new_session(user: User, now: float | None = None) -> dict:
    t = int(now if now is not None else time.time())
    return {"uid": user.id, "tv": user.token_version, "exp": t + SESSION_DAYS * 86400}


def session_user(user: User) -> dict:
    """What request.state.user holds for a logged-in user."""
    return {"uid": user.id, "email": user.email, "name": user.name, "role": user.effective_role}


def cookie_header(value: str, secure: bool, max_age: int) -> str:
    parts = [f"{COOKIE}={value}", "Path=/", f"Max-Age={max_age}", "HttpOnly", "SameSite=Lax"]
    if secure:
        parts.append("Secure")
    return "; ".join(parts)


def cookies_from_scope(scope: dict) -> list[str]:
    """Every zen_session value the browser sent. Parsed leniently (like Starlette), not with SimpleCookie:
    on localhost the cookies of every local app on any port come along, and one odd cookie made SimpleCookie
    drop the rest, ours included."""
    found: list[str] = []
    for name, value in scope.get("headers", []):
        if name != b"cookie":
            continue
        for chunk in value.decode("latin-1").split(";"):
            key, sep, val = chunk.partition("=")
            if sep and key.strip() == COOKIE:
                found.append(val.strip().strip('"'))
    return found


def session_from_scope(scope: dict, secret: bytes) -> dict | None:
    """The first valid session among the cookies sent (an old or foreign one may come first)."""
    for value in cookies_from_scope(scope):
        session = read_session(value, secret)
        if session:
            return session
    return None


def header(scope: dict, key: bytes) -> str | None:
    for name, value in scope.get("headers", []):
        if name == key:
            return value.decode("latin-1")
    return None


def is_secure(scope: dict) -> bool:
    if scope.get("scheme") in ("https", "wss"):
        return True
    proto = header(scope, b"x-forwarded-proto")
    return bool(proto) and proto.split(",")[0].strip() == "https"


# The user behind a session, re-read every few seconds (VIP / admin changes count at once).
_cache: dict[int, tuple[float, User | None]] = {}
_cache_lock = threading.Lock()


def current_user(session: dict | None) -> User | None:
    if not session:
        return None
    uid = int(session.get("uid", 0))
    now = time.time()
    with _cache_lock:
        hit = _cache.get(uid)
    if hit and now - hit[0] < USER_CACHE_SECONDS:
        user = hit[1]
    else:
        user = user_store().by_id(uid)
        with _cache_lock:
            _cache[uid] = (now, user)
    unconfirmed = (not user.verified and (auth_settings().email_verify or user.email in admin_emails())
                   if user else False)
    if user is None or unconfirmed or user.token_version != session.get("tv", 0):
        return None
    return user


def forget_user(uid: int) -> None:
    with _cache_lock:
        _cache.pop(uid, None)


def admin_key_ok(scope: dict, cfg: "AuthSettings") -> bool:
    given = header(scope, ADMIN_KEY_HEADER)
    return bool(cfg.admin_api_key and given and hmac.compare_digest(given, cfg.admin_api_key))


# ---------------------------------------------------------------------------------------------
# Middleware (pure ASGI, so the live price stream is not buffered)


class AuthMiddleware:
    """Every /api request except /api/auth/* and /api/health needs a logged-in user."""

    def __init__(self, app, settings: AuthSettings | None = None) -> None:  # noqa: ANN001
        self.app = app
        self.settings = settings

    @property
    def cfg(self) -> AuthSettings:
        return self.settings or auth_settings()

    async def __call__(self, scope, receive, send) -> None:  # noqa: ANN001
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        path = scope.get("path", "")
        if not path.startswith("/api/") or path.startswith(OPEN_PATHS) or scope.get("method") == "OPTIONS":
            await self.app(scope, receive, send)
            return
        cfg = self.cfg
        if path.startswith(ADMIN_PATHS) and admin_key_ok(scope, cfg):
            scope.setdefault("state", {})["user"] = {"uid": 0, "email": "", "name": "Jarvis", "role": "admin",
                                                     "service": True}
            await self.app(scope, receive, send)
            return
        if not cfg.enabled:
            await self.app(scope, receive, send)
            return
        user = current_user(session_from_scope(scope, cfg.secret))
        if user is None:
            await _deny(send, 401, "auth_required", clear=is_secure(scope))
            return
        session = session_user(user)
        if not path_allowed(path, session["role"]):
            await _deny(send, 403, "feature_off")
            return
        scope.setdefault("state", {})["user"] = session
        await self.app(scope, receive, send)


async def _deny(send, status: int, detail: str, clear: bool | None = None) -> None:  # noqa: ANN001
    body = json.dumps({"detail": detail}).encode()
    headers = [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())]
    if clear is not None:
        headers.append((b"set-cookie", cookie_header("", clear, 0).encode("latin-1")))
    await send({"type": "http.response.start", "status": status, "headers": headers})
    await send({"type": "http.response.body", "body": body})


_settings: AuthSettings | None = None


def auth_settings() -> AuthSettings:
    global _settings
    if _settings is None:
        _settings = AuthSettings.from_env()
        if not _settings.enabled:
            log.warning("Login is off: the API is OPEN to everyone (local development)")
    return _settings


def reset_settings(settings: AuthSettings | None = None) -> None:
    """Tests: replace the settings read from the environment."""
    global _settings
    _settings = settings
