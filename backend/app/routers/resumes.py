from uuid import uuid4

from fastapi import APIRouter, HTTPException, status

from app import database
from app.schemas import ResumeCreate, ResumeResponse

router = APIRouter(prefix="/resumes", tags=["resumes"])


@router.post(
    "",
    response_model=ResumeResponse,
    status_code=status.HTTP_201_CREATED,
    summary="이력서 등록",
    description="이력서를 등록하고 생성된 이력서 ID와 정리된 입력 데이터를 반환합니다.",
)
def create_resume(payload: ResumeCreate) -> ResumeResponse:
    resume = ResumeResponse(id=str(uuid4()), **payload.model_dump())
    database.insert_resume(resume.model_dump())
    return resume


@router.get("", response_model=list[ResumeResponse], summary="이력서 목록 조회")
def list_resumes() -> list[ResumeResponse]:
    return [ResumeResponse.model_validate(record) for record in database.list_resumes()]


@router.get("/{resume_id}", response_model=ResumeResponse, summary="이력서 단건 조회")
def get_resume(resume_id: str) -> ResumeResponse:
    record = database.get_resume(resume_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="이력서를 찾을 수 없습니다.",
        )
    return ResumeResponse.model_validate(record)
