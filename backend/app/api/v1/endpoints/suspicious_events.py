import datetime

from app.core.database import get_db
from app.core.exceptions import ResourceNotFoundError
from app.models.suspicious_event import SuspiciousEvent
from app.schemas.suspicious_event import SuspiciousEventResponse, SuspiciousEventReviewUpdate
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

router = APIRouter()


@router.get("", response_model=list[SuspiciousEventResponse], tags=["Suspicious Events"])
@router.get("/", response_model=list[SuspiciousEventResponse], tags=["Suspicious Events"])
async def list_suspicious_events(
    user_id: str | None = Query(None, description="Filter by User ID"),
    user: str | None = Query(None, description="Filter by User ID/Name alias"),
    model_id: str | None = Query(None, description="Filter by Model ID"),
    model: str | None = Query(None, description="Filter by Model ID alias"),
    severity: str | None = Query(None, description="Filter by severity: LOW, MEDIUM, HIGH, CRITICAL"),
    reviewed: bool | None = Query(None, description="Filter by triage review status"),
    exfiltration_suspected: bool | None = Query(None, description="Filter by exfiltration flag"),
    start_time: datetime.datetime | None = Query(None, description="Filter events after start_time"),
    end_time: datetime.datetime | None = Query(None, description="Filter events before end_time"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_db)
):
    """Retrieves suspicious events with filtering by user, model, severity, review status, time range, exfiltration flag, and pagination."""
    query = select(SuspiciousEvent).options(selectinload(SuspiciousEvent.event))

    target_user = user_id or user
    if target_user:
        query = query.where(SuspiciousEvent.user_id == target_user)

    target_model = model_id or model
    if target_model:
        query = query.where(SuspiciousEvent.model_id == target_model)

    if severity:
        query = query.where(SuspiciousEvent.severity == severity.upper())

    if reviewed is not None:
        query = query.where(SuspiciousEvent.reviewed == reviewed)

    if exfiltration_suspected is not None:
        query = query.where(SuspiciousEvent.weight_exfiltration_suspected == exfiltration_suspected)

    if start_time:
        query = query.where(SuspiciousEvent.timestamp >= start_time)

    if end_time:
        query = query.where(SuspiciousEvent.timestamp <= end_time)

    query = query.order_by(SuspiciousEvent.risk_score.desc()).offset(skip).limit(limit)
    res = await db.execute(query)
    return list(res.scalars().all())


@router.get("/top", response_model=list[SuspiciousEventResponse], tags=["Suspicious Events"])
async def get_top_suspicious_events(
    limit: int = Query(3, ge=1, le=10),
    db: AsyncSession = Depends(get_db)
):
    """Retrieves top N highest risk suspicious events. Returns exactly 3 events when at least 3 exist."""
    res = await db.execute(
        select(SuspiciousEvent)
        .options(selectinload(SuspiciousEvent.event))
        .order_by(SuspiciousEvent.risk_score.desc())
        .limit(limit)
    )
    return list(res.scalars().all())


@router.get("/{id}", response_model=SuspiciousEventResponse, tags=["Suspicious Events"])
async def get_suspicious_event_detail(id: str, db: AsyncSession = Depends(get_db)):
    """Retrieves complete suspicious event record including full evidence chain and investigation timeline."""
    res = await db.execute(
        select(SuspiciousEvent)
        .options(selectinload(SuspiciousEvent.event))
        .where(SuspiciousEvent.event_id == id)
    )
    se_obj = res.scalars().first()
    if not se_obj:
        raise ResourceNotFoundError(resource="SuspiciousEvent", identifier=id)
    return se_obj


@router.patch("/{id}/review", response_model=SuspiciousEventResponse, tags=["Suspicious Events"])
async def update_suspicious_event_review(
    id: str,
    payload: SuspiciousEventReviewUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Persists analyst triage review state for a suspicious incident."""
    res = await db.execute(
        select(SuspiciousEvent)
        .options(selectinload(SuspiciousEvent.event))
        .where(SuspiciousEvent.event_id == id)
    )
    se_obj = res.scalars().first()
    if not se_obj:
        raise ResourceNotFoundError(resource="SuspiciousEvent", identifier=id)

    se_obj.reviewed = payload.reviewed
    await db.commit()
    await db.refresh(se_obj)
    return se_obj
