import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class SuspiciousEventResponse(BaseModel):
    event_id: str
    user_id: str | None = None
    model_id: str | None = None
    source: str | None = None
    event_name: str | None = None
    timestamp: datetime.datetime
    risk_score: float
    severity: str
    anomaly_score: float
    weight_exfiltration_suspected: bool
    exfiltration_confidence: float
    production_usage_detected: bool
    reviewed: bool = False
    assigned_to: str | None = None
    reason: str
    evidence: list[str] = Field(default_factory=list)
    related_events: list[str] = Field(default_factory=list)
    investigation_timeline: list[dict[str, Any]] = Field(default_factory=list)
    detected_at: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


class SuspiciousEventReviewUpdate(BaseModel):
    reviewed: bool


class SuspiciousEventTriageUpdate(BaseModel):
    reviewed: bool | None = None
    assigned_to: str | None = Field(default=None, max_length=128)

    @field_validator("assigned_to")
    @classmethod
    def normalize_assigned_to(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("assigned_to must be a non-empty identifier or null to unassign")
        return cleaned

    @model_validator(mode="after")
    def ensure_at_least_one_field(self):
        if not ({"reviewed", "assigned_to"} & self.model_fields_set):
            raise ValueError("At least one of 'reviewed' or 'assigned_to' must be provided")
        return self


class PipelineExecutionReport(BaseModel):
    status: str = "COMPLETED"
    execution_time_ms: float
    total_events_processed: int
    reconciled_count: int
    anomalous_count: int
    exfiltration_suspected_count: int
    suspicious_events_generated: int
    top_suspicious_events: list[SuspiciousEventResponse] = Field(default_factory=list)
