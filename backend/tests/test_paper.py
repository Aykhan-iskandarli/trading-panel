"""Paper trading: fills, TP / SL, gaps, commission, catch-up from M1 bars, the replay account API."""
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from fastapi.testclient import TestClient

from market.bars import Bar
from market.oanda import Tick
from market.paper import Account, PaperError, advance, close_position, lot_size, on_bar, place_order
from market.paper_live import PaperEngine
from market.store import Store

T0 = 1_717_000_000 // 60 * 60   # a whole minute


def bars(*rows: tuple[float, float, float, float], start: int = T0) -> list[Bar]:
    return [Bar(start + i * 60, o, h, low, c, 1) for i, (o, h, low, c) in enumerate(rows)]


def reader(series: dict[str, list[Bar]]):
    return lambda inst, start, end: [b for b in series.get(inst, []) if start <= b.time < end]


class EngineTests(unittest.TestCase):
    def setUp(self) -> None:
        self.acc = Account(name="live", balance=10_000, initial=10_000)

    def test_lot_sizes(self) -> None:
        self.assertEqual(lot_size("XAU_USD"), 100)
        self.assertEqual(lot_size("EUR_USD"), 100_000)
        self.assertEqual(lot_size("MGC1"), 10)
        self.assertEqual(lot_size("BTC_USD"), 1)

    def test_market_order_fills_at_once_and_tp_closes_it(self) -> None:
        pos = place_order(self.acc, "XAU_USD", "buy", "market", 0.5, None, 2010, 1995, T0 + 10, 2000)
        self.assertEqual(pos.entry, 2000)
        self.assertEqual(len(self.acc.positions), 1)
        # the bar the order was placed in does not count; the next one reaches the TP
        on_bar(self.acc, "XAU_USD", T0, T0 + 60, 2000, 2012, 1999, 2011)
        self.assertEqual(len(self.acc.positions), 1)
        on_bar(self.acc, "XAU_USD", T0 + 60, T0 + 120, 2005, 2012, 2004, 2011)
        self.assertEqual(self.acc.positions, [])
        trade = self.acc.history[0]
        self.assertEqual((trade.reason, trade.exit), ("tp", 2010))
        self.assertAlmostEqual(trade.pnl, 10 * 0.5 * 100)          # 500
        self.assertAlmostEqual(trade.risk, 5 * 0.5 * 100)          # 250 -> +2R
        self.assertAlmostEqual(self.acc.balance, 10_500)

    def test_sl_first_when_a_bar_reaches_both(self) -> None:
        place_order(self.acc, "XAU_USD", "sell", "market", 1, None, 1990, 2005, T0, 2000)
        on_bar(self.acc, "XAU_USD", T0 + 60, T0 + 120, 2000, 2006, 1989, 1995)
        self.assertEqual(self.acc.history[0].reason, "sl")
        self.assertAlmostEqual(self.acc.history[0].pnl, -500)

    def test_limit_and_stop_orders_and_gaps(self) -> None:
        place_order(self.acc, "XAU_USD", "buy", "limit", 1, 1990, None, None, T0, 2000)
        place_order(self.acc, "XAU_USD", "buy", "stop", 1, 2010, None, None, T0, 2000)
        self.assertEqual(len(self.acc.orders), 2)
        on_bar(self.acc, "XAU_USD", T0 + 60, T0 + 120, 2000, 2005, 1995, 2001)     # nothing reached
        self.assertEqual(len(self.acc.orders), 2)
        on_bar(self.acc, "XAU_USD", T0 + 120, T0 + 180, 1985, 1992, 1984, 1990)    # gapped below the limit
        self.assertEqual([p.entry for p in self.acc.positions], [1990])            # a limit fills at the limit
        on_bar(self.acc, "XAU_USD", T0 + 180, T0 + 240, 2015, 2020, 2014, 2018)    # gapped above the stop
        self.assertEqual([p.entry for p in self.acc.positions], [1990, 2015])      # a stop slips to the open
        self.assertEqual(self.acc.orders, [])

    def test_marketable_limit_fills_now_and_bad_brackets_are_refused(self) -> None:
        pos = place_order(self.acc, "XAU_USD", "buy", "limit", 1, 2010, None, None, T0, 2000)
        self.assertEqual(pos.entry, 2000)
        with self.assertRaises(PaperError):
            place_order(self.acc, "XAU_USD", "buy", "market", 1, None, 1990, None, T0, 2000)   # TP below
        with self.assertRaises(PaperError):
            place_order(self.acc, "XAU_USD", "sell", "market", 1, None, None, 1990, T0, 2000)  # SL below
        with self.assertRaises(PaperError):
            place_order(self.acc, "XAU_USD", "buy", "market", 1, None, None, None, T0, None)   # no price

    def test_commission_both_sides(self) -> None:
        self.acc.commission = 3
        pos = place_order(self.acc, "XAU_USD", "buy", "market", 2, None, None, None, T0, 2000)
        self.assertAlmostEqual(self.acc.balance, 10_000 - 6)
        trade = close_position(self.acc, pos, 2001, T0 + 60, "manual")
        self.assertAlmostEqual(trade.pnl, 200 - 12)
        self.assertAlmostEqual(self.acc.balance, 10_000 + 200 - 12)

    def test_advance_catches_up_from_m1_bars(self) -> None:
        place_order(self.acc, "XAU_USD", "buy", "limit", 1, 1990, 2010, None, T0 + 30, 2000)
        series = {"XAU_USD": bars((2000, 2001, 1989, 1990), (1990, 1995, 1988, 1994), (1994, 2011, 1993, 2008))}
        advance(self.acc, T0 + 180, reader(series))
        # the first bar started before the order: no fill there; the second fills; the third hits the TP
        self.assertEqual(self.acc.history[0].entry, 1990)
        self.assertEqual(self.acc.history[0].reason, "tp")
        self.assertEqual(self.acc.active_instruments(), set())

    def test_live_engine_uses_fresh_ticks_once(self) -> None:
        place_order(self.acc, "XAU_USD", "buy", "market", 1, None, 2002, None, T0, 2000)
        ticks = {"XAU_USD": Tick("XAU_USD", T0 + 5, 2003)}
        engine = PaperEngine(ticks.get)
        store = mock.Mock(read=mock.Mock(return_value=[]))
        self.assertTrue(engine.run(self.acc, T0 + 6, store))
        self.assertEqual(self.acc.history[0].exit, 2002)
        self.assertFalse(engine.run(self.acc, T0 + 7, store))   # the same tick is not applied again


class PaperApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        path = Path(self.tmp.name) / "t.db"
        self.env = mock.patch.dict(os.environ, {"MARKET_DB_PATH": str(path)})
        self.env.start()
        with Store(path) as store:
            store.upsert("XAU_USD", "M1", "M", bars(
                (2000, 2001, 1999, 2000), (2000, 2002, 1998, 2001), (2001, 2004, 2000, 2003),
                (2003, 2012, 2002, 2011), (2011, 2013, 2009, 2012)))
        from api.main import app
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.env.stop()
        self.tmp.cleanup()

    def test_replay_account_trades_on_the_replay_clock(self) -> None:
        r = self.client.post("/api/paper/replay/orders", json={"instrument": "XAU_USD", "side": "buy", "qty": 1})
        self.assertEqual(r.status_code, 400)          # no replay yet
        acc = self.client.post("/api/paper/replay/clock", json={"t": T0 + 120, "start": True}).json()
        self.assertEqual(acc["clock"], T0 + 120)
        acc = self.client.post("/api/paper/replay/orders", json={
            "instrument": "XAU_USD", "side": "buy", "type": "market", "qty": 1, "tp": 2010, "sl": 1990}).json()
        self.assertEqual(acc["positions"][0]["entry"], 2001)       # last close before the clock
        self.assertEqual(acc["lot_sizes"]["XAU_USD"], 100)
        acc = self.client.post("/api/paper/replay/clock", json={"t": T0 + 180}).json()
        self.assertEqual(len(acc["positions"]), 1)
        self.assertAlmostEqual(acc["positions"][0]["pnl"], 200)    # 2003 - 2001
        acc = self.client.post("/api/paper/replay/clock", json={"t": T0 + 240}).json()
        self.assertEqual(acc["positions"], [])
        self.assertEqual(acc["history"][0]["reason"], "tp")
        self.assertAlmostEqual(acc["balance"], 10_000 + 900)
        # going back in time starts a new session; the journal stays
        acc = self.client.post("/api/paper/replay/clock", json={"t": T0 + 60}).json()
        self.assertEqual(len(acc["history"]), 1)

    def test_pending_order_edit_cancel_and_reset(self) -> None:
        self.client.post("/api/paper/replay/clock", json={"t": T0 + 120, "start": True})
        acc = self.client.post("/api/paper/replay/orders", json={
            "instrument": "XAU_USD", "side": "sell", "type": "limit", "qty": 2, "price": 2050}).json()
        order = acc["orders"][0]
        acc = self.client.patch(f"/api/paper/replay/orders/{order['id']}", json={"price": 2040, "sl": 2060}).json()
        self.assertEqual((acc["orders"][0]["price"], acc["orders"][0]["sl"]), (2040, 2060))
        bad = self.client.patch(f"/api/paper/replay/orders/{order['id']}", json={"price": 2040, "sl": 2030})
        self.assertEqual(bad.status_code, 400)                     # SL below a sell's entry
        acc = self.client.patch(f"/api/paper/replay/orders/{order['id']}",
                                json={"price": 1995, "type": "stop", "qty": 3, "sl": 2000, "tp": 1980}).json()
        self.assertEqual((acc["orders"][0]["type"], acc["orders"][0]["qty"]), ("stop", 3))
        acc = self.client.delete(f"/api/paper/replay/orders/{order['id']}").json()
        self.assertEqual(acc["orders"], [])
        acc = self.client.post("/api/paper/replay/reset", json={"balance": 50_000, "commission": 2.5}).json()
        self.assertEqual((acc["balance"], acc["initial"], acc["commission"]), (50_000, 50_000, 2.5))
        self.assertEqual(acc["clock"], T0 + 120)

    def test_manual_close_and_validation(self) -> None:
        self.client.post("/api/paper/replay/clock", json={"t": T0 + 120, "start": True})
        acc = self.client.post("/api/paper/replay/orders", json={
            "instrument": "XAU_USD", "side": "sell", "qty": 1}).json()
        pid = acc["positions"][0]["id"]
        self.client.post("/api/paper/replay/clock", json={"t": T0 + 180})
        # sold at 2001, price now 2003: an SL under the price is refused; a TP / SL around it is fine
        bad = self.client.patch(f"/api/paper/replay/positions/{pid}", json={"sl": 2002})
        self.assertEqual(bad.status_code, 400)
        ok = self.client.patch(f"/api/paper/replay/positions/{pid}", json={"sl": 2010, "tp": 1990}).json()
        self.assertEqual(ok["positions"][0]["sl"], 2010)
        acc = self.client.post(f"/api/paper/replay/positions/{pid}/close").json()
        self.assertAlmostEqual(acc["history"][0]["pnl"], -200)     # sold 2001, bought back 2003
        bad = self.client.post("/api/paper/replay/orders", json={
            "instrument": "XAU_USD", "side": "buy", "qty": 1, "tp": 1900})
        self.assertEqual(bad.status_code, 400)
        self.assertIn("TP", bad.json()["detail"])
        self.assertEqual(self.client.get("/api/paper/nope").status_code, 422)
        price = self.client.get("/api/paper/replay/price", params={"instrument": "XAU_USD"}).json()
        self.assertEqual((price["price"], price["tradable"]), (2003, True))   # last close before the clock


if __name__ == "__main__":
    unittest.main()
