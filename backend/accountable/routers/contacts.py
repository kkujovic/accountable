from typing import Literal

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Connection

from ..db import get_conn
from ..models.contacts import (
    ContactDeleteImpact, ContactDetail, ContactIn, ContactListItem, ContactPatch, StatusCounts,
)
from ..models.timeline import TimelineEntry
from ..services import contacts as service
from ..services import timeline as timeline_service

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("", response_model=list[ContactListItem])
def list_contacts(status: Literal["lead", "qualified", "customer"] | None = None, conn: Connection = Depends(get_conn, scope="function")):
    return service.list_contacts(conn, status=status)


@router.get("/status-counts", response_model=StatusCounts)
def status_counts(conn: Connection = Depends(get_conn, scope="function")):
    return service.status_counts(conn)


@router.post("", response_model=ContactListItem, status_code=201)
def create_contact(body: ContactIn, conn: Connection = Depends(get_conn, scope="function")):
    return service.create_contact(conn, body)


@router.get("/{contact_id}", response_model=ContactDetail)
def get_contact(contact_id: int, conn: Connection = Depends(get_conn, scope="function")):
    return service.get_detail(conn, contact_id)


@router.patch("/{contact_id}", response_model=ContactListItem)
def update_contact(contact_id: int, body: ContactPatch, conn: Connection = Depends(get_conn, scope="function")):
    return service.update_contact(conn, contact_id, body)


@router.get("/{contact_id}/timeline", response_model=list[TimelineEntry])
def timeline(contact_id: int, conn: Connection = Depends(get_conn, scope="function")):
    return timeline_service.contact_timeline(conn, contact_id)


@router.get("/{contact_id}/delete-impact", response_model=ContactDeleteImpact)
def delete_impact(contact_id: int, conn: Connection = Depends(get_conn, scope="function")):
    return service.delete_impact(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Connection = Depends(get_conn, scope="function")):
    service.delete_contact(conn, contact_id)
    return Response(status_code=204)
