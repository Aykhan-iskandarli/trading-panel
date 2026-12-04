from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, HTTPException, status

from market.config import db_path
from market.instruments import INSTRUMENTS
from market.store import Store
from market.timeframes import TF_SECONDS


def get_store() -> Iterator[Store]:
    # One SQLite connection per request: sync endpoints run in a thread pool.
    store = Store(db_path())
    try:
        yield store
    finally:
        store.close()


StoreDep = Annotated[Store, Depends(get_store)]


def bad_request(detail: str) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, detail)


def check_instrument(instrument: str) -> str:
    if instrument not in INSTRUMENTS:
        raise bad_request(f"unknown instrument {instrument!r}; known: {', '.join(INSTRUMENTS)}")
    return instrument


def check_tf(tf: str) -> str:
    if tf not in TF_SECONDS:
        raise bad_request(f"unknown timeframe {tf!r}; known: {', '.join(TF_SECONDS)}")
    return tf


def check_range(start: int | None, end: int | None) -> None:
    if start is not None and end is not None and start >= end:
        raise bad_request("'from' must be before 'to'")
