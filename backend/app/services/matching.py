from collections.abc import Iterable
import os
import re
from bs4 import BeautifulSoup
import httpx
from openai import OpenAI
from app.schemas import MatchingAnalysisResult, MatchingAnalyzeRequest

MATCHING_SYSTEM_PROMPT = """
당신은 채용공고 요구사항과 지원자 이력서를 비교해 직무 적합도를 평가하는 백엔드 분석 엔진입니다.
단순 키워드 일치 수만 세지 말고, 요구 수준과 실제 경험의 깊이·근거를 비교하세요.

규칙:
1. strengths의 resume_evidence는 이력서 원문에서 확인된 사실만 인용하세요.
2. skill_gaps의 gap_id는 "gap_1", "gap_2" 형식으로 순차 부여하세요.
3. improvement_suggestions의 target_gap_id는 반드시 skill_gaps에 존재하는 gap_id와 일치시켜야 합니다.
4. improvement_suggestions에는 단순 키워드 암기 대신 이력서 보완·프로젝트 구성·성과 서술 방향을 구체적으로 적으세요.
5. interview_seeds는 면접 질문 생성기가 바로 쓸 수 있도록 강점 검증과 갭 확인 관점을 제시하세요.
""".strip()


def _normalize(skill: str) -> str:
    return " ".join(skill.casefold().split())


def analyze_match(
    candidate_skills: Iterable[str], required_skills: Iterable[str]
) -> dict[str, int | list[str]]:
    """Compare candidate skills with job requirements and suggest skill gaps."""
    candidate_by_key = {
        _normalize(skill): skill.strip()
        for skill in candidate_skills
        if skill.strip()
    }
    required_by_key = {
        _normalize(skill): skill.strip()
        for skill in required_skills
        if skill.strip()
    }

    matched = [
        required_by_key[key]
        for key in required_by_key
        if key in candidate_by_key
    ]
    missing = [
        required_by_key[key]
        for key in required_by_key
        if key not in candidate_by_key
    ]
    score = round(len(matched) / len(required_by_key) * 100) if required_by_key else 0
    recommendations = [f"'{skill}' 역량을 보완하고 관련 경험을 이력서에 추가해 보세요." for skill in missing]

    if not required_by_key:
        recommendations.append("채용 공고에 요구 역량이 등록되면 매칭을 분석할 수 있습니다.")

    return {
        "match_score": score,
        "matched_skills": matched,
        "missing_skills": missing,
        "recommendations": recommendations,
    }


def clean_text(raw: str) -> str:
    text = re.sub(r"\r\n", "\n", raw)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


async def fetch_job_posting_from_url(url: str, timeout: float = 10.0) -> str:
    headers = {"User-Agent": "Mozilla/5.0 (compatible; JobMatcherBot/1.0)"}
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        response = await client.get(url, headers=headers)
        response.raise_for_status()
    soup = BeautifulSoup(response.text, "html.parser")
    for tag in soup(["script", "style", "noscript", "svg", "header", "footer", "nav"]):
        tag.decompose()
    extracted = clean_text(soup.get_text(separator="\n"))
    if len(extracted) < 100:
        raise ValueError("Extracted job posting content is too short or JS-rendered")
    return extracted


class MatchingService:
    def __init__(self) -> None:
        self.model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        self.timeout = float(os.getenv("REQUEST_TIMEOUT_SECONDS", "45"))

    def _get_client(self) -> OpenAI:
        api_key = os.getenv("OPENAI_API_KEY", "").strip()
        if not api_key:
            raise ValueError("OPENAI_API_KEY is not configured in environment variables")
        return OpenAI(api_key=api_key, timeout=self.timeout)

    async def prepare_job_text(self, payload: MatchingAnalyzeRequest) -> str:
        if payload.job_posting_text and payload.job_posting_text.strip():
            return clean_text(payload.job_posting_text)
        if payload.job_url and payload.job_url.strip():
            return await fetch_job_posting_from_url(payload.job_url.strip())
        raise ValueError("No valid job posting input found")

    async def analyze(self, payload: MatchingAnalyzeRequest) -> MatchingAnalysisResult:
        client = self._get_client()
        job_text = await self.prepare_job_text(payload)
        resume_text = clean_text(payload.resume_text)

        user_prompt = (
            f"[채용공고]\n{job_text[:12000]}\n\n"
            f"[이력서]\n{resume_text[:12000]}"
        )

        response = client.responses.parse(
            model=self.model,
            instructions=MATCHING_SYSTEM_PROMPT,
            input=user_prompt,
            text_format=MatchingAnalysisResult,
            temperature=0.2,
        )

        parsed = response.output_parsed
        if parsed is None:
            raise RuntimeError("OpenAI returned an empty or unparseable structured response")

        return parsed