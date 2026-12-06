
import datetime

from app.schemas.suspicious_event import SuspiciousEventResponse
from pydantic import BaseModel, ConfigDict, Field


class DashboardSummaryResponse(BaseModel):
    total_models: int
    total_users: int
    total_events: int
    anomalous_events: int
    suspicious_events: int
    unreviewed_incidents: int = 0
    critical_events: int
    models_at_risk: int
    exfiltration_suspected_events: int
    production_usage_events: int
    dataset_window_start: datetime.datetime | None = None
    dataset_window_end: datetime.datetime | None = None
    top_suspicious_events: list[SuspiciousEventResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)
