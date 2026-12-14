from fastapi import APIRouter

from ..db import DbConnection
from ..models.summary import SummaryOut
from ..services import summary as service

router = APIRouter(prefix="/summary", tags=["summary"])


@router.get("", response_model=SummaryOut)
def get_summary(conn: DbConnection):
    return service.get_summary(conn)
