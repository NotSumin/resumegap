from uuid import uuid4

from app.schemas import InterviewMode


def generate_questions(
    mode: InterviewMode,
    job: dict | None,
    resume: dict | None,
) -> list[dict[str, str | None]]:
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
