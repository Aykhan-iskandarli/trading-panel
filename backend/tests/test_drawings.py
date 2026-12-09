"""Chart drawings API: save, list, update, remove (and bring back), validation."""
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from fastapi.testclient import TestClient


def drawing(i: str = "abc123", **over: object) -> dict:
    d = {"id": i, "instrument": "XAU_USD", "type": "trendline",
         "points": [{"time": 1717000000, "price": 2300.5}, {"time": 1717003600, "price": 2310}],
         "style": {"color": "#2962ff", "width": 2, "line": "solid"}, "created": 1717000000}
    d.update(over)
    return d


class DrawingsApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.env = mock.patch.dict(os.environ, {"MARKET_DB_PATH": str(Path(self.tmp.name) / "t.db")})
        self.env.start()
        from api.main import app
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.env.stop()
        self.tmp.cleanup()

    def list(self, instrument: str = "XAU_USD") -> list[dict]:
        r = self.client.get("/api/drawings", params={"instrument": instrument})
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()["drawings"]

    def test_put_list_update_remove_restore(self) -> None:
        self.assertEqual(self.list(), [])
        self.assertEqual(self.client.put("/api/drawings/abc123", json=drawing()).status_code, 200)
        self.client.put("/api/drawings/fib999", json=drawing("fib999", type="fib", levels=[0, 0.5, 1]))
        self.client.put("/api/drawings/nas111", json=drawing("nas111", instrument="NAS100_USD"))
        got = self.list()
        self.assertEqual([d["id"] for d in got], ["abc123", "fib999"])
        self.assertEqual(got[1]["levels"], [0, 0.5, 1])
        self.client.put("/api/drawings/gann01", json=drawing("gann01", type="gann", levels=[0, 0.5, 1],
                                                             options={"timeLevels": False, "background": False}))
        gann = [d for d in self.list() if d["id"] == "gann01"][0]
        self.assertEqual(gann["options"], {"timeLevels": False, "background": False})
        self.client.delete("/api/drawings/gann01")
        # long / short keep their account, risk and lot size (numbers next to switches)
        pos = {"account": 50000, "risk": 0.5, "riskInCash": False, "lotSize": 100}
        self.client.put("/api/drawings/long01", json=drawing("long01", type="long", options=pos))
        got_pos = [d for d in self.list() if d["id"] == "long01"][0]["options"]
        self.assertEqual(got_pos, pos)
        self.assertIs(got_pos["riskInCash"], False)
        self.client.delete("/api/drawings/long01")
        # Settings window: colours as text, level colours / switches
        fib = drawing("fib777", type="fib", levels=[0, 0.5, 1],
                      levelStyles=[{"value": 0, "color": "#787b86", "visible": True},
                                   {"value": 0.5, "color": "#ff9800", "visible": False},
                                   {"value": 1, "color": "#787b86"}],
                      options={"textColor": "#ffffff", "fontSize": 14, "reverse": True})
        self.assertEqual(self.client.put("/api/drawings/fib777", json=fib).status_code, 200)
        got_fib = [d for d in self.list() if d["id"] == "fib777"][0]
        self.assertEqual(got_fib["levelStyles"][1], {"value": 0.5, "color": "#ff9800", "visible": False})
        self.assertTrue(got_fib["levelStyles"][2]["visible"])
        self.assertEqual(got_fib["options"], {"textColor": "#ffffff", "fontSize": 14, "reverse": True})
        too_long = drawing("fib778", type="fib", options={"textColor": "x" * 41})
        self.assertEqual(self.client.put("/api/drawings/fib778", json=too_long).status_code, 422)
        self.client.delete("/api/drawings/fib777")

        self.client.put("/api/drawings/abc123", json=drawing(style={"color": "#ff0000", "width": 3, "line": "dashed"}))
        self.assertEqual(self.list()[0]["style"]["color"], "#ff0000")

        self.assertEqual(self.client.delete("/api/drawings/abc123").json(), {"removed": True})
        self.assertEqual([d["id"] for d in self.list()], ["fib999"])
        self.client.put("/api/drawings/abc123", json=drawing())        # undo
        self.assertEqual(len(self.list()), 2)

        self.assertEqual(self.client.delete("/api/drawings", params={"instrument": "XAU_USD"}).json(), {"removed": 2})
        self.assertEqual(self.list(), [])
        self.assertEqual(len(self.list("NAS100_USD")), 1)

    def test_validation(self) -> None:
        self.assertEqual(self.client.put("/api/drawings/abc123", json=drawing(type="laser")).status_code, 422)
        self.assertEqual(self.client.put("/api/drawings/abc123", json=drawing(points=[])).status_code, 422)
        self.assertEqual(self.client.put("/api/drawings/other1", json=drawing()).status_code, 400)
        self.assertEqual(self.client.put("/api/drawings/abc123", json=drawing(instrument="FOO_BAR")).status_code, 400)
        self.assertEqual(self.client.put("/api/drawings/a%20b", json=drawing()).status_code, 422)


if __name__ == "__main__":
    unittest.main()
