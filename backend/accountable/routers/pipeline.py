from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from ..db import get_conn
from ..models.pipeline import PipelineOut
from ..services import pipeline as service

router = APIRouter(prefix="/pipeline", tags=["pipeline"])


@router.get("", response_model=PipelineOut)
def get_pipeline(conn: Connection = Depends(get_conn, scope="function")):
    return service.get_board(conn)
