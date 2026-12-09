"""CME micro futures via Databento: the CME calendar, CSV parsing, the client, the cost guards.

No network: Databento is a fake session. Run from backend/:  py -3 -m unittest discover -s tests -v
"""
import unittest
from datetime import UTC, datetime
from unittest import mock

from market.bars import Bar
from market.databento import DatabentoClient, DatabentoError, parse_csv
from market.instruments import FUTURES_INSTRUMENTS, INSTRUMENTS, PARTNERS, SYNC_INSTRUMENTS, calendar_of
from market.resample import CME, bucket_end, bucket_start
from market.source import MarketClient


def utc(y: int, mo: int, d: int, h: int, mi: int = 0) -> int:
    return int(datetime(y, mo, d, h, mi, tzinfo=UTC).timestamp())


NS = 1_000_000_000


class CmeCalendarTests(unittest.TestCase):
    def test_day_opens_at_18_new_york(self) -> None:
        # July: New York is UTC-4, so 18:00 NY = 22:00 UTC
        self.assertEqual(bucket_start(utc(2026, 7, 15, 23), "D", CME), utc(2026, 7, 15, 22))
        self.assertEqual(bucket_start(utc(2026, 7, 15, 21), "D", CME), utc(2026, 7, 14, 22))
        # H4 from the session open: 18, 22, 02, 06, 10, 14 New York
        self.assertEqual(bucket_start(utc(2026, 7, 15, 15, 30), "H4", CME), utc(2026, 7, 15, 14))

    def test_week_opens_sunday_evening(self) -> None:
        wednesday = utc(2026, 7, 15, 12)
        self.assertEqual(bucket_start(wednesday, "W", CME), utc(2026, 7, 12, 22))   # Sunday 18:00 NY
        self.assertEqual(bucket_end(utc(2026, 7, 12, 22), "W", CME), utc(2026, 7, 19, 22))

    def test_futures_instruments(self) -> None:
        self.assertIs(calendar_of("MGC1"), CME)
        self.assertEqual([p.instrument for p in PARTNERS["MGC1"]], ["SIL1", "MHG1", "XAU_EUR"])
        self.assertFalse(INSTRUMENTS["MGC1"].live)
        # paid data never joins the automatic sync
        self.assertEqual(set(FUTURES_INSTRUMENTS), {"MGC1", "SIL1", "MHG1"})
        self.assertFalse(set(FUTURES_INSTRUMENTS) & set(SYNC_INSTRUMENTS))


class ParseCsvTests(unittest.TestCase):
    def test_fixed_point_prices_and_ns_times(self) -> None:
        t = utc(2026, 11, 2, 0)
        text = ("ts_event,rtype,publisher_id,instrument_id,open,high,low,close,volume\n"
                f"{(t + 60) * NS},33,1,42,2650100000000,2651000000000,2649900000000,2650500000000,12\n"
                f"{t * NS},33,1,42,2650000000000,2650200000000,2649800000000,2650100000000,7\n")
        self.assertEqual(parse_csv(text), [Bar(t, 2650.0, 2650.2, 2649.8, 2650.1, 7),
                                           Bar(t + 60, 2650.1, 2651.0, 2649.9, 2650.5, 12)])

    def test_pretty_values(self) -> None:
        text = ("ts_event,rtype,publisher_id,instrument_id,open,high,low,close,volume\n"
                "2026-11-02T00:00:00.000000000Z,33,1,42,2650.0,2650.2,2649.8,2650.1,7\n")
        self.assertEqual(parse_csv(text), [Bar(utc(2026, 11, 2, 0), 2650.0, 2650.2, 2649.8, 2650.1, 7)])


class FakeResponse:
    def __init__(self, body: object, status: int = 200) -> None:
        self.status_code = status
        self._body = body
        self.text = body if isinstance(body, str) else ""

    def json(self) -> object:
        return self._body


class FakeSession:
    def __init__(self, *bodies: object) -> None:
        self.bodies = list(bodies)
        self.calls: list[tuple[str, dict, tuple]] = []

    def post(self, url: str, data: dict, auth: tuple, timeout: float) -> FakeResponse:
        self.calls.append((url, data, auth))
        body = self.bodies.pop(0)
        return body if isinstance(body, FakeResponse) else FakeResponse(body)

    def close(self) -> None:
        pass


def csv_rows(*times: int) -> str:
    rows = "".join(f"{t * NS},33,1,42,1000000000,2000000000,500000000,1500000000,3\n" for t in times)
    return "ts_event,rtype,publisher_id,instrument_id,open,high,low,close,volume\n" + rows


class DatabentoClientTests(unittest.TestCase):
    def client(self, *bodies: object) -> DatabentoClient:
        return DatabentoClient(session=FakeSession(*bodies), key="db-test", base_url="https://x")  # type: ignore[arg-type]

    def test_no_key(self) -> None:
        client = DatabentoClient(session=FakeSession(), key="", base_url="https://x")  # type: ignore[arg-type]
        with self.assertRaises(DatabentoError):
            client.available_end()

    def test_candles_stop_at_the_available_end_and_page_by_month(self) -> None:
        t0 = utc(2026, 9, 1, 0)
        avail = t0 + 40 * 86400
        dataset_range = {"start": "2010-06-06T00:00:00.000000000Z", "end": "2030-01-01T00:00:00.000000000Z",
                         "schema": {"ohlcv-1m": {"end": datetime.fromtimestamp(avail, UTC).strftime("%Y-%m-%dT%H:%M:%S.000000000Z")}}}
        client = self.client(dataset_range, csv_rows(t0, t0 + 60), csv_rows(t0 + 31 * 86400))
        pages = list(client.candles("MGC1", "M1", t0, t0 + 365 * 86400))
        self.assertEqual([[b.time for b in p] for p in pages], [[t0, t0 + 60], [t0 + 31 * 86400]])
        calls = client._session.calls  # type: ignore[attr-defined]
        url, data, auth = calls[1]
        self.assertEqual(url, "https://x/timeseries.get_range")
        self.assertEqual((data["dataset"], data["symbols"], data["stype_in"], data["schema"], data["encoding"]),
                         ("GLBX.MDP3", "MGC.c.0", "continuous", "ohlcv-1m", "csv"))
        self.assertEqual(auth, ("db-test", ""))
        self.assertEqual(calls[2][1]["end"], datetime.fromtimestamp(avail, UTC).strftime("%Y-%m-%dT%H:%M:%SZ"))

    def test_cost(self) -> None:
        client = self.client({"end": "2030-01-01T00:00:00Z"}, 0.0123)
        self.assertAlmostEqual(client.cost("SIL1", "H1", utc(2026, 1, 1, 0), utc(2026, 2, 1, 0)), 0.0123)

    def test_error_message(self) -> None:
        client = self.client(FakeResponse({"detail": {"message": "Authentication failed."}}, 401))
        with self.assertRaisesRegex(DatabentoError, "Authentication failed"):
            client.available_end()

    def test_no_live(self) -> None:
        self.assertEqual(self.client().recent("MGC1", "M1", 0), [])

    def test_market_client_routes_futures(self) -> None:
        db = mock.MagicMock()
        MarketClient(mock.MagicMock(side_effect=AssertionError), mock.MagicMock(side_effect=AssertionError),
                     lambda: db).recent("MHG1", "M1", 0)
        db.recent.assert_called_once_with("MHG1", "M1", 0, "M")


class GuardTests(unittest.TestCase):
    def test_data_page_refuses_paid_downloads(self) -> None:
        from fastapi.testclient import TestClient

        from api.main import app
        with mock.patch.dict("os.environ", {"MARKET_LIVE": "0"}):
            with TestClient(app) as client:
                r = client.post("/api/market/sync", json={"instruments": ["MGC1"], "tfs": ["M1"], "days": 5})
        self.assertEqual(r.status_code, 400)
        self.assertIn("Databento", r.text)


if __name__ == "__main__":
    unittest.main()
