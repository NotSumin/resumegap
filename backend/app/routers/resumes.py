import io
from pathlib import Path
from uuid import uuid4

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse
from openai import OpenAI
from pydantic import BaseModel, Field

from app import database, guest_store
from app.auth import get_optional_user
from app.config import get_openai_api_key
from app.schemas import ResumeCreate, ResumeResponse, ResumeUpdate

load_dotenv()

router = APIRouter(prefix="/resumes", tags=["resumes"])

UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


class PdfTextAnchor(BaseModel):
    page: int
    x_pct: float
    y_pct: float
    text: str


def _resume_response(record: dict) -> ResumeResponse:
    fields = ResumeResponse.model_fields
    return ResumeResponse.model_validate({key: record[key] for key in fields if key in record})


class ResumeExtractResponse(BaseModel):
    extracted_text: str = Field(default="", description="이력서 본문 텍스트")
    pdf_file_id: str = Field(default="", description="저장된 원본 PDF 파일 ID")
    pdf_anchors: list[PdfTextAnchor] = Field(default_factory=list, description="PDF 내 텍스트 좌표 목록")
    summary: str = Field(default="", description="이력서 핵심 경력 요약")
    skills: list[str] = Field(default_factory=list, description="추출된 보유 기술 스택 목록")
    strengths: list[str] = Field(default_factory=list, description="이력서 핵심 강점 2~3가지")
    weaknesses: list[str] = Field(default_factory=list, description="보완하면 좋을 점 2~3가지")


class ResumeTitleRequest(BaseModel):
    headline: str = Field(default="", max_length=200)
    summary: str = Field(default="", max_length=2_000)
    position: str = Field(default="", max_length=150)
    skills: list[str] = Field(default_factory=list, max_length=50)
    experiences: list[str] = Field(default_factory=list, max_length=30)


class ResumeTitleResponse(BaseModel):
    suggestions: list[str]


class ResumeDiagnosisRequest(BaseModel):
    name: str = Field(default="지원자", max_length=100)
    headline: str = Field(default="", max_length=200)
    summary: str = Field(default="", max_length=2_000)
    content: str = Field(default="", max_length=20_000)
    skills: list[str] = Field(default_factory=list, max_length=50)
    sections: dict = Field(default_factory=dict)


class ResumeImprovement(BaseModel):
    title: str
    desc: str
    patchText: str


class ResumeDiagnosisResponse(BaseModel):
    score: int
    strengths: list[str]
    improvements: list[ResumeImprovement]


@router.post("/suggest-title", response_model=ResumeTitleResponse, summary="이력서 제목 추천")
def suggest_resume_titles(payload: ResumeTitleRequest) -> ResumeTitleResponse:
    position = payload.position.strip() or payload.headline.strip() or "지원 직무"
    skills = [skill.strip() for skill in payload.skills if skill.strip()]
    skill_text = ", ".join(skills[:3])
    experience = next((item.strip() for item in payload.experiences if item.strip()), "실무 경험")
    summary = payload.summary.strip()
    suggestions = [
        f"{position} 분야의 {experience}으로 성과를 만드는 인재",
        f"{skill_text + ' 역량을 갖춘 ' if skill_text else ''}{position} 지원자",
        summary[:70].rstrip(" .") if summary else f"문제 해결력과 실행력을 갖춘 {position} 인재",
    ]
    unique = list(dict.fromkeys(title for title in suggestions if title))
    return ResumeTitleResponse(suggestions=unique[:3])


@router.post("/diagnose", response_model=ResumeDiagnosisResponse, summary="이력서 일반 진단")
def diagnose_resume(payload: ResumeDiagnosisRequest) -> ResumeDiagnosisResponse:
    sections = payload.sections or {}
    education = [item for item in sections.get("education", []) if item.get("school")]
    experience = [item for item in sections.get("experience", []) if item.get("company")]
    projects = [item for item in sections.get("projects", []) if item.get("name")]
    skills = [skill.strip() for skill in payload.skills if skill.strip()]
    full_text = " ".join((payload.headline, payload.summary, payload.content, *skills)).strip()
    has_metrics = any(char.isdigit() for char in full_text)
    score = min(100, 45 + bool(payload.headline.strip()) * 10 + bool(payload.summary.strip()) * 12 + min(len(education), 1) * 5 + min(len(experience) + len(projects), 2) * 8 + min(len(skills), 4) * 3 + has_metrics * 5)
    position = payload.headline.strip() or "지원 직무"
    strengths = []
    if education:
        strengths.append(f"학력 {len(education)}건을 구조화해 확인할 수 있습니다.")
    if experience or projects:
        strengths.append(f"경력·프로젝트 {len(experience) + len(projects)}건이 직무 경험의 근거가 됩니다.")
    if skills:
        strengths.append(f"보유 기술 {len(skills)}개가 명시되어 있습니다.")
    if has_metrics:
        strengths.append("수치가 포함되어 성과를 검증할 단서를 제공합니다.")
    if not strengths:
        strengths.append("이력서 초안이 등록되어 있습니다. 학력·경력·기술 내용을 추가하면 진단 근거가 늘어납니다.")
    improvements = []
    if not has_metrics:
        improvements.append(ResumeImprovement(title="성과를 수치로 구체화", desc="개선율, 처리 건수, 단축 시간처럼 확인 가능한 결과를 추가해 보세요.", patchText=f"{position} 업무에서 맡은 역할과 결과를 수치와 함께 구체적으로 작성합니다."))
    if not experience and not projects:
        improvements.append(ResumeImprovement(title="경력 또는 프로젝트 근거 추가", desc="실제 담당한 업무와 본인의 기여를 팀 성과와 나누어 적어 보세요.", patchText=f"{position} 관련 프로젝트에서 담당한 과제와 직접 수행한 행동을 구체적으로 작성합니다."))
    if not skills:
        improvements.append(ResumeImprovement(title="보유 기술 추가", desc="실제로 사용한 기술과 활용 수준을 기재해 직무 연관성을 분명히 하세요.", patchText=f"{position} 직무에서 실제 사용한 기술과 활용 경험을 추가합니다."))
    if not improvements:
        improvements.append(ResumeImprovement(title="요약을 직무 중심으로 점검", desc="첫 문장에 지원 직무와 대표 성과를 제시하고, 경험의 사실 여부를 확인하세요.", patchText=f"{position} 관련 경험과 성과를 근거와 함께 요약합니다."))
    return ResumeDiagnosisResponse(score=score, strengths=strengths, improvements=improvements[:3])


def _extract_pdf_text_and_anchors(file_bytes: bytes) -> tuple[str, list[PdfTextAnchor]]:
    try:
        from pypdf import PdfReader
    except ImportError as exc:
        raise RuntimeError("PDF 처리 모듈이 없습니다. 백엔드에서 requirements.txt를 설치해 주세요.") from exc
    reader = PdfReader(io.BytesIO(file_bytes))
    pages_text: list[str] = []
    anchors: list[PdfTextAnchor] = []

    for page_idx, page in enumerate(reader.pages, start=1):
        width = float(page.mediabox.width) or 595.0
        height = float(page.mediabox.height) or 842.0
        page_lines: list[str] = []

        def visitor(text: str, cm, tm, font_dict, font_size):
            cleaned = " ".join(text.split()).strip()
            if not cleaned:
                return
            page_lines.append(cleaned)
            x = float(tm[4])
            y = float(tm[5])
            x_pct = round(max(4.0, min(92.0, (x / width) * 100.0)), 1)
            # PDF origin (0,0) is bottom-left; convert to top-left percentage
            y_pct = round(max(4.0, min(95.0, ((height - y) / height) * 100.0)), 1)
            if len(cleaned) >= 2 and len(anchors) < 250:
                anchors.append(
                    PdfTextAnchor(
                        page=page_idx,
                        x_pct=x_pct,
                        y_pct=y_pct,
                        text=cleaned[:120],
                    )
                )

        page.extract_text(visitor_text=visitor)
        pages_text.append("\n".join(page_lines))

    return "\n\n".join(pages_text).strip(), anchors


@router.get("/files/{file_id}", summary="업로드된 원본 PDF 이력서 조회")
def get_uploaded_pdf(file_id: str) -> FileResponse:
    safe_id = Path(file_id).name
    if not safe_id.endswith(".pdf"):
        safe_id = f"{safe_id}.pdf"
    file_path = UPLOAD_DIR / safe_id
    if not file_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="PDF 파일을 찾을 수 없습니다.",
        )
    return FileResponse(path=file_path, media_type="application/pdf", filename=safe_id)


@router.post(
    "/extract",
    response_model=ResumeExtractResponse,
    summary="이력서 PDF 또는 텍스트에서 기술 스택, 좌표 및 강점·보완점 추출",
)
async def extract_resume_info(
    file: UploadFile | None = File(default=None),
    text: str = Form(default=""),
    user: dict[str, str] | None = Depends(get_optional_user),
) -> ResumeExtractResponse:
    raw_text = text.strip()
    pdf_file_id = ""
    pdf_anchors: list[PdfTextAnchor] = []

    if file is not None and file.filename:
        if not file.filename.lower().endswith(".pdf"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="PDF 파일만 업로드할 수 있습니다.",
            )
        file_bytes = await file.read(10 * 1024 * 1024 + 1)
        if len(file_bytes) > 10 * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="이력서 PDF는 10MB 이하로 첨부해 주세요.",
            )
        try:
            if not raw_text:
                raw_text, pdf_anchors = _extract_pdf_text_and_anchors(file_bytes)
            if user:
                pdf_file_id = f"{uuid4()}.pdf"
                (UPLOAD_DIR / pdf_file_id).write_bytes(file_bytes)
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

    api_key = get_openai_api_key()
    if not api_key:
        known_skills = (
            "Python", "FastAPI", "Django", "Java", "Spring", "JavaScript", "TypeScript",
            "React", "Vue", "Node.js", "MySQL", "PostgreSQL", "MongoDB", "AWS", "Azure",
            "Docker", "Kubernetes", "Git", "Figma", "Excel", "PowerPoint", "SQL",
        )
        lowered_text = raw_text.casefold()
        extracted_skills = [skill for skill in known_skills if skill.casefold() in lowered_text]
        summary_lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
        return ResumeExtractResponse(
            extracted_text=raw_text[:15000],
            pdf_file_id=pdf_file_id,
            pdf_anchors=pdf_anchors,
            summary=" ".join(summary_lines[:3])[:500],
            skills=extracted_skills,
            strengths=["PDF에서 텍스트를 추출했습니다. 원문과 구조화된 항목을 확인해 주세요."],
            weaknesses=["AI 키가 설정되지 않아 상세 요약은 생성하지 않았습니다. 이력서 내용을 직접 확인해 주세요."],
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
        parsed.pdf_file_id = pdf_file_id
        parsed.pdf_anchors = pdf_anchors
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
    user: dict[str, str] | None = Depends(get_optional_user),
) -> list[ResumeResponse]:
    # Guests can use temporary resume records in the current workflow, but
    # persisted resume lists are member-only.
    records = database.list_resumes(user["id"]) if user else []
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
