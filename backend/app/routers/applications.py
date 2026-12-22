from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from app import database
from app import guest_store
from app.auth import get_optional_user
from app.schemas import ApplicationCreate, ApplicationResponse, ApplicationUpdate
import logging

router = APIRouter(prefix="/applications", tags=["applications"])
logger = logging.getLogger(__name__)


@router.post(
    "",
    response_model=ApplicationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="지원 현황 등록",
)
def create_application(
    payload: ApplicationCreate,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> ApplicationResponse:
    guest_id = request.state.guest_id
    job = None
    if payload.job_id:
        job = (
            database.get_job(payload.job_id, user["id"])
            if user
            else guest_store.get("jobs", guest_id, payload.job_id)
        )
    if payload.job_id and job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="연결할 채용 공고를 찾을 수 없습니다.",
        )
    now = datetime.now(timezone.utc).isoformat()
    record = {
        "id": str(uuid4()),
        "user_id": user["id"] if user else f"guest:{guest_id}",
        **payload.model_dump(mode="json"),
        "created_at": now,
        "updated_at": now,
    }
    if user:
        database.insert_application(record)
    else:
        guest_store.insert("applications", guest_id, record)
    return ApplicationResponse.model_validate(record)


@router.get("", response_model=list[ApplicationResponse], summary="내 지원 현황 목록")
def list_applications(
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> list[ApplicationResponse]:
    records = (
        database.list_applications(user["id"])
        if user
        else guest_store.list_records("applications", request.state.guest_id)
    )
    return [
        ApplicationResponse.model_validate(record)
        for record in records
    ]


@router.get(
    "/{application_id}",
    response_model=ApplicationResponse,
    summary="지원 현황 조회",
)
def get_application(
    application_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> ApplicationResponse:
    record = (
        database.get_application(application_id, user["id"])
        if user
        else guest_store.get("applications", request.state.guest_id, application_id)
    )
    if record is None:
        logger.warning("Application not found: id=%s user=%s", application_id, user["id"] if user else "guest")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="지원 현황을 찾을 수 없습니다.",
        )
    return ApplicationResponse.model_validate(record)


@router.patch(
    "/{application_id}",
    response_model=ApplicationResponse,
    summary="지원 단계와 다음 할 일 수정",
)
def update_application(
    application_id: str,
    payload: ApplicationUpdate,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> ApplicationResponse:
    guest_id = request.state.guest_id
    current_record = (
        database.get_application(application_id, user["id"])
        if user
        else guest_store.get("applications", guest_id, application_id)
    )
    if current_record is None:
        logger.warning("Application not found for update: id=%s user=%s", application_id, user["id"] if user else "guest")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="지원 현황을 찾을 수 없습니다.",
        )
    changes = payload.model_dump(mode="json", exclude_unset=True)
    changed_job = None
    if changes.get("job_id"):
        changed_job = (
            database.get_job(changes["job_id"], user["id"])
            if user
            else guest_store.get("jobs", guest_id, changes["job_id"])
        )
    if changes.get("job_id") and changed_job is None:
        logger.warning("Job not found for application update: job_id=%s application_id=%s", changes["job_id"], application_id)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="연결할 채용 공고를 찾을 수 없습니다.",
        )
    changes["updated_at"] = datetime.now(timezone.utc).isoformat()
    record = (
        database.update_application(application_id, user["id"], changes)
        if user
        else guest_store.update("applications", guest_id, application_id, changes)
    )
    if record is None:
        logger.warning("Application not found for update: id=%s user=%s", application_id, user["id"] if user else "guest")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="지원 현황을 찾을 수 없습니다.",
        )
    return ApplicationResponse.model_validate(record)


@router.delete(
    "/{application_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="지원 현황 삭제",
)
def delete_application(
    application_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> Response:
    deleted = (
        database.delete_application(application_id, user["id"])
        if user
        else guest_store.delete("applications", request.state.guest_id, application_id)
    )
    if not deleted:
        logger.warning("Application not found for delete: id=%s user=%s", application_id, user["id"] if user else "guest")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="지원 현황을 찾을 수 없습니다.",
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
