from fastapi import APIRouter

from ..db import DbConnection
from ..models.pipeline import PipelineOut
from ..services import pipeline as service

router = APIRouter(prefix="/pipeline", tags=["pipeline"])


@router.get("", response_model=PipelineOut)
def get_pipeline(conn: DbConnection):
    return service.get_board(conn)
