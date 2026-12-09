"""Chart drawings: GET /api/drawings, PUT /api/drawings/{id}, DELETE /api/drawings/{id}, DELETE /api/drawings."""
from collections.abc import Iterator
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, status
from pydantic import BaseModel, Field, StringConstraints

from market.config import db_path
from market.drawings import DrawingStore

from .access import owner_of
from .deps import check_instrument

router = APIRouter(prefix="/api/drawings")

DrawingType = Literal[
    "trendline", "ray", "infoline", "extended", "trendangle", "hline", "hray", "vline", "crossline", "channel",
    "fib", "fibext", "long", "short", "gann",
    "pricerange", "daterange", "datepricerange",
    "rect", "circle", "triangle", "arrow",
    "abc", "xabcd", "abcd", "trianglepattern", "headshoulders", "elliott",
    "brush", "highlighter", "emoji",
    "text", "callout", "pricelabel", "arrowup", "arrowdown",
    "flattop", "disjoint", "pitchfork", "schiff", "modschiff", "insidepitchfork",
    "fibchannel", "fibtimezone", "fibfan", "fibtime", "fibcircles", "fibspiral", "fibarcs", "fibwedge", "pitchfan",
    "gannsquarefixed", "gannsquare", "gannfan",
    "cypher", "threedrives", "elliotttriangle", "elliottdouble", "elliotttriple",
    "cycliclines", "timecycles", "sineline",
    "forecast", "sector",
    "arrowmarker", "rotatedrect", "ellipse", "arc", "curve", "doublecurve",
    "note", "pricenote", "pin", "comment", "signpost", "flagmark",
]
ID_PATTERN = r"^[A-Za-z0-9_-]{6,64}$"
OptionValue = bool | float | Annotated[str, StringConstraints(max_length=40)]


class PointIO(BaseModel):
    time: float = Field(ge=0)       # real UTC epoch seconds
    price: float


class StyleIO(BaseModel):
    color: str = Field(max_length=40)
    width: int = Field(default=2, ge=1, le=6)
    line: Literal["solid", "dashed", "dotted"] = "solid"
    fill: str | None = Field(default=None, max_length=40)


class LevelStyleIO(BaseModel):
    value: float
    color: str = Field(max_length=40)
    visible: bool = True


class DrawingIO(BaseModel):
    id: str = Field(pattern=ID_PATTERN)
    instrument: str
    type: DrawingType
    points: list[PointIO] = Field(min_length=1, max_length=300)   # brush / highlighter: a thinned freehand path
    style: StyleIO
    text: str | None = Field(default=None, max_length=500)
    levels: list[float] | None = Field(default=None, max_length=24)   # Fibonacci / Gann levels of this drawing
    levelStyles: list[LevelStyleIO] | None = Field(default=None, max_length=24)   # the levels' colours / switches
    # the Settings window: Gann / Fib switches, text style, position inputs, visibility per timeframe
    options: dict[str, OptionValue] | None = Field(default=None, max_length=40)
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
OwnerDep = Annotated[str, Depends(owner_of)]   # each user sees only their own drawings
DrawingId = Annotated[str, Path(pattern=ID_PATTERN)]


@router.get("", response_model=DrawingsOut)
def list_drawings(store: DrawingsDep, owner: OwnerDep, instrument: str) -> DrawingsOut:
    check_instrument(instrument)
    drawings = []
    for raw in store.list(instrument, owner):
        try:
            drawings.append(DrawingIO.model_validate(raw))
        except ValueError:
            continue   # a row from an older format: skip it rather than fail the whole chart
    return DrawingsOut(instrument=instrument, drawings=drawings)


@router.put("/{drawing_id}", response_model=DrawingIO)
def put_drawing(store: DrawingsDep, owner: OwnerDep, drawing_id: DrawingId, body: DrawingIO) -> DrawingIO:
    check_instrument(body.instrument)
    if body.id != drawing_id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "id in the path and in the body differ")
    if not store.put(drawing_id, body.instrument, body.model_dump(), owner):
        raise HTTPException(status.HTTP_409_CONFLICT, "drawing id taken")
    return body


@router.delete("/{drawing_id}")
def remove_drawing(store: DrawingsDep, owner: OwnerDep, drawing_id: DrawingId) -> dict[str, bool]:
    return {"removed": store.remove(drawing_id, owner)}


@router.delete("")
def remove_all_drawings(store: DrawingsDep, owner: OwnerDep, instrument: str) -> dict[str, int]:
    check_instrument(instrument)
    return {"removed": store.remove_all(instrument, owner)}
