from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app import database
from app.auth import get_optional_user
from app import guest_store
from app.schemas import JobCreate, JobResponse

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.post(
    "",
    response_model=JobResponse,
    status_code=status.HTTP_201_CREATED,
    summary="채용 공고 등록",
    description="채용 공고를 등록하고 생성된 공고 ID와 정리된 입력 데이터를 반환합니다.",
)
def create_job(
    payload: JobCreate,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> JobResponse:
    job = JobResponse(id=str(uuid4()), **payload.model_dump())
    if user:
        database.insert_job(job.model_dump(mode="json"), user["id"])
    else:
        guest_store.insert(
            "jobs", request.state.guest_id, job.model_dump(mode="json")
        )
    return job


@router.get("", response_model=list[JobResponse], summary="채용 공고 목록 조회")
def list_jobs(
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> list[JobResponse]:
    records = (
        database.list_jobs(user["id"])
        if user
        else guest_store.list_records("jobs", request.state.guest_id)
    )
    return [JobResponse.model_validate(record) for record in records]


@router.get("/{job_id}", response_model=JobResponse, summary="채용 공고 단건 조회")
def get_job(
    job_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> JobResponse:
    record = (
        database.get_job(job_id, user["id"])
        if user
        else guest_store.get("jobs", request.state.guest_id, job_id)
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="채용 공고를 찾을 수 없습니다.",
        )
    return JobResponse.model_validate(record)
