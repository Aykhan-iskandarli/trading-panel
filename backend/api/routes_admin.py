"""Users and Mentorship invite links, for the Jarvis admin panel (or an admin of this panel).

Auth: header X-Admin-Key: <ZEN_ADMIN_API_KEY> (server to server, never from a browser), or the
session of an admin. With login off nobody counts as an admin here: only the key opens it (the list
of emails must never be open the way the rest of the app is in local development).

GET    /api/admin/stats                     totals: users, vip, public, admin, from invites, today
GET    /api/admin/users?role=&source=&news=&q=   the list (newest first)
GET    /api/admin/users.csv                 the same list as CSV (email, name, role, source, ...)
PATCH  /api/admin/users/{id}                {role?, vip_until?, name?, news?}
DELETE /api/admin/users/{id}
GET    /api/admin/invites                   invite links with how many confirmed users each brought
POST   /api/admin/invites                   {name, code?} -> a new link
PATCH  /api/admin/invites/{code}            {name?, active?}
"""
from __future__ import annotations

import csv
import io
import time

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field

from .access import session_of
from .auth import auth_settings, forget_user
from .users import ROLES, SOURCES, AuthError, user_store



def require_admin_api(request: Request) -> None:
    session = session_of(request)
    if session and session.get("service"):
        return
    if auth_settings().enabled and session and session.get("role") == "admin":
        return
    raise HTTPException(403, "admin_only")


router = APIRouter(prefix="/api/admin", dependencies=[Depends(require_admin_api)])


class UserPatch(BaseModel):
    role: str | None = None
    vip_until: int | None = None          # unix seconds; null = no end
    clear_vip_until: bool = False
    name: str | None = Field(default=None, max_length=80)
    news: bool | None = None


class InviteIn(BaseModel):
    name: str = Field(default="", max_length=80)
    code: str | None = Field(default=None, min_length=3, max_length=64, pattern=r"^[\w-]+$")


class InvitePatch(BaseModel):
    name: str | None = Field(default=None, max_length=80)
    active: bool | None = None


def _members() -> list[dict]:
    """Everyone who can log in: with email confirmation on, a signup counts once confirmed; with it off
    (AUTH_EMAIL_VERIFY=0) every account does, and 'verified' tells which addresses are proven."""
    confirm = auth_settings().email_verify
    return [u.admin_view() for u in user_store().list() if u.verified or not confirm]


def _filtered(role: str | None, source: str | None, news: bool | None, q: str | None) -> list[dict]:
    rows = _members()
    if role:
        rows = [r for r in rows if r["role"] == role]
    if source:
        rows = [r for r in rows if r["source"] == source]
    if news is not None:
        rows = [r for r in rows if r["news"] == news]
    if q:
        needle = q.strip().lower()
        rows = [r for r in rows if needle in r["email"] or needle in r["name"].lower()]
    return rows


@router.get("/stats")
def stats() -> dict:
    rows = _members()
    day = time.time() - 86400
    return {
        "users": len(rows),
        "vip": sum(r["role"] == "vip" for r in rows),
        "public": sum(r["role"] == "public" for r in rows),
        "admin": sum(r["role"] == "admin" for r in rows),
        "from_invites": sum(r["source"] == "invite" for r in rows),
        "news": sum(r["news"] for r in rows),
        "last_24h": sum(r["created"] >= day for r in rows),
    }


@router.get("/users")
def users(role: str | None = Query(None), source: str | None = Query(None), news: bool | None = Query(None),
          q: str | None = Query(None, max_length=100)) -> dict:
    if role and role not in ROLES:
        raise HTTPException(400, "bad_role")
    if source and source not in SOURCES:
        raise HTTPException(400, "bad_source")
    return {"users": _filtered(role, source, news, q)}


@router.get("/users.csv")
def users_csv(role: str | None = Query(None), source: str | None = Query(None), news: bool | None = Query(None)) -> Response:
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["email", "name", "role", "source", "invite_code", "news", "created", "last_login"])
    fmt = lambda t: time.strftime("%Y-%m-%d %H:%M", time.gmtime(t)) if t else ""  # noqa: E731
    for r in _filtered(role, source, news, None):
        w.writerow([r["email"], r["name"], r["role"], r["source"], r["invite_code"] or "", int(r["news"]),
                    fmt(r["created"]), fmt(r["last_login"])])
    return Response(out.getvalue(), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": 'attachment; filename="zenchart-users.csv"'})


@router.patch("/users/{uid}")
def patch_user(uid: int, body: UserPatch) -> dict:
    store = user_store()
    if store.by_id(uid) is None:
        raise HTTPException(404, "not_found")
    vip_until: int | None | str = "keep"
    if body.clear_vip_until:
        vip_until = None
    elif body.vip_until is not None:
        vip_until = body.vip_until
    try:
        user = store.update(uid, role=body.role, vip_until=vip_until, name=body.name, news=body.news)
    except AuthError as e:
        raise HTTPException(e.status, e.detail) from None
    forget_user(uid)
    return {"user": user.admin_view()}  # type: ignore[union-attr]


@router.delete("/users/{uid}")
def delete_user(uid: int, request: Request) -> dict:
    if not user_store().delete(uid):
        raise HTTPException(404, "not_found")
    forget_user(uid)
    return {"ok": True}


@router.get("/invites")
def invites() -> dict:
    return {"invites": user_store().invites()}


@router.post("/invites")
def create_invite(body: InviteIn) -> dict:
    store = user_store()
    if body.code and store.invite(body.code):
        raise HTTPException(409, "code_taken")
    return {"invite": store.create_invite(body.name, body.code)}


@router.patch("/invites/{code}")
def patch_invite(code: str, body: InvitePatch) -> dict:
    found = user_store().update_invite(code, name=body.name, active=body.active)
    if found is None:
        raise HTTPException(404, "not_found")
    return {"invite": found}
