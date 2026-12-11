from fastapi import APIRouter

from ..models.meta import Choice, MetaOut, StageOut
from ..stages import ACTIVITY_TYPES, CONTACT_STATUSES, STAGES

router = APIRouter(tags=["meta"])


@router.get("/meta", response_model=MetaOut)
def get_meta() -> MetaOut:
    return MetaOut(
        stages=[StageOut(**s.__dict__) for s in STAGES],
        contact_statuses=[Choice(key=k, label=v) for k, v in CONTACT_STATUSES],
        activity_types=[Choice(key=k, label=v) for k, v in ACTIVITY_TYPES],
    )
