from pydantic import BaseModel


class SummaryOut(BaseModel):
    organizations: int
    contacts: int
    deals: int
    open_deals: int
    follow_ups_overdue: int
    follow_ups_due_today: int
    late_deals: int
