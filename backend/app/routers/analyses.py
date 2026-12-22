from datetime import datetime
import logging
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from openai import OpenAI
from pydantic import BaseModel, Field, field_validator

from app import database, guest_store
from app.auth import get_optional_user
from app.config import get_openai_api_key
from app.schemas import (
    AnalysisRequest,
    AnalysisResponse,
    CompetencyScore,
    MatchingAnalysisResult,
    MatchingAnalyzeRequest,
    QuestionCheckItem,
)
from app.services.cover_letter import (
    _analyze_competencies,
    _evaluate_question_checklist,
    detect_question_type,
)
from app.services.matching import (
    RESUME_WRITING_TIPS,
    MatchingService,
    analyze_match,
    analyze_resume_job,
    build_evidence,
)

router = APIRouter(prefix="/analyses", tags=["analyses"])
matching_service = MatchingService()

logger = logging.getLogger(__name__)


def _matching_error_detail(exc: Exception, operation: str) -> str:
    status_code = getattr(exc, "status_code", None)
    if status_code == 401:
        return "OPENAI_API_KEY 인증에 실패했습니다. backend/.env의 API 키 설정을 확인해 주세요."
    if status_code == 429:
        return "AI 요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요."
    return f"{operation}에 실패했습니다. 잠시 후 다시 시도해 주세요."


class CoverLetterAnchorInput(BaseModel):
    anchor_id: int
    text: str = Field(min_length=1, max_length=1_200)


class CoverLetterAnalysisRequest(BaseModel):
    job_text: str = Field(min_length=1, max_length=20_000)
    cover_letter_text: str = Field(min_length=1, max_length=20_000)
    anchors: list[CoverLetterAnchorInput] = Field(default_factory=list, max_length=80)
    candidate_preferences: str = Field(default="", max_length=3_000)


class CoverLetterFeedbackPin(BaseModel):
    anchor_id: int
    target_quote: str = Field(default="", max_length=240)
    note_type: Literal["add", "improve"] = "improve"
    section_title: str = Field(min_length=1, max_length=80)
    feedback: str = Field(min_length=1, max_length=500)
    suggested_revision: str = Field(default="", max_length=500)
    job_requirement: str = Field(default="", max_length=200)


class CoverLetterStrengthPin(BaseModel):
    anchor_id: int
    target_quote: str = Field(default="", max_length=240)
    section_title: str = Field(default="강점", max_length=80)
    feedback: str = Field(min_length=1, max_length=500)
    job_requirement: str = Field(default="", max_length=200)


class CoverLetterAnalysisResponse(BaseModel):
    overall_feedback: str
    improvements: list[CoverLetterFeedbackPin] = Field(default_factory=list, max_length=6)
    strength_pins: list[CoverLetterStrengthPin] = Field(default_factory=list, max_length=4)
    strengths: list[str] = Field(default_factory=list, max_length=5)
    # --- 슬라이드 20장 기반 3대 역량 & 문항별 체크리스트 확장 ---
    competency_scores: CompetencyScore = Field(default_factory=CompetencyScore)
    question_checklists: list[QuestionCheckItem] = Field(default_factory=list)
    writing_principle_notes: list[str] = Field(default_factory=list)


@router.post("/matching", response_model=MatchingAnalysisResult)
async def analyze_matching(payload: MatchingAnalyzeRequest) -> MatchingAnalysisResult:
    try:
        return await matching_service.analyze(payload)
    except ValueError as exc:
        logger.warning("Matching analysis validation error: %s", exc)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Matching analysis failed: %s", exc)
        raise HTTPException(
            status_code=502, detail=_matching_error_detail(exc, "맞춤 코칭 분석")
        ) from exc


def _analysis_response(record: dict) -> AnalysisResponse:
    fields = AnalysisResponse.model_fields
    return AnalysisResponse.model_validate({key: record[key] for key in fields if key in record})


def _create_analysis(
    payload: AnalysisRequest,
    owner_id: str | None,
    guest_id: str | None,
) -> AnalysisResponse:
    resume = (
        database.get_resume(payload.resume_id, owner_id)
        if owner_id
        else guest_store.get("resumes", guest_id or "", payload.resume_id)
    )
    if resume is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="이력서를 찾을 수 없습니다.",
        )

    job = (
        database.get_job(payload.job_id, owner_id)
        if owner_id
        else guest_store.get("jobs", guest_id or "", payload.job_id)
    )
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="채용 공고를 찾을 수 없습니다.",
        )

    result, requirement_matches = analyze_resume_job(resume, job)
    analysis = AnalysisResponse(
        id=str(uuid4()),
        resume_id=payload.resume_id,
        job_id=payload.job_id,
        evidence=build_evidence(resume, job, result["matched_skills"]),
        requirement_matches=requirement_matches,
        **result,
    )
    if owner_id:
        database.insert_analysis(analysis.model_dump(), owner_id)
    else:
        guest_store.insert("analyses", guest_id or "", analysis.model_dump())
    return analysis


@router.post(
    "",
    response_model=AnalysisResponse,
    status_code=status.HTTP_201_CREATED,
    summary="이력서와 채용 공고 분석",
)
def create_analysis(
    payload: AnalysisRequest,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> AnalysisResponse:
    return _create_analysis(
        payload,
        user["id"] if user else None,
        request.state.guest_id,
    )


def _build_writing_principle_notes(text: str) -> list[str]:
    notes: list[str] = []
    if not any(kw in text for kw in ("위해", "이유", "배경", "목적", "계기")):
        notes.append("근거 명확성(Why): 행동과 결정의 분명한 이유와 계기를 먼저 제시하세요.")
    if not any(kw in text for kw in ("방법", "통해", "구현", "설계", "분석", "적용", "활용")):
        notes.append("방법 구체화(How): '어떻게' 실행했는지 구체적인 직무 방법론과 기술 활용 과정을 드러내세요.")
    if not any(kw in text for kw in ("배운", "깨달은", "느낀", "성장", "얻은")):
        notes.append("차별성·성장: 단순 경험 나열을 피하고 얻은 것·배운 것·깨달은 점을 강조하세요.")
    if any(phrase in text for phrase in ("최선을 다하겠", "열심히 하겠", "노력하겠")):
        notes.append("디테일 강화: '최선을 다하겠다' 등 추상적 표현 대신 구체적 사실과 명확한 결과를 쓰세요.")
    if any(phrase in text for phrase in ("부족하지만", "잘 모르지만", "미흡하지만")):
        notes.append("긍정적 표현: 지나친 겸손·부정적 표현 대신 극복 과정과 성장 가능성으로 표현하세요.")
    return notes


@router.post(
    "/cover-letter",
    response_model=CoverLetterAnalysisResponse,
    summary="채용 공고 및 3대 역량·6대 원칙 기준 자기소개서 피드백",
)
def analyze_cover_letter(payload: CoverLetterAnalysisRequest) -> CoverLetterAnalysisResponse:
    api_key = get_openai_api_key()
    if not api_key:
        logger.error("OPENAI_API_KEY is not configured")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="OPENAI_API_KEY가 없어 자기소개서를 분석할 수 없습니다. backend/.env 설정을 확인해 주세요.",
        )

    anchors = payload.anchors[:80]
    anchor_text = "\n".join(
        f"[문항/문단 {anchor.anchor_id}] {anchor.text}" for anchor in anchors
    )
    instructions = (
        "당신은 한국어 취업 자기소개서 전문 코치입니다. 채용 공고와 자기소개서를 대조해 문장별 피드백을 작성하세요.\n"
        "[핵심 평가 기준]\n"
        "- 3대 역량 균형: 태도역량(신뢰·책임·적극·도전), 간접역량(소통·일처리·창의·전략·확장), 직접역량(직무 지식·기술·성과)이 경험 속 행동과 결과로 증명되는지 확인하세요.\n"
        "- 6대 작성 원칙: ①근거 명확성('왜?'와 '어떻게?'), ②직무 중심 역량 키워드 어필, ③단순 나열 지양 및 배운 점·성장 강조, ④추상적 표현('최선을 다하겠다' 등) 대신 구체적 사실·수치 디테일, ⑤부정적·지나친 겸손 표현('부족하지만' 등)을 극복·성장 표현으로 개선.\n"
        "- 문항별 핵심 점검: 지원동기(기업 접점 스토리·입사의지), 입사 후 포부(목표 근거·현실적 계획·상생), 직무 적합성(구체적 노력·실효성), 성장과정(주도성·일관성·인재상), 성격 장단점(객관적 근거·극복 노력).\n\n"
        "[작성 규칙]\n"
        "1. 공고와 원문에 없는 경력, 행동, 성과, 수치는 절대 만들지 마세요.\n"
        "2. improvements는 최대 5개로, 실제로 보완할 문장만 고르세요. note_type은 'add' 또는 'improve'입니다.\n"
        "3. strength_pins는 공고 요구 및 직무 역량과 연결되는 원문 강점만 최대 3개 작성하세요.\n"
        "4. target_quote는 제공된 문단에서 그대로 복사하고, anchor_id는 그 문단 번호를 사용하세요.\n"
        "5. suggested_revision은 사실을 덧붙이지 않는 범위에서 짧게 다듬은 예시로 작성하세요. 근거가 부족하면 질문이나 자리표시자를 사용하세요.\n"
        "6. job_requirement는 관련 공고 요건 또는 핵심 역량(태도/간접/직접역량)을 짧게 적고, overall_feedback은 핵심 보완 방향을 2~4문장으로 정리하세요.\n"
        "7. 응답은 지정된 구조에 맞춰 한국어로 작성하세요."
    )

    try:
        response = OpenAI(api_key=api_key, timeout=45.0, max_retries=1).responses.parse(
            model="gpt-6-luna",
            reasoning={"effort": "none"},
            max_output_tokens=4000,
            input=[
                {"role": "system", "content": instructions},
                {
                    "role": "user",
                    "content": (
                        f"=== 채용 공고 ===\n{payload.job_text[:12_000]}\n\n"
                        f"=== 자기소개서 원문 ===\n{payload.cover_letter_text[:12_000]}\n\n"
                        f"=== 원문 문단 목록 ===\n{anchor_text or '(문단 구분 없음)'}"
                    ),
                },
            ],
            text_format=CoverLetterAnalysisResponse,
        )
    except Exception as exc:
        logger.exception("Cover letter analysis failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="자기소개서 분석 요청을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.",
        ) from exc

    result = response.output_parsed
    if result is None:
        logger.error("Cover letter analysis returned no parsed result")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="자기소개서 분석 결과를 읽지 못했습니다. 다시 시도해 주세요.",
        )

    anchors_by_id = {anchor.anchor_id: anchor.text for anchor in anchors}
    for pin in [*result.improvements, *result.strength_pins]:
        original = anchors_by_id.get(pin.anchor_id)
        quote = pin.target_quote.strip()
        if quote and (not original or quote not in original):
            matching_anchor = next(
                ((anchor.anchor_id, anchor.text) for anchor in anchors if quote in anchor.text),
                None,
            )
            if matching_anchor:
                pin.anchor_id = matching_anchor[0]
            else:
                pin.target_quote = ""

    # 3대 역량 점수 산출
    result.competency_scores = _analyze_competencies(payload.cover_letter_text)

    # 문단(anchor)별 문항 유형 감지 및 체크리스트 평가
    checklists: list[QuestionCheckItem] = []
    seen_q_types: set[str] = set()
    if anchors:
        for anchor in anchors:
            first_line = anchor.text.splitlines()[0] if anchor.text.strip() else ""
            if len(first_line) <= 60 and any(
                k in first_line for k in ("지원", "포부", "직무", "역량", "성장", "장단점", "목표", "경험")
            ):
                q_type = detect_question_type(first_line)
                if q_type not in seen_q_types:
                    seen_q_types.add(q_type)
                    checklists.extend(_evaluate_question_checklist(q_type, anchor.text))
    if not checklists:
        checklists.extend(_evaluate_question_checklist("직무 적합성", payload.cover_letter_text))
    result.question_checklists = checklists

    # 6대 작성 원칙 준수 코칭 요약
    result.writing_principle_notes = _build_writing_principle_notes(payload.cover_letter_text)

    return result


@router.post("/match", response_model=AnalysisResponse, include_in_schema=False)
def analyze_resume_match(
    payload: AnalysisRequest,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> AnalysisResponse:
    """Backward-compatible alias for the original analysis endpoint."""
    return _create_analysis(
        payload,
        user["id"] if user else None,
        request.state.guest_id,
    )


@router.get("", response_model=list[AnalysisResponse], summary="저장된 분석 결과 목록 조회")
def list_analyses(
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> list[AnalysisResponse]:
    records = (
        database.list_analyses(user["id"])
        if user
        else guest_store.list_records("analyses", request.state.guest_id)
    )
    return [_analysis_response(record) for record in records]


@router.get(
    "/{analysis_id}",
    response_model=AnalysisResponse,
    summary="분석 결과 조회",
)
def get_analysis(
    analysis_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> AnalysisResponse:
    record = (
        database.get_analysis(analysis_id, user["id"])
        if user
        else guest_store.get("analyses", request.state.guest_id, analysis_id)
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="분석 결과를 찾을 수 없습니다.",
        )
    return _analysis_response(record)


@router.delete("/{analysis_id}", status_code=status.HTTP_204_NO_CONTENT, summary="분석 결과 삭제")
def delete_analysis(
    analysis_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> Response:
    deleted = (
        database.delete_analysis(analysis_id, user["id"])
        if user
        else guest_store.delete("analyses", request.state.guest_id, analysis_id)
    )
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="분석 결과를 찾을 수 없습니다.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


class PdfAnchorInput(BaseModel):
    anchor_id: int
    page: int
    x_pct: float
    y_pct: float
    text: str = Field(..., max_length=1200)
    section_key: str = Field(default="", max_length=80)

    @field_validator("text", mode="before")
    @classmethod
    def compact_anchor_text(cls, value: object) -> str:
        return str(value or "")[:1200]


class AnnotateResumeRequest(BaseModel):
    pdf_anchors: list[PdfAnchorInput] = Field(default_factory=list)
    resume_view: Literal["pdf", "visual"] = "pdf"


class PdfCommentPin(BaseModel):
    anchor_id: int = Field(
        default=-1,
        description="PDF 텍스트 목록에서 코멘트 대상 문장이 포함된 항목의 anchor_id 번호",
    )
    page: int = Field(default=1, description="코멘트가 표시될 PDF 페이지 번호 (1부터 시작)")
    x_pct: float = Field(default=12.0, description="PDF 페이지 내 가로 위치 백분율")
    y_pct: float = Field(default=20.0, description="PDF 페이지 내 세로 위치 백분율")
    target_quote: str = Field(default="", description="코멘트가 가리키는 이력서 원문 구절")
    note_type: Literal["add", "improve", "good"] = Field(
        default="improve",
        description="add: 공고 필수/우대 기술·경험 추가 권장, improve: 수치·구체성 보완 권장, good: 공고 요구사항과 잘 부합하는 강점",
    )
    korean_note: str = Field(
        description="한국어 첨삭 코멘트 (예: '여기에 Node.js 및 비동기 처리 경험을 추가하세요', '단축된 응답 시간(%)을 수치로 명시하세요')",
    )
    suggested_revision: str = Field(
        default="",
        description="바로 복사해 이력서에 반영할 수 있는 개선 문장 예시",
    )


class AnnotatedResumeResponse(BaseModel):
    analysis_id: str
    pins: list[PdfCommentPin]


@router.post(
    "/{analysis_id}/annotate-resume",
    response_model=AnnotatedResumeResponse,
    summary="PDF 이력서 좌표 기반 AI 첨삭 핀 생성",
)
def annotate_resume(
    analysis_id: str,
    request: Request,
    payload: AnnotateResumeRequest | None = None,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> AnnotatedResumeResponse:
    analysis_record = (
        database.get_analysis(analysis_id, user["id"])
        if user
        else guest_store.get("analyses", request.state.guest_id, analysis_id)
    )
    if analysis_record is None:
        logger.warning("Analysis not found: analysis_id=%s user=%s", analysis_id, user["id"] if user else "guest")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="분석 결과를 찾을 수 없습니다.",
        )

    resume_id = analysis_record["resume_id"]
    job_id = analysis_record["job_id"]

    resume_record = (
        database.get_resume(resume_id, user["id"])
        if user
        else guest_store.get("resumes", request.state.guest_id, resume_id)
    )
    job_record = (
        database.get_job(job_id, user["id"])
        if user
        else guest_store.get("jobs", request.state.guest_id, job_id)
    )

    if resume_record is None or job_record is None:
        logger.warning("Missing resume or job for analysis_id=%s: resume=%s job=%s", analysis_id, resume_id, job_id)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="연결된 이력서 또는 채용 공고를 찾을 수 없습니다.",
        )

    api_key = get_openai_api_key()
    if not api_key:
        logger.error("OPENAI_API_KEY is not configured for annotate_resume")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="OPENAI_API_KEY가 없거나 올바르지 않습니다. backend/.env에 실제 API 키를 설정해 주세요.",
        )

    anchors = payload.pdf_anchors if payload else []
    anchor_map = {a.anchor_id: a for a in anchors}
    anchor_lines = "\n".join(
        f"- [anchor_id={a.anchor_id} | section={a.section_key or 'PDF'} | p.{a.page}] {a.text}"
        for a in anchors[:60]
    )

    resume_text = (
        f"[지원자명] {resume_record.get('name', '')}\n"
        f"[핵심 요약] {resume_record.get('summary', '')}\n"
        f"[보유 기술] {', '.join(resume_record.get('skills', []))}"
    )
    if not anchor_lines:
        resume_text += f"\n[이력서 본문]\n{str(resume_record.get('content', ''))[:6000]}"
    job_text = (
        f"[기업명] {job_record.get('company', '')} / [모집 직무] {job_record.get('title', '')}\n"
        f"[필수 기술] {', '.join(job_record.get('required_skills', []))}\n"
        f"[필수 자격요건] {', '.join(job_record.get('required_qualifications', []))}\n"
        f"[우대사항] {', '.join(job_record.get('preferred_qualifications', []))}\n"
        f"[공고 내용]\n{str(job_record.get('description', ''))[:4000]}"
    )

    client = OpenAI(api_key=api_key, timeout=45.0, max_retries=1)
    if payload and payload.resume_view == "visual":
        annotation_instructions = (
            "저장된 이력서 정보를 표준 시각 이력서 양식으로 렌더링한 화면에 표시할 4~7개의 핵심 첨삭 코멘트(pins)를 생성하세요.\n"
            "규칙:\n"
            "1) 제공된 이력서 섹션 목록에서 코멘트 대상과 가장 잘 맞는 anchor_id를 정확히 선택하세요.\n"
            "2) target_quote에는 선택한 섹션의 원문 구절을 그대로 복사하세요. 해당 섹션에 내용이 없으면 빈 문자열을 사용하세요.\n"
            "3) 사용자가 작성하는 이력서는 자유 형식 문서가 아니라 아래 정해진 입력 칸으로 구성됩니다. 코멘트와 수정 예시는 반드시 해당 칸에 바로 입력할 수 있어야 합니다.\n"
            "4) 실제 입력 칸은 지원 기업·희망 직무, 학력의 학교·전공·기간·졸업 구분, 경력의 회사·직위·기간·담당 업무, "
            "활동·교육의 기간·활동명·기관·내용, 자격증의 이름·취득일·번호·기관, 병역의 기간·군별·계급·상태, "
            "프로그램명·수준, 핵심 역량 요약입니다.\n"
            "5) 담당 업무는 2줄 입력란, 활동 내용은 한 줄 입력란, 핵심 요약은 3줄 입력란입니다. "
            "긴 문단, 여러 문단, 자기소개서 문장, 새 섹션이나 양식에 없는 필드를 요구하거나 제안하지 마세요. "
            "담당 업무는 한 문장, 활동 내용은 짧은 구절, 핵심 요약은 최대 1~2개의 짧은 문장으로 제안하세요. "
            "프로그램·자격은 기존 항목에 맞게 이름과 수준/발행 정보를 보완하거나 새 항목 추가만 제안하세요.\n"
            "6) 코멘트에는 수정할 입력 칸의 이름을 명시하고, 내용이 부족하면 새 문단 대신 해당 칸에 추가할 짧은 항목을 제안하세요. "
            "근거가 없는 성과나 수치는 만들지 말고, 필요한 경우 [성과 수치 입력]처럼 짧은 자리표시자를 사용하세요.\n"
            "7) 공고 요구사항 대비 누락된 기술·경험을 넣을 위치는 note_type='add', 성과 수치나 설명이 추상적인 경우는 'improve', "
            "요구사항과 잘 맞는 강점은 'good'으로 표시하세요.\n"
            "8) 각 핀은 선택한 anchor_id의 section에 표시됩니다. 섹션과 관계없는 위치를 선택하지 마세요.\n"
            "9) korean_note는 입력 칸 이름을 포함한 한 문장(100자 이내), suggested_revision은 해당 칸에 바로 넣을 짧은 문장(140자 이내)으로 작성하세요. "
            "목록이나 줄바꿈을 사용하지 마세요.\n"
            "10) 아래 이력서 작성 기준을 함께 확인하되, 핀은 공고 적합도 코멘트를 우선하고 기준 위반이 실제 입력 칸에서 확인될 때만 관련 핀을 포함하세요.\n"
            + RESUME_WRITING_TIPS
        )
    else:
        annotation_instructions = (
            "채용 공고의 필수 기술·자격요건·우대사항과 지원자 이력서를 비교하여, "
            "원본 PDF 페이지 위에 핀으로 꽂아 보여줄 4~7개의 핵심 첨삭 코멘트(pins)를 생성하세요.\n"
            "규칙:\n"
            "1) 아래 제공된 [PDF 텍스트 좌표 목록]에서 코멘트를 달 문장이 포함된 항목의 anchor_id 번호를 정확히 선택하세요.\n"
            "2) target_quote에는 선택한 anchor_id 항목의 원문 구절을 그대로 복사해 넣으세요.\n"
            "3) 공고에 요구되지만 누락된 기술·경험이 들어갈 위치(예: 기술 스택 또는 프로젝트 섹션)에는 note_type='add', "
            "korean_note='여기에 OO 기술(예: Node.js, AWS 등) 활용 경험을 추가하세요' 형태로 작성하세요.\n"
            "4) 성과 수치가 없거나 추상적인 문장에는 note_type='improve'로 구체화 방법과 suggested_revision(수정 예시)을 제시하세요.\n"
            "5) 공고 요구사항과 잘 맞는 강점에는 note_type='good'으로 강점을 짚어주세요.\n"
            "6) 모든 코멘트는 자연스러운 한국어로 작성하세요.\n"
            "7) 아래 이력서 작성 기준을 함께 확인하되, 핀은 공고 적합도 코멘트를 우선하고 기준 위반이 제공된 텍스트에서 실제로 확인될 때만 관련 핀을 포함하세요. "
            "사진 여백과 셀 높이는 텍스트 좌표만으로는 확인할 수 없으므로 언급하지 마세요.\n"
            + RESUME_WRITING_TIPS
        )
    try:
        response = client.responses.parse(
            model="gpt-6-luna",
            reasoning={"effort": "none"},
            max_output_tokens=1800,
            input=[
                {
                    "role": "system",
                    "content": f"당신은 한국 채용 전문 이력서 첨삭 코치입니다. {annotation_instructions}",
                },
                {
                    "role": "user",
                    "content": (
                        f"=== 채용 공고 ===\n{job_text}\n\n"
                        f"=== 지원자 이력서 ===\n{resume_text}\n\n"
                        f"=== {'이력서 섹션 목록' if payload and payload.resume_view == 'visual' else 'PDF 텍스트 좌표 목록'} ===\n"
                        f"{anchor_lines or '(좌표 없음 - 1페이지 기준 y_pct 15~85 사이로 균등 배치)'}"
                    ),
                },
            ],
            text_format=AnnotatedResumeResponse,
        )
        parsed: AnnotatedResumeResponse = response.output_parsed
        for pin in parsed.pins:
            matched_anchor = anchor_map.get(pin.anchor_id)
            if matched_anchor:
                pin.page = matched_anchor.page
                pin.x_pct = matched_anchor.x_pct
                pin.y_pct = matched_anchor.y_pct
        return AnnotatedResumeResponse(analysis_id=analysis_id, pins=parsed.pins)
    except Exception as exc:
        logger.exception("Annotate resume failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=_matching_error_detail(exc, "PDF 이력서 첨삭 생성"),
        ) from exc
