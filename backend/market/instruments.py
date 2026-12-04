"""Instruments and their SMT partners.

The partner table is a 1:1 translation of the ZEN Pine indicator (`pair1/pair2/pair3` and the
display names `p1n/p2n/p3n`, "last-version zen indicator.pine" lines 111-154) for its OANDA
symbols. Futures variants (MGC, SIL, MHG, ES1!, YM1!) are not on OANDA and are left out.

v1 main instruments are XAU_USD and NAS100_USD. XAU_EUR as a *main* would need XAG_EUR
(Pine: "Silver(EUR)"), which is not synced yet, so it is a partner only.
"""
from dataclasses import dataclass
from typing import Literal

InstrumentKind = Literal["metal", "index"]


@dataclass(frozen=True)
class Partner:
    instrument: str  # OANDA instrument id
    name: str        # label the Pine indicator shows in tooltips / box texts


@dataclass(frozen=True)
class Instrument:
    id: str          # OANDA instrument id
    tv_symbol: str   # TradingView symbol of the same OANDA feed
    label: str
    kind: InstrumentKind


INSTRUMENTS: dict[str, Instrument] = {
    i.id: i
    for i in (
        Instrument("XAU_USD", "OANDA:XAUUSD", "Gold", "metal"),
        Instrument("XAG_USD", "OANDA:XAGUSD", "Silver", "metal"),
        Instrument("XCU_USD", "OANDA:XCUUSD", "Copper", "metal"),
        Instrument("XAU_EUR", "OANDA:XAUEUR", "Gold/EUR", "metal"),
        Instrument("NAS100_USD", "OANDA:NAS100USD", "Nasdaq 100", "index"),
        Instrument("SPX500_USD", "OANDA:SPX500USD", "S&P 500", "index"),
        Instrument("US30_USD", "OANDA:US30USD", "Dow 30", "index"),
    )
}

# Main instrument -> (pair1, pair2, pair3?) in Pine order.
PARTNERS: dict[str, tuple[Partner, ...]] = {
    # is_gold (XAUUSD): pair1 XAGUSD "Silver", pair2 XCUUSD "Copper", pair3 XAUEUR "XAUEUR"
    "XAU_USD": (Partner("XAG_USD", "Silver"), Partner("XCU_USD", "Copper"), Partner("XAU_EUR", "XAUEUR")),
    # is_silver: pair1 XAUUSD "Gold", pair2 XCUUSD "Copper", pair3 XAUEUR "XAUEUR"
    "XAG_USD": (Partner("XAU_USD", "Gold"), Partner("XCU_USD", "Copper"), Partner("XAU_EUR", "XAUEUR")),
    # is_copper: pair1 XAUUSD "Gold", pair2 XAGUSD "Silver", pair3 XAUEUR "XAUEUR"
    "XCU_USD": (Partner("XAU_USD", "Gold"), Partner("XAG_USD", "Silver"), Partner("XAU_EUR", "XAUEUR")),
    # is_nq (CFD): pair1 SPX500USD "SPX500", pair2 US30USD "US30"
    "NAS100_USD": (Partner("SPX500_USD", "SPX500"), Partner("US30_USD", "US30")),
    # is_es (CFD): pair1 NAS100USD "NAS100", pair2 US30USD "US30"
    "SPX500_USD": (Partner("NAS100_USD", "NAS100"), Partner("US30_USD", "US30")),
    # is_ym (CFD): pair1 SPX500USD "SPX500", pair2 NAS100USD "NAS100"
    "US30_USD": (Partner("SPX500_USD", "SPX500"), Partner("NAS100_USD", "NAS100")),
}

MAIN_INSTRUMENTS: tuple[str, ...] = ("XAU_USD", "NAS100_USD")

# Everything the v1 mains need: the mains plus all their partners.
SYNC_INSTRUMENTS: tuple[str, ...] = tuple(
    dict.fromkeys(m for main in MAIN_INSTRUMENTS for m in (main, *(p.instrument for p in PARTNERS[main])))
)


def get_instrument(instrument_id: str) -> Instrument:
    try:
        return INSTRUMENTS[instrument_id]
    except KeyError:
        raise ValueError(f"unknown instrument {instrument_id!r}") from None
