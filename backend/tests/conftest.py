"""Tests run on their own settings: the developer's backend/.env (login on, admin emails, mail, keys)
is not read, so the results are the same on every machine and with any local setup."""
import os

os.environ["MARKET_SKIP_ENV_FILE"] = "1"
