"""Who the request is from, what is stored under their name and what they may open.

- Owner: each user's drawings and demo accounts are their own ("u<user id>"). "" is the local user
  (login off) and the accounts named in AUTH_LEGACY_OWNER (emails), who keep the data made before
  per-user storage.
- Role: "admin" (ADMIN_EMAILS or set by an admin), "vip" (the Mentorship group) or "public".
  With login off, everyone is an admin.
- Features: admins see everything; what everyone else sees is chosen by an admin (data/access.json).
  The middleware enforces it on the API too, so a hidden page cannot be used by typing its URL.
- VIP only: the ZEN indicator and the partner lists (vip_of / require_vip).
"""
from __future__ import annotations

import json
import os
import threading

from fastapi import HTTPException, Request

from market.config import DATA_DIR

ACCESS_FILE = DATA_DIR / "access.json"

# The menu's features (the chart itself is always there).
FEATURES = ("data", "replay", "paper", "scenarios")
# What an admin can open or close for everyone else. Data (market sync, tokens) and Scenarios
# (coming soon) are admins only for now.
SWITCHABLE = ("replay", "paper")
DEFAULT_MEMBER_FEATURES = ("replay", "paper")

# API paths behind a feature (checked for members only).
FEATURE_PATHS: tuple[tuple[str, str], ...] = (
    ("/api/market/", "data"),
    ("/api/replay/", "replay"),
    ("/api/paper/replay", "replay"),    # the replay demo account and its clock
    ("/api/paper/", "paper"),
)
ADMIN_ONLY_PATHS = ("/api/market/token",)          # the OANDA token: never for members

_lock = threading.Lock()


def legacy_owners() -> set[str]:
    return {v.strip() for v in os.environ.get("AUTH_LEGACY_OWNER", "").split(",") if v.strip()}


def owner_key(session: dict | None) -> str:
    if not session:
        return ""
    if str(session.get("email", "")).lower() in {o.lower() for o in legacy_owners()}:
        return ""
    return f"u{session.get('uid', '')}"


def session_of(request: Request) -> dict | None:
    return getattr(request.state, "user", None)


def owner_of(request: Request) -> str:
    """FastAPI dependency: the storage key of the user making the request."""
    return owner_key(session_of(request))


def role_of_session(session: dict | None) -> str:
    return "admin" if session is None else session.get("role", "public")


def is_vip(session: dict | None) -> bool:
    """The Mentorship perks (ZEN indicator, partner lists): VIP and admins; everyone with login off."""
    return role_of_session(session) in ("vip", "admin")


def vip_of(request: Request) -> bool:
    return is_vip(session_of(request))


def require_vip(request: Request) -> None:
    if not vip_of(request):
        raise HTTPException(403, "vip_only")


def require_admin(request: Request) -> None:
    if role_of_session(session_of(request)) != "admin":
        raise HTTPException(403, "admin_only")


def member_features() -> list[str]:
    with _lock:
        try:
            raw = json.loads(ACCESS_FILE.read_text(encoding="utf-8"))
            chosen = raw.get("member_features")
        except (OSError, ValueError):
            chosen = None
    if not isinstance(chosen, list):
        chosen = list(DEFAULT_MEMBER_FEATURES)
    return [f for f in SWITCHABLE if f in chosen]


def set_member_features(features: list[str]) -> list[str]:
    clean = [f for f in SWITCHABLE if f in features]
    with _lock:
        ACCESS_FILE.parent.mkdir(parents=True, exist_ok=True)
        ACCESS_FILE.write_text(json.dumps({"member_features": clean}, indent=1), encoding="utf-8")
    return clean


def features_for(role: str) -> list[str]:
    return list(FEATURES) if role == "admin" else member_features()


def path_allowed(path: str, role: str) -> bool:
    """Members: only the features an admin opened for them."""
    if role == "admin":
        return True
    if path.startswith(ADMIN_ONLY_PATHS):
        return False
    allowed = member_features()
    for prefix, feature in FEATURE_PATHS:
        if path.startswith(prefix):
            return feature in allowed
    return True
