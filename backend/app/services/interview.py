from uuid import uuid4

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


def generate_questions(
    mode: InterviewMode,
    job: dict | None,
    resume: dict | None,
) -> list[dict[str, str | None]]:
    api_key = get_openai_api_key()
    if api_key:
        try:
            response = OpenAI(api_key=api_key).responses.parse(
                model="gpt-6-luna",
                reasoning={"effort": "low"},
                input=[
                    {"role": "system", "content": "한국 취업 면접 질문을 생성하세요. 이력서와 공고의 사실만 활용하고, 합격 여부를 예측하지 마세요. 질문은 구체적인 경험을 묻고 후속 질문은 지원자의 직접 역할과 확인 가능한 결과를 점검해야 합니다. 질문은 최대 5개로 생성합니다."},
                    {"role": "user", "content": f"모드: {mode}\n공고: {job or '없음'}\n이력서: {resume or '없음'}"},
                ],
                text_format=GeneratedQuestionSet,
            )
            generated: GeneratedQuestionSet = response.output_parsed
            if generated and generated.questions:
                return [
                    {"id": str(uuid4()), **question.model_dump()}
                    for question in generated.questions[:5]
                ]
        except Exception:
            # Keep interview practice usable if the model provider is temporarily unavailable.
            pass

    questions: list[dict[str, str | None]] = []

    def add(prompt: str, focus_skill: str | None = None) -> None:
        questions.append(
            {
                "id": str(uuid4()),
                "prompt": prompt,
                "focus_skill": focus_skill,
                "follow_up_prompt": "당시 본인이 직접 맡은 역할과 결과를 확인할 수 있는 근거는 무엇인가요?",
            }
        )

    job_title = job["title"] if job else "지원한 직무"
    add(f"{job_title} 직무에 지원한 이유와 관련 경험을 설명해 주세요.")

    required_skills = job["required_skills"] if job else []
    candidate_skills = {
        skill.casefold() for skill in (resume["skills"] if resume else [])
    }
    for skill in required_skills[:5]:
        if mode == "star":
            prompt = f"'{skill}'을 활용해 문제를 해결한 경험을 상황, 과제, 행동, 결과 순서로 말해 주세요."
        elif mode == "follow_up":
            prompt = f"'{skill}' 관련 경험에서 본인이 맡은 역할과 결과를 구체적으로 설명해 주세요."
        else:
            prompt = f"'{skill}' 역량을 {job_title} 업무에 어떻게 활용할 수 있나요? 실제 경험을 들어 답해 주세요."
        if resume and skill.casefold() not in candidate_skills:
            prompt = f"'{skill}' 경험을 보완하기 위해 어떤 학습과 실무 적용 계획을 세우고 있나요?"
        add(prompt, skill)

    if not required_skills:
        add("가장 큰 성과를 낸 경험에서 본인의 기여와 결과를 설명해 주세요.")
    return questions
