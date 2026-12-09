"""The ZEN indicator as published in Jarvis (admin panel): the active Pine version, kept in sync.

Jarvis is the only place the indicator is changed (admin only). This backend polls its
integration API (`meta` with ETag every minute, `current` when the sha256 changes) and keeps
the latest copy under data/pine/. From it:

- the input defaults of the ported modules (timeframes, counts, colours, switches) are read, so a
  new default set in Pine reaches every user without a release;
- `outdated` tells when the Pine code differs from the one the Python port was made from
  (zen-indicator.pine in the repo): the computing logic itself cannot follow automatically,
  it has to be ported.

JARVIS_API_URL / JARVIS_INDICATOR_KEY come from the environment (backend/.env); the key never
leaves the server.
"""
from __future__ import annotations

import hashlib
import json
import logging
import os
import re
import threading
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path

import requests

from market.config import BACKEND_DIR, DATA_DIR

log = logging.getLogger(__name__)

PINE_DIR = DATA_DIR / "pine"
PORTED_PINE = BACKEND_DIR.parent / "zen-indicator.pine"   # the version the Python port follows
POLL_SECONDS = int(os.environ.get("JARVIS_POLL_SECONDS", "60"))
TIMEOUT = 20

# ---------------------------------------------------------------------------------------------
# Pine input defaults -> the panel's settings (frontend IIndicatorParams keys)

# Pine v5 named colours.
PINE_COLORS = {
    "aqua": "#00BCD4", "black": "#363A45", "blue": "#2196F3", "fuchsia": "#E040FB", "gray": "#787B86",
    "green": "#4CAF50", "lime": "#00E676", "maroon": "#880E4F", "navy": "#311B92", "olive": "#808000",
    "orange": "#FF9800", "purple": "#9C27B0", "red": "#F23645", "silver": "#B2B5BE", "teal": "#089981",
    "white": "#FFFFFF", "yellow": "#FFEB3B",
}
# Dropdown values -> our timeframe ids (90m, 3H, 6H, 8H, 12H, 1M: no data here, left out).
PINE_TF = {
    "1m": "M1", "3m": "M3", "5m": "M5", "15m": "M15", "30m": "M30", "1H": "H1", "2H": "H2",
    "4H": "H4", "1D": "D", "1W": "W", "Cari qrafik": "chart",
}
SSMT_MODE = {"90 Dəqiqə": "90m", "Günlük (6 saat)": "daily"}
SSMT_SESSION = {
    "Hamısı": "all", "Asiya (18-00 NY)": "asia", "London (00-06 NY)": "london",
    "NY AM (06-12 NY)": "ny_am", "NY PM (12-18 NY)": "ny_pm",
}

# Pine variable -> (panel key, kind). Left out on purpose: the module switches (showSmtFill, ...:
# the panel decides what is on), showCurSD (on here by the user's choice) and the HTF candle
# colours (Pine's #1a1a1a bear candle is invisible on a dark chart; empty = the chart's colours).
INPUT_MAP: dict[str, tuple[str, str]] = {
    "htfChoice": ("sdTf", "tf"),
    "numCandles": ("sdNumCandles", "int"),
    "startOffset": ("sdStartOffset", "int"),
    "spacing": ("sdSpacing", "int"),
    "candleWidth": ("sdCandleWidth", "int"),
    "bullSD": ("sdBullDot", "color"),
    "bearSD": ("sdBearDot", "color"),
    "show4hTPLine": ("sdTpLine", "bool"),
    "tpLineBars": ("sdTpBars", "int"),
    "tpLineColor": ("sdTpColor", "color"),
    "heavyDrawLookbackBars": ("heavyLookbackBars", "int"),
    "showHtf1hExtra": ("sdExtra1On", "bool"),
    "htfExtra1Choice": ("sdExtra1Tf", "tf"),
    "showHtf15mExtra": ("sdExtra2On", "bool"),
    "htfExtra2Choice": ("sdExtra2Tf", "tf"),
    "smtFillTF": ("smtfTf", "tf"),
    "maxGaps": ("smtfMaxGaps", "int"),
    "boxExtBars": ("smtfBoxExtBars", "int"),
    "bullGapColor": ("smtfBullColor", "color"),
    "bearGapColor": ("smtfBearColor", "color"),
    "smtLabelColor": ("smtfLabelColor", "color"),
    "showCELine": ("smtfCeLine", "bool"),
    "smtNoFvgAsDiv": ("smtfNoFvgAsDiv", "bool"),
    "smtHideSub15": ("smtfHideSub15", "bool"),
    "smtTF2On": ("smtfTf2On", "bool"),
    "smtFillTF2": ("smtfTf2", "tf"),
    "smtShowTFTag": ("smtfShowTfTag", "bool"),
    "smtLookbackDays": ("smtfLookbackDays", "int"),
    "ssmtCycleMode": ("ssmtMode", "ssmt_mode"),
    "ssmtSession": ("ssmtSession", "ssmt_session"),
    "ssmtSymmetric": ("ssmtSymmetric", "bool"),
    "ssmtMaxMarks": ("ssmtMaxMarks", "int"),
    "showQBoxes": ("ssmtQBoxes", "bool"),
    "ssmtBullColor": ("ssmtBullColor", "color"),
    "ssmtBearColor": ("ssmtBearColor", "color"),
    "zsLen": ("smtLen", "int"),
    "zsBearCss": ("smtBearColor", "color"),
    "zsBullCss": ("smtBullColor", "color"),
    "zsSymmetric": ("smtSymmetric", "bool"),
    "zsMinDist": ("smtMinDist", "int"),
    "zsMaxDistL": ("smtMaxDistL", "int"),
    "zsMaxDistH": ("smtMaxDistH", "int"),
    "zsTolPct": ("smtTolPct", "float"),
}

_INPUT_RE = re.compile(r"^\s*(\w+)\s*=\s*input(?:\.(\w+))?\s*\((.*)$")


def _first_arg(rest: str) -> str:
    """The first argument of a call whose arguments start at `rest` (nesting and strings aware)."""
    depth = 0
    quote = ""
    for i, ch in enumerate(rest):
        if quote:
            if ch == quote:
                quote = ""
        elif ch in "\"'":
            quote = ch
        elif ch in "([":
            depth += 1
        elif ch in ")]":
            if depth == 0:
                return rest[:i].strip()
            depth -= 1
        elif ch == "," and depth == 0:
            return rest[:i].strip()
    return rest.strip()


def _color(expr: str) -> str | None:
    expr = expr.strip()
    m = re.fullmatch(r"color\.new\(\s*(.+?)\s*,.*\)", expr)
    if m:
        expr = m.group(1)
    if re.fullmatch(r"#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?", expr):
        return expr[:7].upper()
    m = re.fullmatch(r"color\.(\w+)", expr)
    return PINE_COLORS.get(m.group(1)) if m else None


def _value(expr: str, kind: str):
    text = expr.strip()
    string = text[1:-1] if len(text) >= 2 and text[0] == text[-1] and text[0] in "\"'" else None
    if kind == "int":
        return int(text) if re.fullmatch(r"-?\d+", text) else None
    if kind == "float":
        return float(text) if re.fullmatch(r"-?\d+(\.\d+)?", text) else None
    if kind == "bool":
        return {"true": True, "false": False}.get(text)
    if kind == "color":
        return _color(text)
    if string is None:
        return None
    if kind == "tf":
        return PINE_TF.get(string)
    if kind == "ssmt_mode":
        return SSMT_MODE.get(string)
    if kind == "ssmt_session":
        return SSMT_SESSION.get(string)
    return None


def parse_defaults(content: str) -> dict[str, object]:
    """Panel settings from the Pine inputs of the ported modules; inputs it cannot read are left out."""
    out: dict[str, object] = {}
    for line in content.splitlines():
        m = _INPUT_RE.match(line)
        if not m or m.group(1) not in INPUT_MAP:
            continue
        key, kind = INPUT_MAP[m.group(1)]
        value = _value(_first_arg(m.group(3)), kind)
        if value is not None:
            out[key] = value
    return out


def normalize(content: str) -> str:
    """As Jarvis stores it: no BOM, LF line ends (its sha256 is over these UTF-8 bytes)."""
    return content.lstrip("﻿").replace("\r\n", "\n").replace("\r", "\n")


def sha256_of(content: str) -> str:
    return hashlib.sha256(normalize(content).encode("utf-8")).hexdigest()


def ported_sha256() -> str | None:
    try:
        return sha256_of(PORTED_PINE.read_text(encoding="utf-8"))
    except OSError:
        return None


# ---------------------------------------------------------------------------------------------
# Sync


@dataclass
class PineState:
    configured: bool = False
    version: int | None = None
    sha256: str | None = None
    name: str | None = None
    note: str | None = None
    created_at: str | None = None
    synced_at: int | None = None          # last successful check (epoch seconds)
    error: str | None = None              # last failure, None when the last check worked
    defaults: dict[str, object] = field(default_factory=dict)

    def public(self) -> dict:
        ported = ported_sha256()
        data = asdict(self)
        data["ported_sha256"] = ported
        data["outdated"] = bool(self.sha256 and ported and self.sha256 != ported)
        return data


class PineSync:
    """Polls Jarvis in a background thread; `state` is what the API serves."""

    def __init__(self, base_url: str | None = None, key: str | None = None, directory: Path = PINE_DIR,
                 session: requests.Session | None = None) -> None:
        self.base_url = (base_url if base_url is not None else os.environ.get("JARVIS_API_URL", "")).rstrip("/")
        self.key = key if key is not None else os.environ.get("JARVIS_INDICATOR_KEY", "")
        self.dir = directory
        self.session = session or requests.Session()
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self.state = self._load()
        self.state.configured = bool(self.base_url and self.key)

    # -- persistence -----------------------------------------------------------------------
    def _load(self) -> PineState:
        try:
            meta = json.loads((self.dir / "current.json").read_text(encoding="utf-8"))
            content = (self.dir / "current.pine").read_text(encoding="utf-8")
        except (OSError, ValueError):
            return PineState()
        return PineState(version=meta.get("version"), sha256=meta.get("sha256"), name=meta.get("name"),
                         note=meta.get("note"), created_at=meta.get("created_at"),
                         synced_at=meta.get("synced_at"), defaults=parse_defaults(content))

    def _save(self, meta: dict, content: str) -> None:
        self.dir.mkdir(parents=True, exist_ok=True)
        (self.dir / "current.pine").write_text(content, encoding="utf-8", newline="\n")
        (self.dir / "current.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")

    def content(self) -> str | None:
        try:
            return (self.dir / "current.pine").read_text(encoding="utf-8")
        except OSError:
            return None

    # -- one check -------------------------------------------------------------------------
    def _get(self, path: str, etag: str | None) -> requests.Response:
        headers = {"X-Integration-Key": self.key}
        if etag:
            headers["If-None-Match"] = f'"{etag}"'
        return self.session.get(f"{self.base_url}{path}", headers=headers, timeout=TIMEOUT)

    def check(self) -> bool:
        """One poll. True when a new version was taken over."""
        if not (self.base_url and self.key):
            return False
        try:
            meta = self._get("/api/integration/indicator/current/meta", self.state.sha256)
            if meta.status_code == 304:
                self._ok()
                return False
            if meta.status_code == 404:
                self._fail("Jarvis-də aktiv indikator versiyası yoxdur")
                return False
            if meta.status_code != 200:
                self._fail(f"Jarvis meta: HTTP {meta.status_code}")
                return False
            if meta.json().get("sha256") == self.state.sha256:
                self._ok()
                return False
            full = self._get("/api/integration/indicator/current", None)
            if full.status_code != 200:
                self._fail(f"Jarvis current: HTTP {full.status_code}")
                return False
            data = full.json()
            content = normalize(str(data.get("content") or ""))
            if not content or sha256_of(content) != data.get("sha256"):
                self._fail("Jarvis current: content does not match its sha256")
                return False
        except (requests.RequestException, ValueError) as exc:
            self._fail(f"Jarvis: {exc.__class__.__name__}")
            return False
        now = int(time.time())
        record = {k: data.get(k) for k in ("version", "sha256", "name", "note", "created_at")}
        self._save({**record, "synced_at": now}, content)
        with self._lock:
            self.state = PineState(configured=True, synced_at=now, defaults=parse_defaults(content), **record)
        state = self.state.public()
        log.info("ZEN indicator v%s taken over from Jarvis (sha256 %s)%s", record["version"],
                 str(record["sha256"])[:12], " — the Python port is OUTDATED" if state["outdated"] else "")
        return True

    def _ok(self) -> None:
        with self._lock:
            self.state.synced_at = int(time.time())
            self.state.error = None

    def _fail(self, message: str) -> None:
        log.warning("ZEN indicator sync: %s", message)
        with self._lock:
            self.state.error = message

    # -- background ------------------------------------------------------------------------
    def start(self) -> None:
        if not self.state.configured or self._thread:
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, name="pine-sync", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        self._thread = None

    def _run(self) -> None:
        while not self._stop.is_set():
            self.check()
            self._stop.wait(POLL_SECONDS)


pine_sync = PineSync()
