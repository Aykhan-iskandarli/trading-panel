"""Background sync jobs and the /api/market endpoints, with a fake OANDA client (no network).

Run from backend/:  py -3 -m unittest discover -s tests -v
"""
import os
import tempfile
import threading
import unittest
from pathlib import Path
from unittest import mock

from fastapi.testclient import TestClient

import market.config as config
from market.bars import Bar
from market.jobs import JobManager
from market.store import Store
from market.sync import MAX_DAYS


class FakeClient:
    """Serves H1 bars every hour in [start, end), 3 per page; optional gate to hold a page."""

    def __init__(self, gate: threading.Event | None = None, fail_for: str | None = None) -> None:
        self.gate = gate
        self.fail_for = fail_for

    def __enter__(self) -> "FakeClient":
        return self

    def __exit__(self, *_: object) -> None:
        return None

    def candles(self, instrument: str, granularity: str, start: int, end: int, price: str = "M"):  # noqa: ANN201
        if instrument == self.fail_for:
            raise RuntimeError("OANDA 400: Invalid value specified for 'instrument'")
        t = start - start % 3600 + 3600
        page: list[Bar] = []
        while t < end:
            page.append(Bar(t, 1, 2, 0.5, 1.5, 1))
            if len(page) == 3:
                if self.gate is not None:
                    self.gate.wait(5)
                yield page
                page = []
            t += 3600
        if page:
            yield page


class JobManagerTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.db = Path(self.tmp.name) / "t.db"
        self.env = mock.patch.dict(os.environ, {"MARKET_DB_PATH": str(self.db)})
        self.env.start()

    def tearDown(self) -> None:
        self.env.stop()
        self.tmp.cleanup()

    def test_runs_every_series_and_stores_bars(self) -> None:
        jm = JobManager(client_factory=FakeClient)
        jm.start(["XAU_USD", "XAG_USD"], ["H1"], 1)
        jm.wait(10)
        job = jm.snapshot()
        self.assertEqual(job["status"], "done")
        self.assertEqual([i["status"] for i in job["items"]], ["done", "done"])
        self.assertTrue(all(i["written"] > 20 for i in job["items"]))
        with Store(self.db) as s:
            self.assertEqual({(x.instrument, x.tf) for x in s.series()}, {("XAU_USD", "H1"), ("XAG_USD", "H1")})

    def test_one_failing_series_does_not_stop_the_rest(self) -> None:
        jm = JobManager(client_factory=lambda: FakeClient(fail_for="XAG_USD"))
        jm.start(["XAU_USD", "XAG_USD", "XCU_USD"], ["H1"], 1)
        jm.wait(10)
        items = jm.snapshot()["items"]
        self.assertEqual([i["status"] for i in items], ["done", "failed", "done"])
        self.assertIn("Invalid value", items[1]["error"])

    def test_cancel_keeps_what_was_stored(self) -> None:
        gate = threading.Event()
        jm = JobManager(client_factory=lambda: FakeClient(gate=gate))
        jm.start(["XAU_USD", "XAG_USD"], ["H1"], 2)
        for _ in range(200):   # wait until the first series is fetching (held at the gate)
            if jm.snapshot()["items"][0]["status"] == "running":
                break
            threading.Event().wait(0.01)
        self.assertTrue(jm.cancel())
        gate.set()
        jm.wait(10)
        job = jm.snapshot()
        self.assertEqual(job["status"], "cancelled")
        self.assertEqual([i["status"] for i in job["items"]], ["cancelled", "cancelled"])
        self.assertEqual(job["items"][0]["written"], 3)          # the page in flight was stored
        with Store(self.db) as s:
            self.assertEqual(s.series()[0].count, 3)

    def test_only_one_job_at_a_time(self) -> None:
        gate = threading.Event()
        jm = JobManager(client_factory=lambda: FakeClient(gate=gate))
        jm.start(["XAU_USD"], ["H1"], 1)
        with self.assertRaises(Exception):
            jm.start(["XAU_USD"], ["H1"], 1)
        jm.cancel()
        gate.set()
        jm.wait(10)


class TokenTests(unittest.TestCase):
    def test_save_keeps_other_lines_and_replaces_old_values(self) -> None:
        with tempfile.TemporaryDirectory() as d, mock.patch.dict(os.environ, {}, clear=False):
            path = Path(d) / ".env"
            path.write_text("CORS_ORIGINS=x\nOANDA_API_TOKEN=old\n", encoding="utf-8")
            config.save_oanda_settings("abc-123", "live", path)
            self.assertEqual(path.read_text(encoding="utf-8").splitlines(),
                             ["CORS_ORIGINS=x", "OANDA_API_TOKEN=abc-123", "OANDA_ENVIRONMENT=live"])
            self.assertEqual(config.oanda_status(), {"configured": True, "environment": "live"})

    def test_rejects_bad_values(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            for token, env in (("a b", "practice"), ("x=y", "practice"), ("abc", "demo")):
                with self.assertRaises(ValueError):
                    config.save_oanda_settings(token, env, Path(d) / ".env")


class MarketApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.env = mock.patch.dict(os.environ, {"MARKET_DB_PATH": str(Path(self.tmp.name) / "t.db")})
        self.env.start()
        self.env_path = mock.patch.object(config, "ENV_PATH", Path(self.tmp.name) / ".env")
        self.env_path.start()
        from api.main import app
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.client.close()
        self.env_path.stop()
        self.env.stop()
        self.tmp.cleanup()

    def test_status_without_token_and_sync_refused(self) -> None:
        os.environ.pop("OANDA_API_TOKEN", None)
        body = self.client.get("/api/market/status").json()
        self.assertEqual(body["oanda"]["configured"], False)
        r = self.client.post("/api/market/sync", json={"instruments": ["XAU_USD"], "tfs": ["H1"], "days": 3})
        self.assertEqual(r.status_code, 400)

    def test_token_saved_and_never_returned(self) -> None:
        r = self.client.put("/api/market/token", json={"token": "secret-token-123", "environment": "practice"})
        self.assertEqual(r.status_code, 200)
        self.assertNotIn("secret-token-123", r.text)
        self.assertIn("secret-token-123", (Path(self.tmp.name) / ".env").read_text(encoding="utf-8"))
        self.assertNotIn("secret-token-123", self.client.get("/api/market/status").text)

    def test_sync_validation(self) -> None:
        os.environ["OANDA_API_TOKEN"] = "t"
        bad = [{"instruments": ["FOO"], "tfs": ["H1"], "days": 3},
               {"instruments": ["XAU_USD"], "tfs": ["M3"], "days": 3},
               {"instruments": ["XAU_USD"], "tfs": ["H1"], "days": MAX_DAYS + 1}]
        self.assertEqual([self.client.post("/api/market/sync", json=b).status_code for b in bad], [400, 400, 422])


if __name__ == "__main__":
    unittest.main()
