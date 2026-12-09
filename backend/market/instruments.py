"""Instruments, where their data comes from, and their SMT partners.

The partner table is a 1:1 translation of the ZEN Pine indicator (`pair1/pair2/pair3` and the
display names `p1n/p2n/p3n`, lines 111-154 of zen-indicator.pine) for the symbols we have data
for. Left out: futures variants (MGC, SIL, MHG, ES1!, YM1!), DXY (USDJPY's pair2) and TOTAL3
(BTC's pair2): neither OANDA nor Binance serves them.

Every instrument with a partner set also gets the indicator on its own chart (a partner chart, the
third chart): XAU_EUR uses XAG_EUR ("Silver(EUR)").

Sources: forex, metals and index CFDs come from OANDA; crypto comes from Binance (24/7, the
candles TradingView shows for BINANCE:BTCUSDT); CME micro futures (MGC1!, SIL1!, MHG1!) come from
Databento, history only: they are downloaded on request (it costs credits), never automatically.
The source decides the calendar (resample.Calendar).
"""
from dataclasses import dataclass
from typing import Literal

from .resample import CME, CRYPTO, FX, Calendar

InstrumentKind = Literal["metal", "index", "forex", "crypto", "futures"]
Source = Literal["oanda", "binance", "databento"]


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
    source: Source = "oanda"
    symbol: str = ""   # the source's own symbol when it differs from `id` (BTCUSDT, MGC.c.0)

    @property
    def calendar(self) -> Calendar:
        return {"binance": CRYPTO, "databento": CME}.get(self.source, FX)

    @property
    def live(self) -> bool:
        """Has a live feed (Databento futures are history only)."""
        return self.source != "databento"


INSTRUMENTS: dict[str, Instrument] = {
    i.id: i
    for i in (
        Instrument("XAU_USD", "OANDA:XAUUSD", "Gold", "metal"),
        Instrument("XAG_USD", "OANDA:XAGUSD", "Silver", "metal"),
        Instrument("XCU_USD", "OANDA:XCUUSD", "Copper", "metal"),
        Instrument("XAU_EUR", "OANDA:XAUEUR", "Gold/EUR", "metal"),
        Instrument("XAG_EUR", "OANDA:XAGEUR", "Silver/EUR", "metal"),
        Instrument("NAS100_USD", "OANDA:NAS100USD", "Nasdaq 100", "index"),
        Instrument("SPX500_USD", "OANDA:SPX500USD", "S&P 500", "index"),
        Instrument("US30_USD", "OANDA:US30USD", "Dow 30", "index"),
        Instrument("EUR_USD", "OANDA:EURUSD", "Euro / US Dollar", "forex"),
        Instrument("GBP_USD", "OANDA:GBPUSD", "British Pound / US Dollar", "forex"),
        Instrument("USD_JPY", "OANDA:USDJPY", "US Dollar / Japanese Yen", "forex"),
        Instrument("AUD_USD", "OANDA:AUDUSD", "Australian Dollar / US Dollar", "forex"),
        Instrument("EUR_GBP", "OANDA:EURGBP", "Euro / British Pound", "forex"),
        Instrument("EUR_CHF", "OANDA:EURCHF", "Euro / Swiss Franc", "forex"),
        Instrument("USD_CHF", "OANDA:USDCHF", "US Dollar / Swiss Franc", "forex"),
        Instrument("NZD_USD", "OANDA:NZDUSD", "New Zealand Dollar / US Dollar", "forex"),
        Instrument("BTC_USD", "BINANCE:BTCUSDT", "Bitcoin", "crypto", "binance", "BTCUSDT"),
        Instrument("ETH_USD", "BINANCE:ETHUSDT", "Ethereum", "crypto", "binance", "ETHUSDT"),
        # Continuous front month, calendar roll at expiry (Databento "c" rule), like TradingView's 1!.
        Instrument("MGC1", "COMEX_MINI:MGC1!", "Micro Gold Futures", "futures", "databento", "MGC.c.0"),
        Instrument("SIL1", "COMEX_MINI:SIL1!", "Micro Silver Futures", "futures", "databento", "SIL.c.0"),
        Instrument("MHG1", "COMEX_MINI:MHG1!", "Micro Copper Futures", "futures", "databento", "MHG.c.0"),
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
    # is_xaueur (is_gold too): pair1 XAGEUR "Silver(EUR)", pair2 XCUUSD "Copper", pair3 XAUUSD "XAUUSD"
    "XAU_EUR": (Partner("XAG_EUR", "Silver(EUR)"), Partner("XCU_USD", "Copper"), Partner("XAU_USD", "XAUUSD")),
    # is_nq (CFD): pair1 SPX500USD "SPX500", pair2 US30USD "US30"
    "NAS100_USD": (Partner("SPX500_USD", "SPX500"), Partner("US30_USD", "US30")),
    # is_es (CFD): pair1 NAS100USD "NAS100", pair2 US30USD "US30"
    "SPX500_USD": (Partner("NAS100_USD", "NAS100"), Partner("US30_USD", "US30")),
    # is_ym (CFD): pair1 SPX500USD "SPX500", pair2 NAS100USD "NAS100"
    "US30_USD": (Partner("SPX500_USD", "SPX500"), Partner("NAS100_USD", "NAS100")),
    # is_eu: pair1 GBPUSD, pair2 AUDUSD
    "EUR_USD": (Partner("GBP_USD", "GBPUSD"), Partner("AUD_USD", "AUDUSD")),
    # is_gu: pair1 EURUSD, pair2 AUDUSD
    "GBP_USD": (Partner("EUR_USD", "EURUSD"), Partner("AUD_USD", "AUDUSD")),
    # is_uj: pair1 USDCHF, pair2 DXY (no DXY data: USDCHF only)
    "USD_JPY": (Partner("USD_CHF", "USDCHF"),),
    # is_au: pair1 NZDUSD, pair2 EURUSD
    "AUD_USD": (Partner("NZD_USD", "NZDUSD"), Partner("EUR_USD", "EURUSD")),
    # is_eg: pair1 EURCHF, pair2 EURUSD
    "EUR_GBP": (Partner("EUR_CHF", "EURCHF"), Partner("EUR_USD", "EURUSD")),
    # is_mgc (is_gold too): pair1 SIL1! "MSI", pair2 MHG1! "MHG", pair3 XAUEUR "XAUEUR"
    "MGC1": (Partner("SIL1", "MSI"), Partner("MHG1", "MHG"), Partner("XAU_EUR", "XAUEUR")),
    # is_silmicro (is_silver): pair1 MGC1! "Gold", pair2 MHG1! "Copper", pair3 XAUEUR "XAUEUR"
    "SIL1": (Partner("MGC1", "Gold"), Partner("MHG1", "Copper"), Partner("XAU_EUR", "XAUEUR")),
    # is_mhg (is_copper): pair1 MGC1! "Gold", pair2 SIL1! "Silver", pair3 XAUEUR "XAUEUR"
    "MHG1": (Partner("MGC1", "Gold"), Partner("SIL1", "Silver"), Partner("XAU_EUR", "XAUEUR")),
    # is_btc: pair1 ETHUSD "ETH", pair2 TOTAL3 (no TOTAL3 data: ETH only)
    "BTC_USD": (Partner("ETH_USD", "ETH"),),
}

# What the symbol list offers as the main chart: every instrument Pine gives a partner set (the
# others, e.g. ETH or NZDUSD, are partners only: on their own the indicator has nothing to compare).
MAIN_INSTRUMENTS: tuple[str, ...] = tuple(PARTNERS)

# Everything the charts need: the mains, their partners, and the partners' own partners (each chart
# gets the indicator with its own partner set).
_CHARTED: tuple[str, ...] = tuple(
    dict.fromkeys(m for main in MAIN_INSTRUMENTS for m in (main, *(p.instrument for p in PARTNERS[main])))
)
_ALL_CHARTED: tuple[str, ...] = tuple(
    dict.fromkeys(m for c in _CHARTED for m in (c, *(p.instrument for p in PARTNERS.get(c, ()))))
)
# Synced by default and kept fresh every minute (free sources). Databento futures are left out:
# they are downloaded with `python -m market.futures`, which shows the cost first.
SYNC_INSTRUMENTS: tuple[str, ...] = tuple(i for i in _ALL_CHARTED if INSTRUMENTS[i].source != "databento")
FUTURES_INSTRUMENTS: tuple[str, ...] = tuple(i for i in _ALL_CHARTED if INSTRUMENTS[i].source == "databento")


def get_instrument(instrument_id: str) -> Instrument:
    try:
        return INSTRUMENTS[instrument_id]
    except KeyError:
        raise ValueError(f"unknown instrument {instrument_id!r}") from None


def calendar_of(instrument_id: str) -> Calendar:
    """Unknown ids (test fixtures) get the forex calendar."""
    found = INSTRUMENTS.get(instrument_id)
    return found.calendar if found else FX


def source_of(instrument_id: str) -> Source:
    found = INSTRUMENTS.get(instrument_id)
    return found.source if found else "oanda"
