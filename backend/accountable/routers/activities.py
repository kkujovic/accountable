from fastapi import APIRouter, Depends, Response
from sqlalchemy import Connection

from ..db import get_conn
from ..models.activities import ActivityIn, ActivityOut, ActivityPatch
from ..services import activities as service

router = APIRouter(prefix="/activities", tags=["activities"])


@router.post("", response_model=ActivityOut, status_code=201)
def create_activity(body: ActivityIn, conn: Connection = Depends(get_conn, scope="function")):
    return service.create_activity(conn, body)


@router.get("/{activity_id}", response_model=ActivityOut)
def get_activity(activity_id: int, conn: Connection = Depends(get_conn, scope="function")):
    return service.get_activity(conn, activity_id)


@router.patch("/{activity_id}", response_model=ActivityOut)
def update_activity(activity_id: int, body: ActivityPatch, conn: Connection = Depends(get_conn, scope="function")):
    return service.update_activity(conn, activity_id, body)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Connection = Depends(get_conn, scope="function")):
    service.delete_activity(conn, activity_id)
    return Response(status_code=204)
