"""Jarvis → ZEN Pine sync: input parsing and the polling logic (no network)."""
import tempfile
import unittest
from pathlib import Path

from indicators.pine_source import PORTED_PINE, PineSync, parse_defaults, sha256_of

PINE = "//@version=5\nindicator(\"ZEN\")\nnumCandles = input.int(6, \"Candles\")\nhtfChoice = input.string(\"1H\", \"HTF\", options=[\"1H\", \"4H\"])\n"


class FakeResponse:
    def __init__(self, status: int, body: dict | None = None) -> None:
        self.status_code = status
        self._body = body or {}

    def json(self) -> dict:
        return self._body


class FakeSession:
    def __init__(self, *responses: FakeResponse) -> None:
        self.responses = list(responses)
        self.calls: list[tuple[str, dict]] = []

    def get(self, url: str, headers: dict, timeout: float) -> FakeResponse:
        self.calls.append((url, headers))
        return self.responses.pop(0)


def meta(content: str, version: int = 1) -> dict:
    return {"version": version, "sha256": sha256_of(content), "name": "ZEN", "note": None,
            "created_at": "2026-12-05T09:00:00+00:00"}


class ParseDefaultsTests(unittest.TestCase):
    def test_ported_pine(self) -> None:
        d = parse_defaults(PORTED_PINE.read_text(encoding="utf-8"))
        self.assertEqual(d["sdTf"], "H4")
        self.assertEqual(d["sdNumCandles"], 4)
        self.assertEqual(d["smtfTf"], "chart")
        self.assertEqual(d["ssmtMode"], "90m")
        self.assertEqual(d["smtfLabelColor"], "#FFFFFF")
        self.assertIs(d["smtfNoFvgAsDiv"], False)

    def test_changed_inputs(self) -> None:
        d = parse_defaults(PINE)
        self.assertEqual(d, {"sdNumCandles": 6, "sdTf": "H1"})


class PineSyncTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def sync(self, *responses: FakeResponse) -> PineSync:
        return PineSync("https://jarvis.test", "k", self.dir, FakeSession(*responses))

    def test_not_configured(self) -> None:
        s = PineSync("", "", self.dir, FakeSession())
        self.assertFalse(s.state.configured)
        self.assertFalse(s.check())

    def test_new_version_is_taken_over_and_persisted(self) -> None:
        s = self.sync(FakeResponse(200, meta(PINE, 3)), FakeResponse(200, {**meta(PINE, 3), "content": PINE}))
        self.assertTrue(s.check())
        self.assertEqual(s.state.version, 3)
        self.assertEqual(s.state.defaults["sdNumCandles"], 6)
        self.assertIsNone(s.state.error)
        self.assertEqual(s.session.calls[0][1]["X-Integration-Key"], "k")
        again = PineSync("https://jarvis.test", "k", self.dir, FakeSession())   # restart: read from disk
        self.assertEqual(again.state.version, 3)
        self.assertEqual(again.state.defaults["sdTf"], "H1")

    def test_not_modified_sends_etag(self) -> None:
        s = self.sync(FakeResponse(200, meta(PINE)), FakeResponse(200, {**meta(PINE), "content": PINE}),
                      FakeResponse(304))
        s.check()
        self.assertFalse(s.check())
        self.assertEqual(s.session.calls[-1][1]["If-None-Match"], f'"{sha256_of(PINE)}"')

    def test_sha_mismatch_is_rejected(self) -> None:
        s = self.sync(FakeResponse(200, meta(PINE)), FakeResponse(200, {**meta(PINE), "content": PINE + "x"}))
        self.assertFalse(s.check())
        self.assertIsNone(s.state.version)
        self.assertIn("sha256", s.state.error)

    def test_errors_keep_the_last_version(self) -> None:
        s = self.sync(FakeResponse(200, meta(PINE)), FakeResponse(200, {**meta(PINE), "content": PINE}),
                      FakeResponse(401), FakeResponse(404))
        s.check()
        self.assertFalse(s.check())
        self.assertIn("401", s.state.error)
        self.assertFalse(s.check())
        self.assertEqual(s.state.version, 1)

    def test_crlf_and_bom_match_jarvis_sha(self) -> None:
        self.assertEqual(sha256_of("﻿a\r\nb"), sha256_of("a\nb"))


if __name__ == "__main__":
    unittest.main()
