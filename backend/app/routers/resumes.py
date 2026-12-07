from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app import database
from app.auth import get_optional_user
from app import guest_store
from app.schemas import ResumeCreate, ResumeResponse

router = APIRouter(prefix="/resumes", tags=["resumes"])


@router.post(
    "",
    response_model=ResumeResponse,
    status_code=status.HTTP_201_CREATED,
    summary="이력서 등록",
    description="이력서를 등록하고 생성된 이력서 ID와 정리된 입력 데이터를 반환합니다.",
)
def create_resume(
    payload: ResumeCreate,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> ResumeResponse:
    resume = ResumeResponse(id=str(uuid4()), **payload.model_dump())
    if user:
        database.insert_resume(resume.model_dump(), user["id"])
    else:
        guest_store.insert("resumes", request.state.guest_id, resume.model_dump())
    return resume


@router.get("", response_model=list[ResumeResponse], summary="이력서 목록 조회")
def list_resumes(
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> list[ResumeResponse]:
    records = (
        database.list_resumes(user["id"])
        if user
        else guest_store.list_records("resumes", request.state.guest_id)
    )
    return [
        ResumeResponse.model_validate(record)
        for record in records
    ]


@router.get("/{resume_id}", response_model=ResumeResponse, summary="이력서 단건 조회")
def get_resume(
    resume_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> ResumeResponse:
    record = (
        database.get_resume(resume_id, user["id"])
        if user
        else guest_store.get("resumes", request.state.guest_id, resume_id)
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="이력서를 찾을 수 없습니다.",
        )
    return ResumeResponse.model_validate(record)
