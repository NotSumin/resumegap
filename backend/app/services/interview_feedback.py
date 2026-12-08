"""Transparent text-only practice feedback; it never estimates hiring outcomes."""

import re
from openai import OpenAI
from pydantic import BaseModel, Field
from app.config import get_openai_api_key


class ModelAnswerFeedback(BaseModel):
    star_coverage: dict[str, bool]
    role_contribution_present: bool
    measurable_result_present: bool
    job_relevance: str
    clarity: str
    suggestions: list[str] = Field(max_length=8)


def evaluate_answer(answer: str, follow_up_answer: str, question: dict) -> dict:
    combined = f"{answer} {follow_up_answer}".casefold()
    star_terms = {
        "situation": ("상황", "배경", "당시", "때는", "situation"),
        "task": ("과제", "목표", "문제", "task"),
        "action": ("행동", "조치", "해결", "담당", "기여", "action"),
        "result": ("결과", "성과", "개선", "달성", "result"),
    }
    star_coverage = {
        component: any(term in combined for term in terms)
        for component, terms in star_terms.items()
    }
    role_present = any(term in combined for term in ("내 역할", "제가", "직접", "담당", "기여"))
    measurable_present = bool(re.search(r"\d+(?:[.,]\d+)?\s*(?:%|명|건|배|원|개월|년)?", combined))
    prompt_terms = {
        token
        for token in re.findall(r"[a-z0-9+#.]+|[\uac00-\ud7a3]{2,}", question.get("prompt", "").casefold())
        if token not in {"설명", "말해", "주세요", "어떻게", "경험", "관련", "본인", "당시"}
    }
    answer_terms = set(
        re.findall(r"[a-z0-9+#.]+|[\uac00-\ud7a3]{2,}", combined)
    )
    focus_skill = question.get("focus_skill")
    relevant = bool(focus_skill and focus_skill.casefold() in combined) or bool(
        prompt_terms & answer_terms
    )
    job_relevance = "high" if relevant and focus_skill and focus_skill.casefold() in combined else "some" if relevant else "unclear"
    answer_length = len(answer.strip())
    clarity = "shorten" if answer_length > 1_500 else "expand" if answer_length < 100 else "concise"

    suggestions: list[str] = []
    if not star_coverage["situation"] or not star_coverage["task"]:
        suggestions.append("답변의 배경과 해결해야 했던 과제를 먼저 설명해 보세요.")
    if not star_coverage["action"] or not role_present:
        suggestions.append("팀의 결과와 구분해 본인이 직접 한 행동과 역할을 덧붙여 보세요.")
    if not star_coverage["result"]:
        suggestions.append("행동 뒤에 나온 결과를 구체적으로 설명해 보세요.")
    if not measurable_present:
        suggestions.append("수치나 확인 가능한 결과가 있다면 함께 제시해 보세요.")
    if clarity == "expand":
        suggestions.append("상황·행동·결과를 포함해 답변을 조금 더 구체화해 보세요.")
    elif clarity == "shorten":
        suggestions.append("핵심 행동과 결과 중심으로 답변을 줄여 보세요.")
    if job_relevance == "unclear":
        suggestions.append("질문에서 묻는 직무 역량과 답변 경험의 연결을 명확히 해 보세요.")

    return {
        "star_coverage": star_coverage,
        "role_contribution_present": role_present,
        "measurable_result_present": measurable_present,
        "job_relevance": job_relevance,
        "clarity": clarity,
        "suggestions": suggestions,
    }


def evaluate_answer_with_source(
    answer: str, follow_up_answer: str, question: dict
) -> tuple[dict, bool]:
    """Use the configured language model, with deterministic feedback as a safe fallback."""
    api_key = get_openai_api_key()
    if api_key:
        try:
            response = OpenAI(api_key=api_key).responses.parse(
                model="gpt-6-luna",
                reasoning={"effort": "low"},
                input=[
                    {"role": "system", "content": "한국어 취업 면접 연습 코치입니다. 답변의 STAR 구성, 지원자 본인의 역할, 수치 근거, 질문·직무 연관성, 간결성을 평가하세요. 제공된 답변에 없는 성과나 경력을 만들어내지 말고, 채용 합격 여부를 예측하지 마세요. 개선 제안은 실행 가능한 문장으로 최대 6개 작성하세요."},
                    {"role": "user", "content": f"질문: {question.get('prompt', '')}\n중점 역량: {question.get('focus_skill') or '지정 없음'}\n답변: {answer}\n후속 답변: {follow_up_answer}"},
                ],
                text_format=ModelAnswerFeedback,
            )
            parsed: ModelAnswerFeedback = response.output_parsed
            if parsed:
                return parsed.model_dump(), True
        except Exception:
            pass
    return evaluate_answer(answer, follow_up_answer, question), False
