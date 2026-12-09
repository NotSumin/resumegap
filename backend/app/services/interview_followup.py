"""Answer-aware follow-up questions for interview practice."""

import re
from typing import Literal

from openai import OpenAI
from pydantic import BaseModel, Field

from app.config import get_openai_api_key
from app.schemas import InterviewMode


class FollowUpQuestion(BaseModel):
    prompt: str = Field(min_length=8, max_length=500)


def _rule_follow_up(mode: InterviewMode, answer: str, question: dict) -> str:
    text = answer.casefold()
    role_present = any(term in text for term in ("제가", "직접", "담당", "기여", "맡았"))
    has_measure = bool(re.search(r"\d+(?:[.,]\d+)?\s*(?:%|명|건|배|원|개월|년)?", text))
    focus = question.get("focus_skill")

    if mode == "star":
        indicators = {
            "상황": ("상황", "배경", "당시", "때는"),
            "과제": ("과제", "목표", "문제", "해야 했"),
            "행동": ("행동", "제가", "직접", "담당", "기여", "해결"),
            "결과": ("결과", "성과", "개선", "달성"),
        }
        missing = next(
            (label for label, terms in indicators.items() if not any(term in text for term in terms)),
            None,
        )
        if missing:
            return f"말씀하신 경험에서 {missing} 부분을 조금 더 구체적으로 설명해 주실 수 있나요?"
    if mode == "follow_up":
        if not any(term in text for term in ("계획", "학습", "실습", "공부", "프로젝트", "적용")):
            return f"{focus or '이 역량'}을 보완하기 위해 실제로 실행할 첫 단계는 무엇인가요?"
        return "계획이 효과가 있었는지 확인할 기준과 기간을 어떻게 정하시겠어요?"
    if not role_present:
        return "여러 분이 함께한 일이라면, 그중 본인이 직접 결정하고 실행한 부분은 무엇이었나요?"
    if not has_measure:
        return "그 행동의 결과를 확인할 수 있는 수치나 구체적인 변화가 있었나요?"
    if mode == "competency":
        return f"{focus or '그 직무 역량'}을 적용할 때 고려한 대안과 그 방법을 선택한 이유는 무엇인가요?"
    return "그 경험을 다시 한다면 무엇을 다르게 하겠으며, 그 이유는 무엇인가요?"


def generate_follow_up(
    mode: InterviewMode,
    question: dict,
    answer: str,
) -> tuple[str, Literal["ai", "rules"]]:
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
                            "당신은 한국어 실전 면접관입니다. 지원자의 방금 답변을 읽고 그 내용에 직접 이어지는 꼬리 질문을 한 개만 만드세요. "
                            "답변에 없는 사실이나 성과를 가정하지 마세요. 합격 가능성을 평가하지 마세요. "
                            "직무 기술 면접은 기술 선택·문제 해결 근거, 역량 갭 면접은 현실적인 학습·실행 기준, "
                            "인성 STAR 면접은 빠진 상황·과제·행동·결과 또는 본인 기여를 확인하세요. "
                            "앞에서 이미 충분히 답한 내용은 되묻지 말고, 짧고 구체적인 자연스러운 질문을 작성하세요."
                        ),
                    },
                    {
                        "role": "user",
                        "content": (
                            f"면접 유형: {mode}\n질문: {question.get('prompt', '')}\n"
                            f"중점 역량: {question.get('focus_skill') or '공고·이력서 기반'}\n지원자 답변: {answer}"
                        ),
                    },
                ],
                text_format=FollowUpQuestion,
            )
            parsed: FollowUpQuestion | None = response.output_parsed
            if parsed:
                return parsed.prompt, "ai"
        except Exception:
            pass
    return _rule_follow_up(mode, answer, question), "rules"
