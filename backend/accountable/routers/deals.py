from fastapi import APIRouter, Response

from ..auth import CurrentPerson
from ..db import DbConnection
from ..models.deals import DealDeleteImpact, DealDetail, DealIn, DealListItem, DealMove, DealPatch
from ..models.timeline import TimelineEntry
from ..services import deals as service
from ..services import pipeline as pipeline_service
from ..services import timeline as timeline_service

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("", response_model=list[DealListItem])
def list_deals(conn: DbConnection):
    return service.list_deals(conn)


@router.post("", response_model=DealListItem, status_code=201)
def create_deal(body: DealIn, conn: DbConnection, actor: CurrentPerson):
    return service.create_deal(conn, body, actor)


@router.get("/{deal_id}", response_model=DealDetail)
def get_deal(deal_id: int, conn: DbConnection):
    return service.get_detail(conn, deal_id)


@router.patch("/{deal_id}", response_model=DealListItem)
def update_deal(deal_id: int, body: DealPatch, conn: DbConnection, actor: CurrentPerson):
    return service.update_deal(conn, deal_id, body, actor)


@router.post("/{deal_id}/move", response_model=DealListItem)
def move_deal(deal_id: int, body: DealMove, conn: DbConnection, actor: CurrentPerson):
    return pipeline_service.move_deal(conn, deal_id, body.stage, body.index, actor)


@router.get("/{deal_id}/timeline", response_model=list[TimelineEntry])
def timeline(deal_id: int, conn: DbConnection):
    return timeline_service.deal_timeline(conn, deal_id)


@router.get("/{deal_id}/delete-impact", response_model=DealDeleteImpact)
def delete_impact(deal_id: int, conn: DbConnection):
    return service.delete_impact(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: DbConnection):
    service.delete_deal(conn, deal_id)
    return Response(status_code=204)
