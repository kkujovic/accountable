from typing import Annotated

from fastapi import APIRouter, Query

from ..db import DbConnection
from ..models.search import SearchParams, SearchResults
from ..services import search as service

router = APIRouter(prefix="/search", tags=["search"])


@router.get("", response_model=SearchResults)
def search(params: Annotated[SearchParams, Query()], conn: DbConnection):
    return service.search(conn, params.q)
