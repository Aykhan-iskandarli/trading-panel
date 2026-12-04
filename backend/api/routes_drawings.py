"""Chart drawings: GET /api/drawings, PUT /api/drawings/{id}, DELETE /api/drawings/{id}, DELETE /api/drawings."""
from collections.abc import Iterator
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, status
from pydantic import BaseModel, Field

from market.config import db_path
from market.drawings import DrawingStore

from .deps import check_instrument

router = APIRouter(prefix="/api/drawings")

DrawingType = Literal[
    "trendline", "ray", "extended", "hline", "hray", "vline",
    "fib", "long", "short", "gann", "rect", "abc", "text",
]
ID_PATTERN = r"^[A-Za-z0-9_-]{6,64}$"


class PointIO(BaseModel):
    time: float = Field(ge=0)       # real UTC epoch seconds
    price: float


class StyleIO(BaseModel):
    color: str = Field(max_length=40)
    width: int = Field(default=2, ge=1, le=6)
    line: Literal["solid", "dashed", "dotted"] = "solid"
    fill: str | None = Field(default=None, max_length=40)


class DrawingIO(BaseModel):
    id: str = Field(pattern=ID_PATTERN)
    instrument: str
    type: DrawingType
    points: list[PointIO] = Field(min_length=1, max_length=8)
    style: StyleIO
    text: str | None = Field(default=None, max_length=500)
    levels: list[float] | None = Field(default=None, max_length=24)   # Fibonacci / Gann levels of this drawing
    options: dict[str, bool] | None = Field(default=None, max_length=16)   # e.g. Gann: timeLevels, background, angles
    locked: bool = False
    hidden: bool = False
    created: float = 0


class DrawingsOut(BaseModel):
    instrument: str
    drawings: list[DrawingIO]


def get_drawings_store() -> Iterator[DrawingStore]:
    store = DrawingStore(db_path())
    try:
        yield store
    finally:
        store.close()


DrawingsDep = Annotated[DrawingStore, Depends(get_drawings_store)]
DrawingId = Annotated[str, Path(pattern=ID_PATTERN)]


@router.get("", response_model=DrawingsOut)
def list_drawings(store: DrawingsDep, instrument: str) -> DrawingsOut:
    check_instrument(instrument)
    drawings = []
    for raw in store.list(instrument):
        try:
            drawings.append(DrawingIO.model_validate(raw))
        except ValueError:
            continue   # a row from an older format: skip it rather than fail the whole chart
    return DrawingsOut(instrument=instrument, drawings=drawings)


@router.put("/{drawing_id}", response_model=DrawingIO)
def put_drawing(store: DrawingsDep, drawing_id: DrawingId, body: DrawingIO) -> DrawingIO:
    check_instrument(body.instrument)
    if body.id != drawing_id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "id in the path and in the body differ")
    store.put(drawing_id, body.instrument, body.model_dump())
    return body


@router.delete("/{drawing_id}")
def remove_drawing(store: DrawingsDep, drawing_id: DrawingId) -> dict[str, bool]:
    return {"removed": store.remove(drawing_id)}


@router.delete("")
def remove_all_drawings(store: DrawingsDep, instrument: str) -> dict[str, int]:
    check_instrument(instrument)
    return {"removed": store.remove_all(instrument)}
