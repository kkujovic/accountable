from fastapi import APIRouter

from ..db import DbConnection
from ..models.dashboard import DashboardOut
from ..services import dashboard as service

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("", response_model=DashboardOut)
def get_dashboard(conn: DbConnection):
    return service.get_dashboard(conn)
