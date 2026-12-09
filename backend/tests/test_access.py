"""Per-user storage (drawings, demo accounts) and the admin / member feature switches."""
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

from fastapi import FastAPI
from fastapi.testclient import TestClient

from api import access, auth, users
from api.auth import AuthMiddleware, AuthSettings, new_session, sign_session
from api.users import UserStore
from api.routes_access import router as access_router
from api.routes_pine import router as pine_router
from market.drawings import DrawingStore
from market.paper import PaperStore

SECRET = b"s" * 32


class OwnerStorageTests(unittest.TestCase):
    def setUp(self) -> None:
        self.dir = tempfile.TemporaryDirectory()
        self.db = Path(self.dir.name) / "t.db"

    def tearDown(self) -> None:
        self.dir.cleanup()

    def test_drawings_are_per_owner(self) -> None:
        with DrawingStore(self.db) as s:
            self.assertTrue(s.put("abcdef1", "XAU_USD", {"id": "abcdef1"}, "tg1"))
            self.assertTrue(s.put("abcdef2", "XAU_USD", {"id": "abcdef2"}, "tg2"))
            self.assertEqual([d["id"] for d in s.list("XAU_USD", "tg1")], ["abcdef1"])
            self.assertEqual(s.list("XAU_USD", ""), [])
            # another user cannot overwrite or remove it with the same id
            self.assertFalse(s.put("abcdef1", "XAU_USD", {"id": "abcdef1", "x": 1}, "tg2"))
            self.assertFalse(s.remove("abcdef1", "tg2"))
            self.assertEqual(s.remove_all("XAU_USD", "tg2"), 1)
            self.assertEqual(len(s.list("XAU_USD", "tg1")), 1)

    def test_old_database_gets_owner_column(self) -> None:
        import sqlite3
        conn = sqlite3.connect(self.db)
        conn.execute("CREATE TABLE drawings (id TEXT PRIMARY KEY, instrument TEXT NOT NULL, data TEXT NOT NULL, "
                     "updated INTEGER NOT NULL, removed INTEGER NOT NULL DEFAULT 0)")
        conn.execute("INSERT INTO drawings VALUES ('old0001', 'XAU_USD', '{\"id\":\"old0001\"}', 1, 0)")
        conn.commit()
        conn.close()
        with DrawingStore(self.db) as s:
            self.assertEqual([d["id"] for d in s.list("XAU_USD")], ["old0001"])   # the original user's
            self.assertEqual(s.list("XAU_USD", "tg5"), [])

    def test_paper_accounts_are_per_owner(self) -> None:
        s = PaperStore(self.db)
        a = s.load("live", "tg1")
        a.balance = 123.0
        s.save(a, "tg1")
        s.save(s.load("live"), "")
        self.assertEqual(s.load("live", "tg1").balance, 123.0)
        self.assertEqual(s.load("live", "tg1").name, "live")
        self.assertNotEqual(s.load("live", "tg2").balance, 123.0)
        self.assertEqual(sorted(s.owners("live")), ["", "tg1"])
        s.close()

    def test_legacy_owner_keeps_old_data(self) -> None:
        with mock.patch.dict("os.environ", {"AUTH_LEGACY_OWNER": "Me@Example.com"}):
            self.assertEqual(access.owner_key({"uid": 42, "email": "me@example.com"}), "")
            self.assertEqual(access.owner_key({"uid": 7, "email": "x@example.com"}), "u7")
        self.assertEqual(access.owner_key(None), "")


class FeatureTests(unittest.TestCase):
    def setUp(self) -> None:
        self.dir = tempfile.TemporaryDirectory()
        self.patch = mock.patch.object(access, "ACCESS_FILE", Path(self.dir.name) / "access.json")
        self.patch.start()
        self.store = UserStore(Path(self.dir.name) / "users.db")
        users.set_user_store(self.store)
        cfg = AuthSettings(secret=SECRET, required=True)
        app = FastAPI()
        app.include_router(access_router)
        app.include_router(pine_router)
        for path in ("/api/market/sync", "/api/market/token", "/api/paper/live", "/api/paper/replay", "/api/candles"):
            app.add_api_route(path, lambda: {"ok": True}, methods=["GET"])
        app.add_middleware(AuthMiddleware, settings=cfg)
        self.client = TestClient(app)

    def tearDown(self) -> None:
        users.set_user_store(None)
        self.store.close()
        self.patch.stop()
        self.dir.cleanup()

    def login(self, role: str) -> None:
        email = f"{role}@example.com"
        user = self.store.by_email(email) or self.store.register(email, "password1", role, False, None)
        self.store.mark_verified(user.id)
        self.store.update(user.id, role=role)
        auth.forget_user(user.id)
        user = self.store.by_id(user.id)
        self.client.cookies.set(auth.COOKIE, sign_session(new_session(user), SECRET))

    def test_no_cookie_is_refused(self) -> None:
        self.assertEqual(self.client.get("/api/candles").status_code, 401)

    def test_member_defaults(self) -> None:
        for role in ("public", "vip"):
            self.login(role)
            self.assertEqual(self.client.get("/api/candles").status_code, 200)
            self.assertEqual(self.client.get("/api/paper/live").status_code, 200)
            self.assertEqual(self.client.get("/api/paper/replay").status_code, 200)
            self.assertEqual(self.client.get("/api/market/sync").status_code, 403)
            r = self.client.get("/api/access").json()
            self.assertEqual(r["role"], role)
            self.assertEqual(r["features"], ["replay", "paper"])
            self.assertEqual(self.client.put("/api/access", json={"member_features": ["data"]}).status_code, 403)

    def test_admin_switches_member_features(self) -> None:
        self.login("admin")
        self.assertEqual(self.client.get("/api/market/token").status_code, 200)
        r = self.client.put("/api/access", json={"member_features": ["data", "scenarios", "replay", "bogus"]})
        self.assertEqual(r.json()["member_features"], ["replay"])      # data / scenarios: admins only
        self.assertEqual(r.json()["all"], ["replay", "paper"])
        self.login("public")
        self.assertEqual(self.client.get("/api/market/sync").status_code, 403)
        self.assertEqual(self.client.get("/api/market/token").status_code, 403)   # never for members
        self.assertEqual(self.client.get("/api/paper/live").status_code, 403)
        self.assertEqual(self.client.get("/api/paper/replay").status_code, 200)

    def test_zen_is_vip_only(self) -> None:
        self.login("public")
        self.assertEqual(self.client.get("/api/indicator/source").json()["detail"], "vip_only")
        for role in ("vip", "admin"):
            self.login(role)
            self.assertEqual(self.client.get("/api/indicator/source").status_code, 200)
        self.assertFalse(access.is_vip({"role": "public"}))
        self.assertTrue(access.is_vip(None))           # login off: everything open

    def test_role_change_counts_at_once(self) -> None:
        self.login("public")
        self.assertEqual(self.client.get("/api/access").json()["role"], "public")
        user = self.store.by_email("public@example.com")
        self.store.update(user.id, role="vip")
        auth.forget_user(user.id)
        self.assertEqual(self.client.get("/api/access").json()["role"], "vip")

    def test_expired_vip_is_public(self) -> None:
        self.login("vip")
        user = self.store.by_email("vip@example.com")
        self.store.update(user.id, vip_until=int(time.time()) - 10)
        auth.forget_user(user.id)
        self.assertEqual(self.client.get("/api/access").json()["role"], "public")


if __name__ == "__main__":
    unittest.main()
