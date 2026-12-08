import io
import os
from uuid import uuid4

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from openai import OpenAI
from pydantic import BaseModel, Field

from app import database, guest_store
from app.auth import get_optional_user
from app.schemas import ResumeCreate, ResumeResponse, ResumeUpdate

load_dotenv()

router = APIRouter(prefix="/resumes", tags=["resumes"])


def _resume_response(record: dict) -> ResumeResponse:
    fields = ResumeResponse.model_fields
    return ResumeResponse.model_validate({key: record[key] for key in fields if key in record})


class ResumeExtractResponse(BaseModel):
    extracted_text: str = Field(default="", description="이력서 본문 텍스트")
    summary: str = Field(default="", description="이력서 핵심 경력 요약")
    skills: list[str] = Field(default_factory=list, description="추출된 보유 기술 스택 목록")
    strengths: list[str] = Field(default_factory=list, description="이력서 핵심 강점 2~3가지")
    weaknesses: list[str] = Field(default_factory=list, description="보완하면 좋을 점 2~3가지")

@router.post(
    "/extract",
    response_model=ResumeExtractResponse,
    summary="이력서 PDF 또는 텍스트에서 기술 스택 및 강점·보완점 추출",
)
async def extract_resume_info(
    file: UploadFile | None = File(default=None),
    text: str = Form(default=""),
) -> ResumeExtractResponse:
    raw_text = text.strip()

    if file is not None and file.filename:
        if not file.filename.lower().endswith(".pdf"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="PDF 파일만 업로드할 수 있습니다.",
            )
        try:
            from pypdf import PdfReader
        except ImportError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="PDF 추출 의존성이 설치되지 않았습니다.",
            ) from exc
        file_bytes = await file.read()
        try:
            reader = PdfReader(io.BytesIO(file_bytes))
            pages = [page.extract_text() or "" for page in reader.pages]
            raw_text = "\n".join(pages).strip()
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"PDF 텍스트 추출에 실패했습니다: {exc}",
            ) from exc

    if not raw_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="이력서 PDF 파일 또는 본문 텍스트를 입력해 주세요.",
        )

    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="서버에 OPENAI_API_KEY가 설정되어 있지 않습니다.",
        )

    client = OpenAI(api_key=api_key)
    try:
        response = client.responses.parse(
            model="gpt-6-luna",
            reasoning={"effort": "low"},
            input=[
                {
                    "role": "system",
                    "content": (
                        "당신은 이력서 분석 AI입니다. 주어진 이력서 본문에서 다음 항목을 추출하세요:\n"
                        "1) summary: 지원자의 핵심 직무 및 경력 요약 (2~3문장)\n"
                        "2) skills: 이력서에 명시된 프로그래밍 언어, 프레임워크, 라이브러리, DB, 클라우드, 툴 등 보유 기술 스택 목록\n"
                        "3) strengths: 이력서에서 드러나는 핵심 강점 2~3가지\n"
                        "4) weaknesses: 수치 부족이나 누락된 역량 등 보완하면 좋을 점 2~3가지\n"
                        "이력서에 없는 기술은 추측해서 추가하지 마세요."
                    ),
                },
                {
                    "role": "user",
                    "content": raw_text[:15000],
                },
            ],
            text_format=ResumeExtractResponse,
        )
        parsed: ResumeExtractResponse = response.output_parsed
        parsed.extracted_text = raw_text[:15000]
        return parsed
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI 이력서 분석 중 오류가 발생했습니다: {exc}",
        ) from exc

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
    return [_resume_response(record) for record in records]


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
    return _resume_response(record)


@router.patch(
    "/{resume_id}",
    response_model=ResumeResponse,
    summary="이력서 수정",
)
def update_resume(
    resume_id: str,
    payload: ResumeUpdate,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> ResumeResponse:
    changes = payload.model_dump(mode="json", exclude_unset=True)
    record = (
        database.update_resume(resume_id, user["id"], changes)
        if user
        else guest_store.update("resumes", request.state.guest_id, resume_id, changes)
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="이력서를 찾을 수 없습니다.",
        )
    return _resume_response(record)
