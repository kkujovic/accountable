from pydantic import BaseModel


class StageOut(BaseModel):
    key: str
    label: str
    order: int
    probability: int
    is_open: bool


class Choice(BaseModel):
    key: str
    label: str


class MetaOut(BaseModel):
    stages: list[StageOut]
    contact_statuses: list[Choice]
    activity_types: list[Choice]
