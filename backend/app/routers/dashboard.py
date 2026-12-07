from collections import Counter
from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query, Request

from app import database, guest_store
from app.auth import get_optional_user
from app.schemas import ApplicationResponse, DashboardResponse

router = APIRouter(prefix="/dashboard", tags=["dashboard"])
_STAGES = (
    "saved",
    "applied",
    "document_passed",
    "interview",
    "offer",
    "rejected",
    "withdrawn",
)
_CLOSED_STAGES = {"offer", "rejected", "withdrawn"}


@router.get("", response_model=DashboardResponse, summary="마이페이지 요약")
def get_dashboard(
    request: Request,
    within_days: int = Query(default=7, ge=1, le=30),
    user: dict[str, str] | None = Depends(get_optional_user),
) -> DashboardResponse:
    records = (
        database.list_applications(user["id"])
        if user
        else guest_store.list_records("applications", request.state.guest_id)
    )
    today = date.today()
    cutoff = today + timedelta(days=within_days)
    deadlines: list[dict] = []
    actions: list[dict] = []
    for record in records:
        stage = record["stage"]
        if record.get("deadline_at") and stage not in _CLOSED_STAGES:
            deadline = date.fromisoformat(record["deadline_at"])
            if deadline <= cutoff:
                deadlines.append(record)
        if record.get("next_action") and record.get("next_action_at"):
            action_date = date.fromisoformat(record["next_action_at"])
            if action_date <= cutoff:
                actions.append(record)

    deadlines.sort(key=lambda item: item["deadline_at"])
    actions.sort(key=lambda item: item["next_action_at"])
    counts = Counter(record["stage"] for record in records)
    return DashboardResponse(
        application_count=len(records),
        stage_counts={stage: counts.get(stage, 0) for stage in _STAGES},
        deadline_alerts=[
            ApplicationResponse.model_validate(record) for record in deadlines[:20]
        ],
        upcoming_actions=[
            ApplicationResponse.model_validate(record) for record in actions[:20]
        ],
    )
