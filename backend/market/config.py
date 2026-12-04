"""Settings from environment variables, or from backend/.env (git-ignored) when they are not set."""
import os
from dataclasses import dataclass
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BACKEND_DIR / "data"
DB_PATH = DATA_DIR / "market.db"
REPORTS_DIR = DATA_DIR / "reports"


def _load_env_file(path: Path) -> None:
    """Minimal KEY=VALUE reader; a variable already set in the environment wins."""
    if not path.is_file():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


# backend/.env first; MARKET_ENV_FILE can point at an existing .env elsewhere, so a token is
# never copied between projects.
_load_env_file(BACKEND_DIR / ".env")
if os.environ.get("MARKET_ENV_FILE"):
    _load_env_file(Path(os.environ["MARKET_ENV_FILE"]))


def db_path() -> Path:
    """MARKET_DB_PATH overrides the default (tests use a temporary database)."""
    override = os.environ.get("MARKET_DB_PATH")
    return Path(override) if override else DB_PATH


def cors_origins() -> list[str]:
    raw = os.environ.get("CORS_ORIGINS", "http://localhost:3100,http://127.0.0.1:3100,http://localhost:5173")
    return [o.strip() for o in raw.split(",") if o.strip()]


@dataclass(frozen=True)
class OandaSettings:
    token: str
    environment: str  # "practice" | "live"

    @property
    def base_url(self) -> str:
        if self.environment == "live":
            return "https://api-fxtrade.oanda.com"
        return "https://api-fxpractice.oanda.com"


def oanda_settings() -> OandaSettings:
    token = os.environ.get("OANDA_API_TOKEN", "").strip()
    if not token:
        raise RuntimeError("OANDA_API_TOKEN is not set (environment or backend/.env)")
    environment = os.environ.get("OANDA_ENVIRONMENT", "practice").strip().lower()
    if environment not in ("practice", "live"):
        raise RuntimeError(f"OANDA_ENVIRONMENT must be 'practice' or 'live', got {environment!r}")
    return OandaSettings(token=token, environment=environment)
