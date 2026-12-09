"""Email + password login with emailed codes, Google, invite links and the admin API for Jarvis."""
import dataclasses
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

from fastapi import FastAPI
from fastapi.testclient import TestClient

from api import auth, mailer, routes_auth, users
from api.auth import AuthMiddleware, AuthSettings, read_session, sign_session
from api.routes_access import router as access_router
from api.routes_admin import router as admin_router
from api.routes_auth import router as auth_router
from api.users import UserStore, check_password, hash_password

SECRET = b"k" * 32
KEY = "jarvis-key-123"


class PasswordTests(unittest.TestCase):
    def test_hash_and_check(self) -> None:
        h = hash_password("correct horse")
        self.assertTrue(h.startswith("scrypt$"))
        self.assertTrue(check_password("correct horse", h))
        self.assertFalse(check_password("wrong", h))
        self.assertFalse(check_password("x", None))
        self.assertNotEqual(h, hash_password("correct horse"))       # salted

    def test_session_signature(self) -> None:
        token = sign_session({"uid": 1, "tv": 0, "exp": int(time.time()) + 60}, SECRET)
        self.assertEqual(read_session(token, SECRET)["uid"], 1)
        self.assertIsNone(read_session(token, b"other" * 8))
        self.assertIsNone(read_session(token[:-2] + "xx", SECRET))
        old = sign_session({"uid": 1, "exp": int(time.time()) - 1}, SECRET)
        self.assertIsNone(read_session(old, SECRET))


class FlowTests(unittest.TestCase):
    def setUp(self) -> None:
        self.dir = tempfile.TemporaryDirectory()
        self.store = UserStore(Path(self.dir.name) / "users.db")
        users.set_user_store(self.store)
        self.cfg = AuthSettings(secret=SECRET, required=True, google_client_id="gid", admin_api_key=KEY)
        auth.reset_settings(self.cfg)
        routes_auth._fails.clear()
        self.sent: list[tuple[str, str, str]] = []
        self.mail = mock.patch.object(mailer, "send_code", side_effect=lambda to, code, purpose, lang="az":
                                      self.sent.append((to, code, purpose)))
        self.mail.start()
        app = FastAPI()
        app.include_router(auth_router)
        app.include_router(access_router)
        app.include_router(admin_router)
        app.add_api_route("/api/candles", lambda: {"ok": True}, methods=["GET"])
        app.add_middleware(AuthMiddleware, settings=self.cfg)
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.mail.stop()
        auth.reset_settings(None)
        users.set_user_store(None)
        self.store.close()
        self.dir.cleanup()

    def last_code(self, purpose: str = "verify") -> str:
        return [c for _, c, p in self.sent if p == purpose][-1]

    def signup(self, email: str = "Ali@Example.com", invite: str | None = None) -> None:
        r = self.client.post("/api/auth/register", json={"email": email, "password": "password1", "name": "Ali",
                                                         "news": True, "invite": invite})
        self.assertEqual(r.status_code, 200, r.text)

    def test_register_verify_login(self) -> None:
        self.signup()
        self.assertEqual(self.sent[-1][0], "ali@example.com")
        self.assertEqual(self.client.get("/api/candles").status_code, 401)
        # not confirmed yet: no login
        r = self.client.post("/api/auth/login", json={"email": "ali@example.com", "password": "password1"})
        self.assertEqual((r.status_code, r.json()["detail"]), (403, "not_verified"))
        # a wrong code, then the right one
        self.assertEqual(self.client.post("/api/auth/verify", json={"email": "ali@example.com", "code": "000000x"})
                         .json()["detail"], "bad_code")
        r = self.client.post("/api/auth/verify", json={"email": "ali@example.com", "code": self.last_code()})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["user"]["role"], "public")
        self.assertEqual(self.client.get("/api/candles").status_code, 200)
        me = self.client.get("/api/auth/me").json()
        self.assertEqual(me["user"]["email"], "ali@example.com")
        self.assertEqual(me["google_client_id"], "gid")
        # the code is used up
        self.assertEqual(self.client.post("/api/auth/verify", json={"email": "ali@example.com",
                                                                    "code": self.last_code()}).status_code, 400)
        # logout, then password login
        self.client.post("/api/auth/logout")
        self.client.cookies.clear()
        self.assertEqual(self.client.post("/api/auth/login", json={"email": "ali@example.com", "password": "nope1234"})
                         .json()["detail"], "bad_credentials")
        r = self.client.post("/api/auth/login", json={"email": "ALI@example.com", "password": "password1"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.client.get("/api/candles").status_code, 200)

    def test_taken_email_and_weak_password(self) -> None:
        self.signup()
        self.client.post("/api/auth/verify", json={"email": "ali@example.com", "code": self.last_code()})
        r = self.client.post("/api/auth/register", json={"email": "ali@example.com", "password": "password2"})
        self.assertEqual((r.status_code, r.json()["detail"]), (409, "email_taken"))
        r = self.client.post("/api/auth/register", json={"email": "b@example.com", "password": "short"})
        self.assertEqual(r.json()["detail"], "weak_password")

    def test_code_attempts_and_resend_cooldown(self) -> None:
        self.signup()
        for _ in range(users.CODE_ATTEMPTS):
            self.client.post("/api/auth/verify", json={"email": "ali@example.com", "code": "999999"})
        r = self.client.post("/api/auth/verify", json={"email": "ali@example.com", "code": self.last_code()})
        self.assertEqual(r.status_code, 429)                      # burnt after too many wrong tries
        r = self.client.post("/api/auth/resend", json={"email": "ali@example.com", "purpose": "verify"})
        self.assertEqual(r.status_code, 429)                      # within a minute of the last code

    def test_forgot_and_reset_end_old_sessions(self) -> None:
        self.signup()
        self.client.post("/api/auth/verify", json={"email": "ali@example.com", "code": self.last_code()})
        old_cookie = self.client.cookies.get(auth.COOKIE)
        # unknown emails get the same answer and no mail
        n = len(self.sent)
        self.assertEqual(self.client.post("/api/auth/forgot", json={"email": "who@example.com"}).status_code, 200)
        self.assertEqual(len(self.sent), n)
        self.client.post("/api/auth/forgot", json={"email": "ali@example.com"})
        r = self.client.post("/api/auth/reset", json={"email": "ali@example.com", "code": self.last_code("reset"),
                                                      "password": "brand-new-1"})
        self.assertEqual(r.status_code, 200, r.text)
        auth.forget_user(1)
        c = TestClient(self.client.app)
        c.cookies.set(auth.COOKIE, old_cookie)
        self.assertEqual(c.get("/api/candles").status_code, 401)  # signed in before the reset: out
        self.assertEqual(self.client.post("/api/auth/login", json={"email": "ali@example.com",
                                                                   "password": "brand-new-1"}).status_code, 200)

    def test_invite_makes_vip(self) -> None:
        self.store.create_invite("Mentorship dekabr", "MENTOR1")
        self.assertEqual(self.client.get("/api/auth/invite/MENTOR1").json(), {"valid": True, "name": "Mentorship dekabr"})
        self.assertFalse(self.client.get("/api/auth/invite/NOPE").json()["valid"])
        self.signup("v@example.com", invite="MENTOR1")
        r = self.client.post("/api/auth/verify", json={"email": "v@example.com", "code": self.last_code()})
        self.assertEqual(r.json()["user"]["role"], "vip")
        u = self.store.by_email("v@example.com")
        self.assertEqual((u.source, u.invite_code), ("invite", "MENTOR1"))
        # a switched-off link no longer makes VIPs
        self.store.update_invite("MENTOR1", active=False)
        self.signup("p@example.com", invite="MENTOR1")
        r = self.client.post("/api/auth/verify", json={"email": "p@example.com", "code": self.last_code()})
        self.assertEqual(r.json()["user"]["role"], "public")

    def test_session_among_other_cookies(self) -> None:
        # On localhost every local app's cookies come along: an odd one, and an old session first.
        self.signup()
        r = self.client.post("/api/auth/verify", json={"email": "ali@example.com", "code": self.last_code()})
        token = r.cookies.get(auth.COOKIE) or self.client.cookies.get(auth.COOKIE)
        self.assertTrue(token)
        self.client.cookies.clear()
        header = f'jarvis_ui={{"a": "b c"}}; {auth.COOKIE}=old.bad; theme=dark mode; {auth.COOKIE}={token}'
        self.assertEqual(self.client.get("/api/candles", headers={"cookie": header}).status_code, 200)
        me = self.client.get("/api/auth/me", headers={"cookie": header}).json()
        self.assertEqual(me["user"]["email"], "ali@example.com")

    def test_google_login(self) -> None:
        info = {"aud": "gid", "iss": "accounts.google.com", "email_verified": "true", "email": "g@example.com",
                "sub": "123", "name": "Gul", "exp": str(int(time.time()) + 600)}
        with mock.patch.object(routes_auth, "_google_identity", return_value=info):
            r = self.client.post("/api/auth/google", json={"credential": "tok", "news": True})
        self.assertEqual(r.status_code, 200, r.text)
        u = self.store.by_email("g@example.com")
        self.assertEqual((u.source, u.verified, u.name), ("google", True, "Gul"))
        with mock.patch.object(routes_auth, "_google_identity", return_value=None):
            r = self.client.post("/api/auth/google", json={"credential": "bad"})
        self.assertEqual(r.json()["detail"], "google_failed")

    def test_email_verify_off(self) -> None:
        auth.reset_settings(dataclasses.replace(self.cfg, email_verify=False))
        self.assertFalse(self.client.get("/api/auth/me").json()["email_verify"])
        r = self.client.post("/api/auth/register", json={"email": "v@example.com", "password": "password1",
                                                         "name": "Vusal"})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["user"]["email"], "v@example.com")        # logged in at once
        self.assertEqual(self.sent, [])                                     # no code emailed
        self.assertEqual(self.client.get("/api/candles").status_code, 200)
        # the admin list (Jarvis) shows the account, its address marked as not proven
        listed = self.client.get("/api/admin/users", headers={"x-admin-key": KEY}).json()["users"]
        self.assertEqual([(u["email"], u["source"], u["verified"]) for u in listed], [("v@example.com", "signup", False)])
        self.assertEqual(self.client.get("/api/admin/stats", headers={"x-admin-key": KEY}).json()["users"], 1)
        # the address is not proven, so it is never taken over by a second signup
        r = self.client.post("/api/auth/register", json={"email": "v@example.com", "password": "password2"})
        self.assertEqual((r.status_code, r.json()["detail"]), (409, "email_taken"))
        self.client.cookies.clear()
        r = self.client.post("/api/auth/login", json={"email": "v@example.com", "password": "password1"})
        self.assertEqual(r.status_code, 200, r.text)
        # the real owner logs in with Google: the unproven password and its sessions are dropped
        info = {"aud": "gid", "iss": "accounts.google.com", "email_verified": "true", "email": "v@example.com",
                "sub": "777", "name": "Vusal", "exp": str(int(time.time()) + 600)}
        with mock.patch.object(routes_auth, "_google_identity", return_value=info):
            self.assertEqual(self.client.post("/api/auth/google", json={"credential": "tok"}).status_code, 200)
        u = self.store.by_email("v@example.com")
        self.assertTrue(u.verified)
        self.assertIsNone(u.password_hash)
        self.client.cookies.clear()
        r = self.client.post("/api/auth/login", json={"email": "v@example.com", "password": "password1"})
        self.assertEqual(r.json()["detail"], "bad_credentials")
        # turned back on: an unconfirmed password account must confirm again
        auth.reset_settings(self.cfg)
        self.client.post("/api/auth/register", json={"email": "w@example.com", "password": "password1"})
        r = self.client.post("/api/auth/login", json={"email": "w@example.com", "password": "password1"})
        self.assertEqual(r.json()["detail"], "not_verified")

    def test_admin_email_needs_code_when_verify_off(self) -> None:
        auth.reset_settings(dataclasses.replace(self.cfg, email_verify=False))
        with mock.patch.dict("os.environ", {"ADMIN_EMAILS": "boss@example.com"}):
            # a stranger signs up with the admin address: no session, a code goes to the real inbox
            r = self.client.post("/api/auth/register", json={"email": "boss@example.com", "password": "password1"})
            self.assertEqual(r.json(), {"ok": True})
            self.assertEqual(self.sent[-1][0], "boss@example.com")
            self.assertEqual(self.client.get("/api/auth/me").json()["user"], None)
            self.assertEqual(self.store.by_email("boss@example.com").effective_role, "public")
            r = self.client.post("/api/auth/login", json={"email": "boss@example.com", "password": "password1"})
            self.assertEqual(r.json()["detail"], "not_verified")
            # the real owner signs up again (overwrites the unproven account) and confirms with the code
            self.client.post("/api/auth/register", json={"email": "boss@example.com", "password": "password2"})
            r = self.client.post("/api/auth/verify", json={"email": "boss@example.com", "code": self.last_code()})
            self.assertEqual(r.status_code, 200, r.text)
            self.assertEqual(r.json()["user"]["role"], "admin")

    def test_google_token_checks(self) -> None:
        good = {"aud": "gid", "iss": "https://accounts.google.com", "email_verified": "true", "email": "a@b.co",
                "sub": "1", "exp": str(int(time.time()) + 60)}

        def answer(body: dict):  # noqa: ANN202
            return mock.Mock(status_code=200, json=lambda: body)

        with mock.patch.object(routes_auth.requests, "get", return_value=answer(good)):
            self.assertIsNotNone(routes_auth._google_identity("t", "gid"))
            self.assertIsNone(routes_auth._google_identity("t", "other-app"))
        for bad in ({"aud": "x"}, {"iss": "evil"}, {"email_verified": "false"}, {"exp": "1"}):
            with mock.patch.object(routes_auth.requests, "get", return_value=answer({**good, **bad})):
                self.assertIsNone(routes_auth._google_identity("t", "gid"), bad)

    def test_admin_api_with_key(self) -> None:
        self.signup()
        self.client.post("/api/auth/verify", json={"email": "ali@example.com", "code": self.last_code()})
        self.client.cookies.clear()
        self.assertEqual(self.client.get("/api/admin/users").status_code, 401)
        self.assertEqual(self.client.get("/api/admin/users", headers={"X-Admin-Key": "wrong"}).status_code, 401)
        h = {"X-Admin-Key": KEY}
        rows = self.client.get("/api/admin/users", headers=h).json()["users"]
        self.assertEqual([(r["email"], r["role"], r["source"], r["news"]) for r in rows],
                         [("ali@example.com", "public", "signup", True)])
        uid = rows[0]["id"]
        r = self.client.patch(f"/api/admin/users/{uid}", json={"role": "vip"}, headers=h)
        self.assertEqual((r.json()["user"]["role"], r.json()["user"]["source"]), ("vip", "manual"))
        self.assertEqual(self.client.get("/api/admin/users?role=vip", headers=h).json()["users"][0]["id"], uid)
        self.assertEqual(self.client.get("/api/admin/stats", headers=h).json()["vip"], 1)
        csv = self.client.get("/api/admin/users.csv", headers=h).text
        self.assertIn("ali@example.com,Ali,vip,manual", csv)
        inv = self.client.post("/api/admin/invites", json={"name": "Dekabr"}, headers=h).json()["invite"]
        self.assertTrue(inv["active"])
        self.assertFalse(self.client.patch(f"/api/admin/invites/{inv['code']}", json={"active": False},
                                           headers=h).json()["invite"]["active"])
        self.assertEqual(self.client.delete(f"/api/admin/users/{uid}", headers=h).status_code, 200)
        self.assertEqual(self.client.get("/api/admin/users", headers=h).json()["users"], [])

    def test_admin_api_needs_admin_session(self) -> None:
        self.signup()
        self.client.post("/api/auth/verify", json={"email": "ali@example.com", "code": self.last_code()})
        self.assertEqual(self.client.get("/api/admin/users").status_code, 403)          # a public user
        self.store.update(1, role="admin")
        auth.forget_user(1)
        self.assertEqual(self.client.get("/api/admin/users").status_code, 200)


class LoginOffTests(unittest.TestCase):
    """Local development (login off): the app is open, but the user list never is without the key."""

    def setUp(self) -> None:
        self.dir = tempfile.TemporaryDirectory()
        self.store = UserStore(Path(self.dir.name) / "users.db")
        users.set_user_store(self.store)
        self.cfg = AuthSettings(secret=SECRET, required=False, admin_api_key=KEY)
        auth.reset_settings(self.cfg)
        app = FastAPI()
        app.include_router(admin_router)
        app.add_api_route("/api/candles", lambda: {"ok": True}, methods=["GET"])
        app.add_middleware(AuthMiddleware, settings=self.cfg)
        self.client = TestClient(app)

    def tearDown(self) -> None:
        auth.reset_settings(None)
        users.set_user_store(None)
        self.store.close()
        self.dir.cleanup()

    def test_open_app_closed_admin(self) -> None:
        self.assertEqual(self.client.get("/api/candles").status_code, 200)
        self.assertEqual(self.client.get("/api/admin/users").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/users", headers={"X-Admin-Key": KEY}).status_code, 200)


if __name__ == "__main__":
    unittest.main()
