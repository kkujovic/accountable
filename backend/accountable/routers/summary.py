from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from ..db import get_conn
from ..models.summary import SummaryOut
from ..services import summary as service

router = APIRouter(prefix="/summary", tags=["summary"])


@router.get("", response_model=SummaryOut)
def get_summary(conn: Connection = Depends(get_conn, scope="function")):
    return service.get_summary(conn)
