from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from pydantic import BaseModel, Field

from app import database, guest_store
from app.auth import get_optional_user
from app.schemas import InterviewCreate, InterviewQuestion, InterviewResponse, InterviewUpdate
from app.services.interview import generate_next_question, generate_questions
from app.services.interview_feedback import evaluate_answer_with_source
from app.services.interview_followup import generate_follow_up
import logging

router = APIRouter(prefix="/interviews", tags=["interviews"])
logger = logging.getLogger(__name__)


class InterviewFeedbackRequest(BaseModel):
    question_id: str = Field(min_length=1, max_length=100)
    answer: str = Field(default="", max_length=5_000)
    follow_up_answer: str = Field(default="", max_length=5_000)


class InterviewFollowUpRequest(BaseModel):
    question_id: str = Field(min_length=1, max_length=100)
    answer: str = Field(min_length=1, max_length=5_000)


class InterviewFollowUpResponse(BaseModel):
    follow_up_prompt: str
    source: str
    notice: str


class InterviewNextQuestionResponse(BaseModel):
    question: InterviewQuestion
    source: str
    notice: str


class InterviewQuestionPreviewRequest(BaseModel):
    job_id: str = Field(min_length=1, max_length=100)
    resume_id: str = Field(min_length=1, max_length=100)
    mode: str = Field(default="competency", pattern="^(star|competency|follow_up)$")


class InterviewQuestionPreviewResponse(BaseModel):
    questions: list[InterviewQuestion]
    source: str
    notice: str


class InterviewFeedbackResponse(BaseModel):
    star_coverage: dict[str, bool]
    role_contribution_present: bool
    measurable_result_present: bool
    job_relevance: str
    clarity: str
    suggestions: list[str]
    notice: str


def _get_owned_job(job_id: str, user_id: str | None, guest_id: str) -> dict | None:
    return (
        database.get_job(job_id, user_id)
        if user_id
        else guest_store.get("jobs", guest_id, job_id)
    )


def _get_owned_resume(
    resume_id: str, user_id: str | None, guest_id: str
) -> dict | None:
    return (
        database.get_resume(resume_id, user_id)
        if user_id
        else guest_store.get("resumes", guest_id, resume_id)
    )


def _get_owned_application(
    application_id: str, user_id: str | None, guest_id: str
) -> dict | None:
    return (
        database.get_application(application_id, user_id)
        if user_id
        else guest_store.get("applications", guest_id, application_id)
    )


@router.post(
    "",
    response_model=InterviewResponse,
    status_code=status.HTTP_201_CREATED,
    summary="면접 연습 세션 생성",
)
def create_interview(
    payload: InterviewCreate,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> InterviewResponse:
    guest_id = request.state.guest_id
    user_id = user["id"] if user else None
    job_id = payload.job_id
    if payload.application_id:
        application = _get_owned_application(payload.application_id, user_id, guest_id)
        if application is None:
            logger.warning("Application not found for interview: job_id=%s resume_id=%s", job_id, resume_id)
            raise HTTPException(status_code=404, detail="지원 현황을 찾을 수 없습니다.")
        application_job_id = application.get("job_id")
        if job_id and application_job_id and job_id != application_job_id:
            raise HTTPException(status_code=422, detail="지원 현황과 공고 ID가 일치하지 않습니다.")
        job_id = job_id or application_job_id

    job = _get_owned_job(job_id, user_id, guest_id)
    if job is None:
        logger.warning("Job not found for interview: job_id=%s", job_id)
        raise HTTPException(status_code=404, detail="채용 공고를 찾을 수 없습니다.")

    resume = _get_owned_resume(payload.resume_id, user_id, guest_id)
    if resume is None:
        logger.warning("Resume not found for interview: resume_id=%s", resume_id)
        raise HTTPException(status_code=404, detail="이력서를 찾을 수 없습니다.")

    now = datetime.now(timezone.utc).isoformat()
    record = {
        "id": str(uuid4()),
        "user_id": user_id or f"guest:{guest_id}",
        "job_id": job_id,
        "resume_id": payload.resume_id,
        "application_id": payload.application_id,
        "mode": payload.mode,
        "questions": generate_questions(payload.mode, job, resume)[0][:1],
        "answers": [],
        "completed": False,
        "created_at": now,
        "updated_at": now,
    }
    if user:
        database.insert_interview(record)
    else:
        guest_store.insert("interviews", guest_id, record)
    return InterviewResponse.model_validate(record)


@router.post(
    "/question-preview",
    response_model=InterviewQuestionPreviewResponse,
    summary="저장한 공고와 이력서로 면접 질문 미리보기",
)
def preview_interview_questions(
    payload: InterviewQuestionPreviewRequest,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> InterviewQuestionPreviewResponse:
    guest_id = request.state.guest_id
    user_id = user["id"] if user else None
    job = _get_owned_job(payload.job_id, user_id, guest_id)
    resume = _get_owned_resume(payload.resume_id, user_id, guest_id)
    if job is None:
        logger.warning("Job not found for interview start: job_id=%s", job_id)
        raise HTTPException(status_code=404, detail="선택한 채용 공고를 찾을 수 없습니다.")
    if resume is None:
        logger.warning("Resume not found for interview start: resume_id=%s", resume_id)
        raise HTTPException(status_code=404, detail="선택한 이력서를 찾을 수 없습니다.")
    questions, source = generate_questions(payload.mode, job, resume)
    notice = (
        "선택한 공고와 이력서에 맞춘 질문 미리보기입니다."
        if source == "ai"
        else "저장된 공고와 이력서의 실제 내용으로 만든 질문 미리보기입니다."
    )
    return InterviewQuestionPreviewResponse(
        questions=[InterviewQuestion.model_validate(question) for question in questions],
        source=source,
        notice=notice,
    )


@router.post(
    "/{interview_id}/next-question",
    response_model=InterviewNextQuestionResponse,
    summary="저장한 면접 대화에 이어 다음 질문 생성",
)
def interview_next_question(
    interview_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> InterviewNextQuestionResponse:
    guest_id = request.state.guest_id
    user_id = user["id"] if user else None
    record = (
        database.get_interview(interview_id, user_id)
        if user_id
        else guest_store.get("interviews", guest_id, interview_id)
    )
    if record is None:
        logger.warning("Interview not found: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for feedback: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for follow-up: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for next question: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for list: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for delete: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        raise HTTPException(status_code=404, detail="면접 연습 기록을 찾을 수 없습니다.")
    job = _get_owned_job(record.get("job_id"), user_id, guest_id)
    resume = _get_owned_resume(record.get("resume_id"), user_id, guest_id)
    if job is None or resume is None:
        raise HTTPException(status_code=409, detail="연결된 공고 또는 이력서를 찾을 수 없어 다음 질문을 만들 수 없습니다.")
    question, source = generate_next_question(
        record["mode"], job, resume, record["questions"], record.get("answers", [])
    )
    updated = {
        "questions": [*record["questions"], question],
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    if user_id:
        record = database.update_interview(interview_id, user_id, updated)
    else:
        record = guest_store.update("interviews", guest_id, interview_id, updated)
    notice = (
        "저장된 공고·이력서와 지금까지의 답변을 바탕으로 AI가 다음 질문을 만들었습니다."
        if source == "ai"
        else "저장된 공고·이력서와 답변 내용을 바탕으로 다음 질문을 만들었습니다. AI 질문 생성을 사용하려면 OPENAI_API_KEY 설정을 확인해 주세요."
    )
    return InterviewNextQuestionResponse(
        question=InterviewQuestion.model_validate(question), source=source, notice=notice
    )


@router.get("", response_model=list[InterviewResponse], summary="면접 연습 목록")
def list_interviews(
    request: Request,
    application_id: str | None = Query(default=None, min_length=1),
    user: dict[str, str] | None = Depends(get_optional_user),
) -> list[InterviewResponse]:
    records = (
        database.list_interviews(user["id"])
        if user
        else guest_store.list_records("interviews", request.state.guest_id)
    )
    if application_id:
        records = [
            record
            for record in records
            if record.get("application_id") == application_id
        ]
    return [InterviewResponse.model_validate(record) for record in records]


@router.get("/{interview_id}", response_model=InterviewResponse, summary="면접 연습 조회")
def get_interview(
    interview_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> InterviewResponse:
    record = (
        database.get_interview(interview_id, user["id"])
        if user
        else guest_store.get("interviews", request.state.guest_id, interview_id)
    )
    if record is None:
        logger.warning("Interview not found: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for feedback: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for follow-up: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for next question: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for list: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for delete: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        raise HTTPException(status_code=404, detail="면접 연습 기록을 찾을 수 없습니다.")
    return InterviewResponse.model_validate(record)


@router.post(
    "/{interview_id}/follow-up",
    response_model=InterviewFollowUpResponse,
    summary="답변에 맞춘 면접 꼬리 질문 생성",
)
def interview_follow_up(
    interview_id: str,
    payload: InterviewFollowUpRequest,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> InterviewFollowUpResponse:
    record = (
        database.get_interview(interview_id, user["id"])
        if user
        else guest_store.get("interviews", request.state.guest_id, interview_id)
    )
    if record is None:
        logger.warning("Interview not found: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for feedback: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for follow-up: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for next question: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for list: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for delete: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        raise HTTPException(status_code=404, detail="면접 연습 기록을 찾을 수 없습니다.")
    question = next(
        (item for item in record["questions"] if item["id"] == payload.question_id),
        None,
    )
    if question is None:
        logger.warning("Interview question not found: interview_id=%s question_id=%s", interview_id, question_id)
        logger.warning("Interview question not found for next: interview_id=%s question_id=%s", interview_id, question_id)
        raise HTTPException(status_code=404, detail="면접 질문을 찾을 수 없습니다.")
    prompt, source = generate_follow_up(record["mode"], question, payload.answer)
    notice = (
        "AI가 실제 답변을 바탕으로 만든 후속 질문입니다."
        if source == "ai"
        else "기본 답변 기준으로 만든 후속 질문입니다. OPENAI_API_KEY를 설정하면 답변 문맥에 맞춘 AI 질문을 사용합니다."
    )
    return InterviewFollowUpResponse(
        follow_up_prompt=prompt,
        source=source,
        notice=notice,
    )


@router.post("/{interview_id}/feedback", response_model=InterviewFeedbackResponse, summary="면접 답변 피드백")
def interview_feedback(
    interview_id: str,
    payload: InterviewFeedbackRequest,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> InterviewFeedbackResponse:
    record = (
        database.get_interview(interview_id, user["id"])
        if user
        else guest_store.get("interviews", request.state.guest_id, interview_id)
    )
    if record is None:
        logger.warning("Interview not found: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for feedback: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for follow-up: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for next question: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for list: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for delete: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        raise HTTPException(status_code=404, detail="면접 연습 기록을 찾을 수 없습니다.")
    question = next((item for item in record["questions"] if item["id"] == payload.question_id), None)
    if question is None:
        logger.warning("Interview question not found: interview_id=%s question_id=%s", interview_id, question_id)
        logger.warning("Interview question not found for next: interview_id=%s question_id=%s", interview_id, question_id)
        raise HTTPException(status_code=404, detail="면접 질문을 찾을 수 없습니다.")
    result, used_ai = evaluate_answer_with_source(payload.answer, payload.follow_up_answer, question)
    notice = (
        "AI 코칭 제안입니다. 연습 참고용이며 채용 결과를 예측하지 않습니다."
        if used_ai
        else "기본 답변 구성 기준에 따른 피드백입니다. OPENAI_API_KEY가 설정되면 AI 코칭을 사용합니다. 채용 결과를 예측하지 않습니다."
    )
    return InterviewFeedbackResponse(**result, notice=notice)


@router.patch(
    "/{interview_id}",
    response_model=InterviewResponse,
    summary="면접 답변 및 완료 상태 저장",
)
def update_interview(
    interview_id: str,
    payload: InterviewUpdate,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> InterviewResponse:
    guest_id = request.state.guest_id
    record = (
        database.get_interview(interview_id, user["id"])
        if user
        else guest_store.get("interviews", guest_id, interview_id)
    )
    if record is None:
        logger.warning("Interview not found: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for feedback: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for follow-up: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for next question: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for list: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for delete: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        raise HTTPException(status_code=404, detail="면접 연습 기록을 찾을 수 없습니다.")
    changes = {"updated_at": datetime.now(timezone.utc).isoformat()}
    if payload.answers is not None:
        known_ids = {question["id"] for question in record["questions"]}
        if any(answer.question_id not in known_ids for answer in payload.answers):
            raise HTTPException(status_code=422, detail="세션에 없는 질문 ID가 포함되어 있습니다.")
        changes["answers"] = [answer.model_dump() for answer in payload.answers]
    if payload.completed is not None:
        if payload.completed:
            question_ids = {str(question.get("id", "")) for question in record.get("questions", [])}
            answered_ids = {
                str(answer.get("question_id", ""))
                for answer in record.get("answers", [])
                if str(answer.get("answer", "")).strip()
            }
            if not question_ids or not question_ids.issubset(answered_ids):
                raise HTTPException(
                    status_code=422,
                    detail="모든 질문에 답한 뒤 면접을 종료할 수 있습니다.",
                )
        changes["completed"] = payload.completed
    updated = (
        database.update_interview(interview_id, user["id"], changes)
        if user
        else guest_store.update("interviews", guest_id, interview_id, changes)
    )
    return InterviewResponse.model_validate(updated)


@router.delete("/{interview_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_interview(
    interview_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> Response:
    deleted = (
        database.delete_interview(interview_id, user["id"])
        if user
        else guest_store.delete("interviews", request.state.guest_id, interview_id)
    )
    if not deleted:
        logger.warning("Interview not found: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for feedback: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for follow-up: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for next question: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for list: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        logger.warning("Interview not found for delete: interview_id=%s user=%s", interview_id, user["id"] if user else "guest")
        raise HTTPException(status_code=404, detail="면접 연습 기록을 찾을 수 없습니다.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
