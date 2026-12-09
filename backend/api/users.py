"""Accounts: email + password (or Google), emailed 6-digit codes, roles, Mentorship invite links.

Stored in data/users.db (USERS_DB_PATH). Passwords and codes are never stored, only their scrypt /
SHA-256 hashes.

Roles
- public  anyone who registered and confirmed the email
- vip     the Mentorship group: given by an admin (optionally until a date) or by an invite link
- admin   ADMIN_EMAILS (comma-separated) or set by an admin

source tells where an account came from: "signup", "google", "invite" (came with a Mentorship
invite link; invite_code says which) or "manual" (made VIP by an admin).
"""
from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import sqlite3
import threading
import time
from dataclasses import dataclass
from pathlib import Path

from market.config import DATA_DIR

CODE_TTL = 15 * 60                # an emailed code is good for 15 minutes
CODE_ATTEMPTS = 5                 # wrong tries before the code is burnt
RESEND_SECONDS = 60
ROLES = ("public", "vip", "admin")
SOURCES = ("signup", "google", "invite", "manual")
_SCRYPT = {"n": 2 ** 14, "r": 8, "p": 1, "dklen": 32}


def db_path() -> Path:
    raw = os.environ.get("USERS_DB_PATH", "").strip()
    return Path(raw) if raw else DATA_DIR / "users.db"


def admin_emails() -> set[str]:
    return {e.strip().lower() for e in os.environ.get("ADMIN_EMAILS", "").split(",") if e.strip()}


def norm_email(email: str) -> str:
    return (email or "").strip().lower()


# ---------------------------------------------------------------------------------------------
# hashing


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, maxmem=64 * 1024 * 1024, **_SCRYPT)
    return f"scrypt${salt.hex()}${digest.hex()}"


def check_password(password: str, stored: str | None) -> bool:
    if not stored or not stored.startswith("scrypt$"):
        return False
    try:
        _, salt, digest = stored.split("$")
        got = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), maxmem=64 * 1024 * 1024, **_SCRYPT)
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(got.hex(), digest)


def _code_hash(email: str, purpose: str, code: str) -> str:
    return hashlib.sha256(f"{email}|{purpose}|{code}".encode()).hexdigest()


# ---------------------------------------------------------------------------------------------
# records


@dataclass
class User:
    id: int
    email: str
    name: str
    password_hash: str | None
    google_sub: str | None
    verified: bool
    role: str
    source: str
    invite_code: str | None
    vip_until: int | None
    news: bool
    created: int
    last_login: int | None
    token_version: int

    @property
    def effective_role(self) -> str:
        """admin by ADMIN_EMAILS or by role; vip while vip_until has not passed; else public."""
        # An ADMIN_EMAILS address counts only once it is proven (code or Google), so nobody
        # can claim it by signing up with that address and a password.
        if (self.email in admin_emails() and self.verified) or self.role == "admin":
            return "admin"
        if self.role == "vip" and (self.vip_until is None or self.vip_until > time.time()):
            return "vip"
        return "public"

    def public(self) -> dict:
        return {"id": self.id, "email": self.email, "name": self.name, "role": self.effective_role}

    def admin_view(self) -> dict:
        return {
            "id": self.id, "email": self.email, "name": self.name, "role": self.effective_role,
            "stored_role": self.role, "source": self.source, "invite_code": self.invite_code,
            "vip_until": self.vip_until, "news": self.news, "verified": self.verified,
            "google": bool(self.google_sub), "created": self.created, "last_login": self.last_login,
        }


class AuthError(Exception):
    """detail is sent to the browser (login_err_<detail> on the login page)."""

    def __init__(self, detail: str, status: int = 400) -> None:
        super().__init__(detail)
        self.detail = detail
        self.status = status


_COLS = ("id, email, name, password_hash, google_sub, verified, role, source, invite_code, vip_until, news, "
         "created, last_login, token_version")


def _user(row: tuple | None) -> User | None:
    if row is None:
        return None
    (uid, email, name, pw, sub, verified, role, source, invite, vip_until, news, created, last, tv) = row
    return User(uid, email, name or "", pw, sub, bool(verified), role, source, invite, vip_until, bool(news),
                created, last, tv or 0)


class UserStore:
    def __init__(self, path: Path | None = None) -> None:
        self.path = path or db_path()
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(self.path, check_same_thread=False)
        self._lock = threading.Lock()
        with self._lock, self._conn:
            self._conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    email TEXT NOT NULL UNIQUE,
                    name TEXT NOT NULL DEFAULT '',
                    password_hash TEXT,
                    google_sub TEXT UNIQUE,
                    verified INTEGER NOT NULL DEFAULT 0,
                    role TEXT NOT NULL DEFAULT 'public',
                    source TEXT NOT NULL DEFAULT 'signup',
                    invite_code TEXT,
                    vip_until INTEGER,
                    news INTEGER NOT NULL DEFAULT 0,
                    created INTEGER NOT NULL,
                    last_login INTEGER,
                    token_version INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS codes (
                    email TEXT NOT NULL,
                    purpose TEXT NOT NULL,
                    code_hash TEXT NOT NULL,
                    expires INTEGER NOT NULL,
                    attempts INTEGER NOT NULL DEFAULT 0,
                    sent INTEGER NOT NULL,
                    PRIMARY KEY (email, purpose)
                );
                CREATE TABLE IF NOT EXISTS invites (
                    code TEXT PRIMARY KEY,
                    name TEXT NOT NULL DEFAULT '',
                    active INTEGER NOT NULL DEFAULT 1,
                    created INTEGER NOT NULL
                );
                """
            )

    def close(self) -> None:
        self._conn.close()

    # ---- users

    def by_email(self, email: str) -> User | None:
        with self._lock:
            row = self._conn.execute(f"SELECT {_COLS} FROM users WHERE email = ?", (norm_email(email),)).fetchone()
        return _user(row)

    def by_id(self, uid: int) -> User | None:
        with self._lock:
            row = self._conn.execute(f"SELECT {_COLS} FROM users WHERE id = ?", (uid,)).fetchone()
        return _user(row)

    def by_google(self, sub: str) -> User | None:
        with self._lock:
            row = self._conn.execute(f"SELECT {_COLS} FROM users WHERE google_sub = ?", (sub,)).fetchone()
        return _user(row)

    def _invite_role(self, invite: str | None) -> tuple[str, str | None]:
        """("vip", code) for a live invite link, else ("public", None)."""
        if invite and self.invite_active(invite):
            return "vip", invite
        return "public", None

    def register(self, email: str, password: str, name: str, news: bool, invite: str | None) -> User:
        """A new unconfirmed account, or the same unconfirmed one again (a second try overwrites it)."""
        email = norm_email(email)
        existing = self.by_email(email)
        if existing and existing.verified:
            raise AuthError("email_taken", 409)
        role, code = self._invite_role(invite)
        source = "invite" if code else "signup"
        pw = hash_password(password)
        now = int(time.time())
        with self._lock, self._conn:
            if existing:
                self._conn.execute(
                    "UPDATE users SET name = ?, password_hash = ?, news = ?, role = ?, source = ?, invite_code = ? "
                    "WHERE id = ?", (name, pw, int(news), role, source, code, existing.id))
            else:
                self._conn.execute(
                    "INSERT INTO users (email, name, password_hash, news, role, source, invite_code, created) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?)", (email, name, pw, int(news), role, source, code, now))
        return self.by_email(email)  # type: ignore[return-value]

    def google_account(self, sub: str, email: str, name: str, news: bool, invite: str | None) -> User:
        """Log in with Google: the account with that Google id, else the one with that email (linked
        now; Google has confirmed the address), else a new one."""
        email = norm_email(email)
        user = self.by_google(sub) or self.by_email(email)
        now = int(time.time())
        if user:
            with self._lock, self._conn:
                if not user.verified and not user.google_sub:
                    # Made with a password but never confirmed (email confirmation off): anyone could have
                    # typed this address. Google proves it is the owner's: that password and its sessions go.
                    self._conn.execute("UPDATE users SET password_hash = NULL, token_version = token_version + 1 "
                                       "WHERE id = ?", (user.id,))
                self._conn.execute("UPDATE users SET google_sub = ?, verified = 1 WHERE id = ?", (sub, user.id))
            if invite and user.effective_role == "public":
                self.apply_invite(user.id, invite)
            return self.by_id(user.id)  # type: ignore[return-value]
        role, code = self._invite_role(invite)
        with self._lock, self._conn:
            self._conn.execute(
                "INSERT INTO users (email, name, google_sub, verified, news, role, source, invite_code, created) "
                "VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?)",
                (email, name, sub, int(news), role, "invite" if code else "google", code, now))
        return self.by_email(email)  # type: ignore[return-value]

    def apply_invite(self, uid: int, invite: str) -> None:
        if self.invite_active(invite):
            with self._lock, self._conn:
                self._conn.execute("UPDATE users SET role = 'vip', source = 'invite', invite_code = ?, vip_until = NULL "
                                   "WHERE id = ? AND role = 'public'", (invite, uid))

    def mark_verified(self, uid: int) -> None:
        with self._lock, self._conn:
            self._conn.execute("UPDATE users SET verified = 1 WHERE id = ?", (uid,))

    def touch_login(self, uid: int) -> None:
        with self._lock, self._conn:
            self._conn.execute("UPDATE users SET last_login = ? WHERE id = ?", (int(time.time()), uid))

    def set_password(self, uid: int, password: str) -> None:
        """New password: every other session of this user ends (token_version)."""
        with self._lock, self._conn:
            self._conn.execute("UPDATE users SET password_hash = ?, verified = 1, token_version = token_version + 1 "
                               "WHERE id = ?", (hash_password(password), uid))

    def update(self, uid: int, *, role: str | None = None, vip_until: int | None | str = "keep",
               name: str | None = None, news: bool | None = None) -> User | None:
        sets, args = [], []
        if role is not None:
            if role not in ROLES:
                raise AuthError("bad_role")
            sets.append("role = ?")
            args.append(role)
            if role == "vip":
                sets.append("source = CASE WHEN source = 'invite' THEN source ELSE 'manual' END")
        if vip_until != "keep":
            sets.append("vip_until = ?")
            args.append(vip_until)
        if name is not None:
            sets.append("name = ?")
            args.append(name.strip())
        if news is not None:
            sets.append("news = ?")
            args.append(int(news))
        if sets:
            with self._lock, self._conn:
                self._conn.execute(f"UPDATE users SET {', '.join(sets)} WHERE id = ?", (*args, uid))
        return self.by_id(uid)

    def delete(self, uid: int) -> bool:
        with self._lock, self._conn:
            cur = self._conn.execute("DELETE FROM users WHERE id = ?", (uid,))
        return cur.rowcount > 0

    def list(self) -> list[User]:
        with self._lock:
            rows = self._conn.execute(f"SELECT {_COLS} FROM users ORDER BY created DESC").fetchall()
        return [u for u in (_user(r) for r in rows) if u]

    # ---- codes

    def new_code(self, email: str, purpose: str) -> str:
        """A fresh 6-digit code (the previous one stops working). Too soon after the last: AuthError."""
        email = norm_email(email)
        now = int(time.time())
        with self._lock:
            row = self._conn.execute("SELECT sent FROM codes WHERE email = ? AND purpose = ?", (email, purpose)).fetchone()
        if row and now - row[0] < RESEND_SECONDS:
            raise AuthError("too_many", 429)
        code = f"{secrets.randbelow(10 ** 6):06d}"
        with self._lock, self._conn:
            self._conn.execute(
                "INSERT OR REPLACE INTO codes (email, purpose, code_hash, expires, attempts, sent) VALUES (?, ?, ?, ?, 0, ?)",
                (email, purpose, _code_hash(email, purpose, code), now + CODE_TTL, now))
        return code

    def use_code(self, email: str, purpose: str, code: str) -> None:
        """Checks and burns the code; raises bad_code / code_expired / too_many."""
        email = norm_email(email)
        with self._lock:
            row = self._conn.execute("SELECT code_hash, expires, attempts FROM codes WHERE email = ? AND purpose = ?",
                                     (email, purpose)).fetchone()
        if row is None:
            raise AuthError("code_expired")
        stored, expires, attempts = row
        if expires < time.time():
            raise AuthError("code_expired")
        if attempts >= CODE_ATTEMPTS:
            raise AuthError("too_many", 429)
        if not hmac.compare_digest(stored, _code_hash(email, purpose, (code or "").strip())):
            with self._lock, self._conn:
                self._conn.execute("UPDATE codes SET attempts = attempts + 1 WHERE email = ? AND purpose = ?",
                                   (email, purpose))
            raise AuthError("bad_code")
        with self._lock, self._conn:
            self._conn.execute("DELETE FROM codes WHERE email = ? AND purpose = ?", (email, purpose))

    # ---- invites

    def invite_active(self, code: str) -> bool:
        with self._lock:
            row = self._conn.execute("SELECT active FROM invites WHERE code = ?", (code,)).fetchone()
        return bool(row and row[0])

    def invite(self, code: str) -> dict | None:
        with self._lock:
            row = self._conn.execute("SELECT code, name, active, created FROM invites WHERE code = ?", (code,)).fetchone()
        if row is None:
            return None
        return {"code": row[0], "name": row[1], "active": bool(row[2]), "created": row[3]}

    def invites(self) -> list[dict]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT i.code, i.name, i.active, i.created, "
                "(SELECT COUNT(*) FROM users u WHERE u.invite_code = i.code AND u.verified = 1) "
                "FROM invites i ORDER BY i.created DESC").fetchall()
        return [{"code": c, "name": n, "active": bool(a), "created": t, "users": k} for c, n, a, t, k in rows]

    def create_invite(self, name: str, code: str | None = None) -> dict:
        code = code or secrets.token_urlsafe(9)
        with self._lock, self._conn:
            self._conn.execute("INSERT INTO invites (code, name, active, created) VALUES (?, ?, 1, ?)",
                               (code, name.strip(), int(time.time())))
        return self.invite(code)  # type: ignore[return-value]

    def update_invite(self, code: str, *, name: str | None = None, active: bool | None = None) -> dict | None:
        with self._lock, self._conn:
            if name is not None:
                self._conn.execute("UPDATE invites SET name = ? WHERE code = ?", (name.strip(), code))
            if active is not None:
                self._conn.execute("UPDATE invites SET active = ? WHERE code = ?", (int(active), code))
        return self.invite(code)


_store: UserStore | None = None
_store_lock = threading.Lock()


def user_store() -> UserStore:
    global _store
    with _store_lock:
        if _store is None:
            _store = UserStore()
        return _store


def set_user_store(store: UserStore | None) -> None:
    """Tests: use a store in a temporary folder."""
    global _store
    with _store_lock:
        _store = store
