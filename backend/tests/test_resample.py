"""Bucket alignment around New York DST changes, and OHLCV aggregation.

2026 DST: starts Sunday 2026-03-08, ends Sunday 2026-11-01 (America/New_York).
Run from backend/:  py -3 -m unittest discover -s tests -v
"""
import unittest
from datetime import UTC, datetime

from market.bars import Bar
from market.resample import bucket_end, bucket_start, resample, trading_day_start, trading_week_start


def utc(y: int, mo: int, d: int, h: int, mi: int = 0) -> int:
    return int(datetime(y, mo, d, h, mi, tzinfo=UTC).timestamp())


class BucketTests(unittest.TestCase):
    def test_minute_and_hour_grid_is_utc(self) -> None:
        t = utc(2026, 7, 15, 13, 37)
        self.assertEqual(bucket_start(t, "M1"), utc(2026, 7, 15, 13, 37))
        self.assertEqual(bucket_start(t, "M3"), utc(2026, 7, 15, 13, 36))
        self.assertEqual(bucket_start(t, "M15"), utc(2026, 7, 15, 13, 30))
        self.assertEqual(bucket_start(t, "H1"), utc(2026, 7, 15, 13))

    def test_h4_summer_opens_at_9am_new_york(self) -> None:
        # 13:30 UTC = 09:30 EDT -> 09:00 NY bucket = 13:00 UTC
        self.assertEqual(bucket_start(utc(2026, 7, 15, 13, 30), "H4"), utc(2026, 7, 15, 13))

    def test_h4_winter_opens_at_9am_new_york(self) -> None:
        # 14:30 UTC = 09:30 EST -> 09:00 NY bucket = 14:00 UTC
        self.assertEqual(bucket_start(utc(2026, 1, 15, 14, 30), "H4"), utc(2026, 1, 15, 14))

    def test_h4_buckets_of_a_summer_day(self) -> None:
        day_open = utc(2026, 7, 14, 21)  # 17:00 EDT
        opens = sorted({bucket_start(day_open + m * 60, "H4") for m in range(24 * 60)})
        self.assertEqual(opens, [day_open + k * 4 * 3600 for k in range(6)])

    def test_trading_day_rolls_at_5pm_new_york(self) -> None:
        self.assertEqual(trading_day_start(utc(2026, 7, 15, 20, 59)), utc(2026, 7, 14, 21))
        self.assertEqual(trading_day_start(utc(2026, 7, 15, 21, 0)), utc(2026, 7, 15, 21))
        self.assertEqual(bucket_start(utc(2026, 1, 15, 22, 30), "D"), utc(2026, 1, 15, 22))

    def test_sunday_open_right_after_dst_start(self) -> None:
        # Sunday 2026-03-08 17:05 EDT = 21:05 UTC; that trading day opens 17:00 EDT = 21:00 UTC
        t = utc(2026, 3, 8, 21, 5)
        self.assertEqual(bucket_start(t, "H4"), utc(2026, 3, 8, 21))
        self.assertEqual(bucket_start(t, "D"), utc(2026, 3, 8, 21))
        # its week started Friday 2026-03-06 17:00 EST = 22:00 UTC
        self.assertEqual(trading_week_start(t), utc(2026, 3, 6, 22))

    def test_sunday_open_right_after_dst_end(self) -> None:
        # Sunday 2026-11-01 17:05 EST = 22:05 UTC
        t = utc(2026, 11, 1, 22, 5)
        self.assertEqual(bucket_start(t, "H4"), utc(2026, 11, 1, 22))
        self.assertEqual(trading_week_start(t), utc(2026, 10, 30, 21))  # Friday 17:00 EDT


class BucketEndTests(unittest.TestCase):
    def test_intraday(self) -> None:
        self.assertEqual(bucket_end(utc(2026, 7, 15, 13), "H1"), utc(2026, 7, 15, 14))
        self.assertEqual(bucket_end(utc(2026, 7, 15, 13), "H4"), utc(2026, 7, 15, 17))

    def test_day_with_dst_start_has_23_hours(self) -> None:
        # Trading day Sat 2026-03-07 17:00 EST (22:00 UTC) -> Sun 2026-03-08 17:00 EDT (21:00 UTC)
        self.assertEqual(bucket_end(utc(2026, 3, 7, 22), "D"), utc(2026, 3, 8, 21))
        # its last H4 bucket (13:00 EDT = 17:00 UTC) still ends at 17:00 NY
        self.assertEqual(bucket_end(utc(2026, 3, 8, 17), "H4"), utc(2026, 3, 8, 21))

    def test_week(self) -> None:
        self.assertEqual(bucket_end(utc(2026, 3, 6, 22), "W"), utc(2026, 3, 13, 21))


class ResampleTests(unittest.TestCase):
    def test_ohlcv_aggregation(self) -> None:
        start = utc(2026, 7, 15, 13)
        bars = [
            Bar(start, 10, 12, 9, 11, 5),
            Bar(start + 60, 11, 15, 10, 14, 7),
            Bar(start + 120, 14, 14, 8, 9, 1),
            Bar(start + 300, 9, 10, 9, 10, 2),  # next M5 bucket
        ]
        self.assertEqual(resample(bars, "M5"), [
            Bar(start, 10, 15, 8, 9, 13),
            Bar(start + 300, 9, 10, 9, 10, 2),
        ])

    def test_bucket_time_is_bucket_start_even_if_first_minute_missing(self) -> None:
        start = utc(2026, 7, 15, 13)
        self.assertEqual(resample([Bar(start + 120, 1, 2, 0.5, 1.5, 3)], "M5")[0].time, start)


if __name__ == "__main__":
    unittest.main()


class CalendarPeriodTests(unittest.TestCase):
    """TradingView's longer intervals: calendar months, day-anchored 90m / 3h / 6h / 8h."""

    def test_month_opens_with_its_first_trading_day(self) -> None:
        from datetime import datetime as dt
        from market.resample import CRYPTO, FX, bucket_end, bucket_start
        from market.resample import NEW_YORK as ny
        t = int(dt(2026, 3, 18, 10, 0, tzinfo=ny).timestamp())
        # FX: March opens the evening before the 1st (Feb 28 17:00 New York)
        self.assertEqual(bucket_start(t, "MN1", FX), int(dt(2026, 2, 28, 17, 0, tzinfo=ny).timestamp()))
        self.assertEqual(bucket_end(bucket_start(t, "MN1", FX), "MN1", FX),
                         int(dt(2026, 3, 31, 17, 0, tzinfo=ny).timestamp()))
        # the evening of Mar 31 is already April's first trading day
        late = int(dt(2026, 3, 31, 18, 0, tzinfo=ny).timestamp())
        self.assertEqual(bucket_start(late, "MN1", FX), int(dt(2026, 3, 31, 17, 0, tzinfo=ny).timestamp()))
        self.assertEqual(bucket_start(t, "MN3", FX), int(dt(2025, 12, 31, 17, 0, tzinfo=ny).timestamp()))
        self.assertEqual(bucket_start(t, "MN12", FX), int(dt(2025, 12, 31, 17, 0, tzinfo=ny).timestamp()))
        self.assertEqual(bucket_end(bucket_start(t, "MN6", FX), "MN6", FX),
                         int(dt(2026, 6, 30, 17, 0, tzinfo=ny).timestamp()))
        # crypto: midnight UTC on the 1st
        self.assertEqual(bucket_start(t, "MN1", CRYPTO), int(dt(2026, 3, 1, tzinfo=UTC).timestamp()))

    def test_day_anchored_intraday_buckets(self) -> None:
        from datetime import datetime as dt
        from market.resample import FX, bucket_start
        from market.series import _fits
        from market.resample import NEW_YORK as ny
        t = int(dt(2026, 3, 18, 0, 30, tzinfo=ny).timestamp())
        self.assertEqual(bucket_start(t, "H6", FX), int(dt(2026, 3, 17, 23, 0, tzinfo=ny).timestamp()))
        self.assertEqual(bucket_start(t, "H8", FX), int(dt(2026, 3, 17, 17, 0, tzinfo=ny).timestamp()))
        self.assertEqual(bucket_start(t, "M90", FX), int(dt(2026, 3, 18, 0, 30, tzinfo=ny).timestamp()))
        self.assertFalse(_fits("H4", "H6"))   # 21:00-01:00 crosses 23:00
        self.assertTrue(_fits("H2", "H6"))
        self.assertTrue(_fits("H4", "H8"))
        self.assertTrue(_fits("M30", "M90"))
        self.assertTrue(_fits("M15", "M45"))
        self.assertTrue(_fits("D", "MN3"))
        self.assertFalse(_fits("W", "MN1"))
