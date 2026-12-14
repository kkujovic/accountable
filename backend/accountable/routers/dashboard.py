from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from ..db import get_conn
from ..models.dashboard import DashboardOut
from ..services import dashboard as service

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("", response_model=DashboardOut)
def get_dashboard(conn: Connection = Depends(get_conn, scope="function")):
    return service.get_dashboard(conn)
