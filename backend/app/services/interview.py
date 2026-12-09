from uuid import uuid4
import re

from openai import OpenAI
from pydantic import BaseModel, Field

from app.config import get_openai_api_key
from app.schemas import InterviewMode


class GeneratedQuestion(BaseModel):
    prompt: str = Field(min_length=8, max_length=500)
    focus_skill: str | None = Field(default=None, max_length=100)
    follow_up_prompt: str = Field(min_length=8, max_length=500)


class GeneratedQuestionSet(BaseModel):
    questions: list[GeneratedQuestion] = Field(min_length=1, max_length=6)


def _redact_resume_contacts(text: str) -> str:
    text = re.sub(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", "[이메일]", text)
    text = re.sub(r"\b\d{2,3}[- ]\d{3,4}[- ]\d{4}\b", "[연락처]", text)
    text = re.sub(r"\b\d{6}[- ]?[1-4]\d{6}\b", "[식별번호]", text)
    text = re.sub(r"(?:https?://|www\.)\S+|github\.com/\S+", "[링크]", text, flags=re.IGNORECASE)
    return text


def _build_context(job: dict | None, resume: dict | None) -> tuple[str, str]:
    job_context = "등록된 공고 없음"
    if job:
        description = job.get("description") or job.get("content") or ""
        job_context = (
            f"직무: {job.get('title', '')}\n분야: {job.get('job_field', '')}\n"
            f"필수 역량: {', '.join(job.get('required_skills') or [])}\n"
            f"주요 업무: {description[:1800]}"
        )

    resume_context = "등록된 이력서 없음"
    if resume:
        sections = resume.get("sections") or {}
        experience = sections.get("experience") or []
        projects = sections.get("projects") or []
        highlights = [
            f"경력: {item.get('role', '')} / {(item.get('description') or '')[:300]}"
            for item in experience[:3]
        ] + [
            f"프로젝트: {item.get('name', '')} / {(item.get('personal_contribution') or item.get('description') or '')[:300]}"
            for item in projects[:3]
        ]
        original_text = _redact_resume_contacts(resume.get("content") or "")
        details = (
            "\n이력서 원문 발췌: " + original_text[:2_500]
            if original_text and not highlights
            else ""
        )
        resume_context = (
            f"희망 직무: {resume.get('headline', '')}\n"
            f"요약: {(resume.get('summary') or '')[:1000]}\n"
            f"기술: {', '.join(resume.get('skills') or [])}\n"
            + "\n".join(highlights)
            + details
        )
    return job_context, resume_context


def generate_questions(
    mode: InterviewMode,
    job: dict | None,
    resume: dict | None,
) -> tuple[list[dict[str, str | None]], str]:
    job_context, resume_context = _build_context(job, resume)
    api_key = get_openai_api_key()
    if api_key:
        try:
            response = OpenAI(api_key=api_key).responses.parse(
                model="gpt-6-luna",
                reasoning={"effort": "low"},
                input=[
                    {
                        "role": "system",
                        "content": (
                            "한국어 실전 면접관입니다. 공고와 이력서에 적힌 사실만 활용해 서로 다른 질문 5개를 만드세요. "
                            "첫 질문은 직무 동기, 중간 질문은 구체적인 경험과 역량, 마지막 질문은 판단이나 학습 계획을 다룹니다. "
                            "후속 질문은 지원자의 직접 역할과 확인 가능한 결과를 점검하는 자연스러운 한 문장으로 작성하세요. "
                            "이력서에 없는 경험을 전제로 하지 말고 합격 여부를 예측하지 마세요."
                        ),
                    },
                    {
                        "role": "user",
                        "content": f"면접 유형: {mode}\n공고 정보:\n{job_context}\n지원자 정보:\n{resume_context}",
                    },
                ],
                text_format=GeneratedQuestionSet,
            )
            generated: GeneratedQuestionSet = response.output_parsed
            if generated and generated.questions:
                return (
                    [
                        {"id": str(uuid4()), **question.model_dump()}
                        for question in generated.questions[:5]
                    ],
                    "ai",
                )
        except Exception:
            # Keep practice available if the model provider is temporarily unavailable.
            pass

    questions: list[dict[str, str | None]] = []

    def add(prompt: str, focus_skill: str | None = None, follow_up: str | None = None) -> None:
        questions.append(
            {
                "id": str(uuid4()),
                "prompt": prompt,
                "focus_skill": focus_skill,
                "follow_up_prompt": follow_up or "그 과정에서 본인이 직접 맡은 역할과 결과를 확인할 수 있는 근거를 설명해 주세요.",
            }
        )

    job_title = job.get("title") if job else "지원한 직무"
    add(
        f"{job_title}에 지원한 이유와, 본인의 경험 중 이 직무에 가장 잘 맞는 사례를 설명해 주세요.",
        job_title,
        "그 경험에서 본인이 직접 한 일과 팀의 역할을 어떻게 구분할 수 있나요?",
    )

    required_skills = (job.get("required_skills") or []) if job else []
    candidate_skills = {
        skill.casefold() for skill in ((resume.get("skills") or []) if resume else [])
    }
    for skill in required_skills[:2]:
        if mode == "star":
            prompt = f"'{skill}'을 활용해 문제를 해결한 경험을 상황, 과제, 행동, 결과 순서로 설명해 주세요."
        elif mode == "follow_up":
            prompt = f"'{skill}' 경험을 더 쌓기 위해 어떤 계획을 세웠고, 실행 결과를 어떻게 확인할 건가요?"
        else:
            prompt = f"'{skill}' 역량을 활용한 경험과 그 결과를 설명해 주세요."
        if resume and skill.casefold() not in candidate_skills:
            prompt = f"공고에서 요구하는 '{skill}' 역량을 보완하기 위해 어떤 학습과 실무 적용 계획을 세우고 있나요?"
        add(prompt, skill)

    sections = (resume.get("sections") or {}) if resume else {}
    projects = sections.get("projects") or []
    experiences = sections.get("experience") or []
    example = (projects or experiences or [None])[0]
    example_title = (
        (example or {}).get("name")
        or (example or {}).get("role")
        or "가장 의미 있었던 경험"
    )
    if example_title == "가장 의미 있었던 경험" and resume:
        content_lines = (resume.get("content") or "").splitlines()
        experience_lines = [
            line.strip()
            for line in content_lines
            if any(term in line for term in ("챗봇", "프로젝트", "서비스", "구축", "개발"))
            and not any(term in line for term in ("연락처", "이메일", "주소", "생년월일"))
        ]
        if experience_lines:
            example_title = experience_lines[0][:100]
    add(
        f"{example_title}에서 예상과 다르게 진행된 문제를 어떻게 해결했나요? 판단 근거와 결과를 중심으로 말씀해 주세요.",
        follow_up="결과가 기대와 달랐다면, 무엇을 바꾸고 다음에는 어떻게 하시겠어요?",
    )
    add(
        "동료와 의견이 달랐던 상황에서 어떻게 합의점을 찾았나요? 본인의 행동과 이후 변화를 알려 주세요.",
        follow_up="상대방의 의견을 반영해 실제로 달라진 결정이나 결과가 있었나요?",
    )
    if mode == "follow_up":
        missing = [skill for skill in required_skills if skill.casefold() not in candidate_skills]
        focus = missing[0] if missing else (required_skills[0] if required_skills else None)
        prompt = (
            f"'{focus}' 역량을 보완하기 위한 학습·실행 계획과 확인 가능한 진척 기준을 설명해 주세요."
            if focus
            else "희망 직무에 필요한 역량 중 현재 보완 중인 한 가지와 구체적인 실행 계획을 설명해 주세요."
        )
    else:
        focus = job_title
        prompt = f"입사 후 {job_title} 업무에서 먼저 기여하고 싶은 과제는 무엇이며, 그렇게 생각한 근거는 무엇인가요?"
    add(prompt, focus)
    return questions[:5], "rules"


def generate_next_question(
    mode: InterviewMode,
    job: dict,
    resume: dict,
    previous_questions: list[dict],
    answers: list[dict],
) -> tuple[dict[str, str | None], str]:
    """Create one continuing question from the same saved job and resume."""
    job_context, resume_context = _build_context(job, resume)
    history = []
    answer_by_id = {answer.get("question_id"): answer for answer in answers}
    for question in previous_questions[-8:]:
        answer = answer_by_id.get(question.get("id"), {})
        history.append(
            f"질문: {question.get('prompt', '')}\n답변: {answer.get('answer', '')}\n"
            f"꼬리 답변: {answer.get('follow_up_answer', '')}"
        )
    api_key = get_openai_api_key()
    if api_key:
        try:
            response = OpenAI(api_key=api_key).responses.parse(
                model="gpt-6-luna",
                reasoning={"effort": "low"},
                input=[
                    {
                        "role": "system",
                        "content": (
                            "한국어 실전 면접관입니다. 실제 공고·이력서와 면접 대화에 근거해 다음 질문 한 개를 만드세요. "
                            "직전 답변을 이어 묻거나 아직 다루지 않은 공고 요건·이력서 경험을 사용하세요. "
                            "이미 한 질문을 반복하지 말고, 없는 경력이나 결과를 가정하지 마세요. "
                            "면접은 사용자가 끝낼 때까지 이어지므로 종결 질문은 하지 마세요."
                        ),
                    },
                    {
                        "role": "user",
                        "content": (
                            f"면접 유형: {mode}\n공고:\n{job_context}\n이력서:\n{resume_context}\n"
                            f"최근 대화:\n{'\n---\n'.join(history[-5:])}"
                        ),
                    },
                ],
                text_format=GeneratedQuestion,
            )
            parsed: GeneratedQuestion | None = response.output_parsed
            if parsed:
                return {"id": str(uuid4()), **parsed.model_dump()}, "ai"
        except Exception:
            pass

    required = job.get("required_skills") or []
    resume_skills = resume.get("skills") or []
    focus_pool = list(dict.fromkeys(required + resume_skills))
    covered_focus = {item.get("focus_skill") for item in previous_questions}
    focus = next((item for item in focus_pool if item not in covered_focus), None)
    if not focus:
        focus = focus_pool[(len(previous_questions) - 1) % len(focus_pool)] if focus_pool else job.get("title", "지원 직무")
    prior_answer = next(
        (answer for answer in reversed(answers) if answer.get("answer")),
        None,
    )
    answer = (prior_answer or {}).get("answer", "").strip()
    mode_prompts = {
        "competency": (
            f"방금 답변에서 언급한 경험을 {focus} 관점에서 다시 살펴보겠습니다. 당시 고려한 대안과 선택 기준은 무엇이었나요?",
            f"{focus}를 실제 서비스에 적용할 때 예상되는 실패 상황은 무엇이고, 어떻게 감지하고 대응하시겠어요?",
            f"이력서의 경험에서 {focus}를 적용한 부분을 본인의 역할과 검증 방법 중심으로 설명해 주세요.",
        ),
        "follow_up": (
            f"{focus}를 보완하거나 더 깊게 익히기 위해 이번 주에 실행할 일과 완료 기준을 구체적으로 정해 보세요.",
            f"계획한 {focus} 학습을 실제 프로젝트에 적용한다면 어떤 작은 결과물로 진행 상황을 확인하시겠어요?",
            f"{focus} 역량을 키우는 과정에서 막힐 수 있는 점과 이를 해결할 방법은 무엇인가요?",
        ),
        "star": (
            f"방금 말씀하신 경험에서 당시 상황과 해결해야 했던 과제를 더 구체적으로 설명해 주세요.",
            f"그 상황에서 본인이 직접 한 행동과 그렇게 판단한 이유는 무엇이었나요?",
            f"그 행동 뒤에 확인한 결과와, 본인의 기여를 보여 주는 근거는 무엇인가요?",
        ),
    }
    prompts = mode_prompts.get(mode, mode_prompts["competency"])
    prompt = prompts[(len(previous_questions) - 1) % len(prompts)]
    if answer and mode == "competency":
        extracted = answer[:48].rstrip(" .,!?。！？")
        prompt = f"'{extracted}'라고 하셨는데, 그 답변을 {focus} 관점에서 구체화하면 어떤 근거와 선택 기준을 제시할 수 있나요?"
    question = GeneratedQuestion(
        prompt=prompt,
        focus_skill=str(focus)[:100] if focus else None,
        follow_up_prompt="말씀하신 내용에서 본인이 직접 한 행동이나 확인 가능한 결과를 한 가지 더 들려주시겠어요?",
    )
    return {"id": str(uuid4()), **question.model_dump()}, "rules"
