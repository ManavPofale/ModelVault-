import datetime

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text, inspect
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class SuspiciousEvent(Base):
    __tablename__ = "suspicious_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    event_id: Mapped[str] = mapped_column(String(64), ForeignKey("normalized_events.event_id"), unique=True, index=True, nullable=False)
    user_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("users.user_id"), index=True, nullable=True)
    model_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("ml_models.model_id"), index=True, nullable=True)
    timestamp: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), index=True, nullable=False)
    risk_score: Mapped[float] = mapped_column(Float, index=True, nullable=False)
    severity: Mapped[str] = mapped_column(String(16), index=True, nullable=False)  # LOW, MEDIUM, HIGH, CRITICAL
    anomaly_score: Mapped[float] = mapped_column(Float, nullable=False)
    weight_exfiltration_suspected: Mapped[bool] = mapped_column(Boolean, index=True, nullable=False)
    exfiltration_confidence: Mapped[float] = mapped_column(Float, nullable=False)
    production_usage_detected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    evidence: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    related_events: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    investigation_timeline: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    reviewed: Mapped[bool] = mapped_column(Boolean, default=False, index=True, nullable=False)
    assigned_to: Mapped[str | None] = mapped_column(String(128), index=True, nullable=True)
    detected_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.datetime.now(datetime.timezone.utc)
    )

    __table_args__ = (
        Index("idx_suspicious_risk_severity", "risk_score", "severity"),
        Index("idx_suspicious_user_time", "user_id", "timestamp"),
        Index("idx_suspicious_model_time", "model_id", "timestamp"),
    )

    event = relationship("NormalizedEvent", lazy="selectin")

    @property
    def source(self) -> str | None:
        if "event" in inspect(self).unloaded or self.event is None:
            return None
        return self.event.source

    @property
    def event_name(self) -> str | None:
        if "event" in inspect(self).unloaded or self.event is None:
            return None
        return self.event.event_name
