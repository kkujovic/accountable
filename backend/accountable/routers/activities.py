from fastapi import APIRouter, Response

from ..db import DbConnection
from ..models.activities import ActivityIn, ActivityOut, ActivityPatch
from ..services import activities as service

router = APIRouter(prefix="/activities", tags=["activities"])


@router.post("", response_model=ActivityOut, status_code=201)
def create_activity(body: ActivityIn, conn: DbConnection):
    return service.create_activity(conn, body)


@router.get("/{activity_id}", response_model=ActivityOut)
def get_activity(activity_id: int, conn: DbConnection):
    return service.get_activity(conn, activity_id)


@router.patch("/{activity_id}", response_model=ActivityOut)
def update_activity(activity_id: int, body: ActivityPatch, conn: DbConnection):
    return service.update_activity(conn, activity_id, body)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: DbConnection):
    service.delete_activity(conn, activity_id)
    return Response(status_code=204)
