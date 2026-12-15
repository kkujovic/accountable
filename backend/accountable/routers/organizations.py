from fastapi import APIRouter, Response

from ..auth import CurrentPerson
from ..db import DbConnection
from ..models.organizations import (
    OrganizationDeleteImpact,
    OrganizationDetail,
    OrganizationIn,
    OrganizationListItem,
    OrganizationOut,
    OrganizationPatch,
)
from ..services import organizations as service

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("", response_model=list[OrganizationListItem])
def list_organizations(conn: DbConnection):
    return service.list_organizations(conn)


@router.post("", response_model=OrganizationOut, status_code=201)
def create_organization(body: OrganizationIn, conn: DbConnection, actor: CurrentPerson):
    return service.create_organization(conn, body, actor)


@router.get("/{org_id}", response_model=OrganizationDetail)
def get_organization(org_id: int, conn: DbConnection):
    return service.get_detail(conn, org_id)


@router.patch("/{org_id}", response_model=OrganizationOut)
def update_organization(
    org_id: int, body: OrganizationPatch, conn: DbConnection, actor: CurrentPerson
):
    return service.update_organization(conn, org_id, body, actor)


@router.get("/{org_id}/delete-impact", response_model=OrganizationDeleteImpact)
def delete_impact(org_id: int, conn: DbConnection):
    return service.delete_impact(conn, org_id)


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, conn: DbConnection):
    service.delete_organization(conn, org_id)
    return Response(status_code=204)
