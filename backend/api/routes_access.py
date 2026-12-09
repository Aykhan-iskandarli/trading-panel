"""What the current user may open, and (admins) what members may open.

GET /api/access   {role, features (mine), member_features, all}
PUT /api/access   {member_features: [...]}   admins only (the group's owner / admins)
"""
from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel

from .access import SWITCHABLE, features_for, member_features, require_admin, role_of_session, session_of, set_member_features

router = APIRouter(prefix="/api/access")


class AccessIn(BaseModel):
    member_features: list[str]


def _out(request: Request) -> dict:
    role = role_of_session(session_of(request))
    return {"role": role, "features": features_for(role), "member_features": member_features(), "all": list(SWITCHABLE)}


@router.get("")
def get_access(request: Request) -> dict:
    return _out(request)


@router.put("", dependencies=[Depends(require_admin)])
def put_access(body: AccessIn, request: Request) -> dict:
    set_member_features(body.member_features)
    return _out(request)
