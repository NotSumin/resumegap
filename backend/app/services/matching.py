from collections.abc import Iterable
import os
import re
from bs4 import BeautifulSoup
import httpx
from openai import OpenAI
from app.config import get_openai_api_key
from app.schemas import (
    CoverLetterAnchor,
    CoverLetterAnalysisResult,
    CoverLetterAnalyzeRequest,
    MatchingAnalysisResult,
    MatchingAnalyzeRequest,
)

RESUME_WRITING_TIPS = """
[이력서 작성 기준 - 평가와 피드백에 함께 적용하세요]
인적사항: 사진은 넣지 말고 성명·생년월일·연락처·이메일·주소를 표기하세요. 주민등록번호는 저장하지 말고, 이미 들어온 경우 뒷자리 7자를 별표(*)로 가리세요.
학력사항: 최신 학력부터 역순(최근→오래된 순)으로 나열하고 고등학교 졸업 이상만 기재하며, 재학 기간은 '00년 00개월' 형식으로 표기하세요.
경력사항: 최신 경력부터 역순으로 '00년 00개월' 형식으로 표기하고, 직무와 무관한 단기 아르바이트는 제외하세요. 신입 지원자는 인턴십과 주요 프로젝트 활동을 정규 경력처럼 상세히 기술했는지 확인하세요.
자격증: 취득일이 아닌 직무 관련성 순서로 나열하고 각 자격증의 취득일과 발급기관을 포함하세요. 어학 시험 성적과 운전면허는 보유 시 반드시 포함하세요.
프로그램 활용 능력: 학습 순서가 아닌 직무 관련성 순서로 나열하고 숙련도(상/중/하 등)를 표기하세요.
기타 사항: 병역 사항, 이수한 교육·훈련 과정, 활동(봉사·대회·사이드 프로젝트 등)을 포함했는지 확인하세요.
작성 오류 지적 사항:
- 주민등록번호 뒷자리가 별표로 가려지지 않았으면 마스킹을 권고하세요.
- 오탈자(예: '고등학교'에서 마지막 글자가 누락된 '고등학')와 맞춤법 오류가 있으면 지적하세요.
- 학력·병역·경력·자격증 표 전반에서 기간 표기 형식이 섞여 있으면(예: 한 행은 '년·월' 병기, 다른 행은 'YY.MM', 또 다른 행은 'YY.MM.DD') 하나의 통일된 형식으로 바꾸라고 지적하세요.
- 표 셀 높이가 달라 정렬이 맞지 않으면 높이를 통일하도록 권고하세요.
단, 셀 높이는 시각 정보가 제공될 때만 지적하고, 텍스트만 제공된 경우 확인되지 않은 항목을 언급하지 마세요.
""".strip()

MATCHING_SYSTEM_PROMPT = """
당신은 채용공고 요구사항과 지원자 이력서를 비교해 직무 적합도를 평가하는 백엔드 분석 엔진입니다.
단순 키워드 일치 수만 세지 말고, 요구 수준과 실제 경험의 깊이·근거를 비교하세요.

규칙:
1. strengths의 resume_evidence는 이력서 원문에서 확인된 사실만 인용하세요.
2. skill_gaps의 gap_id는 "gap_1", "gap_2" 형식으로 순차 부여하세요.
3. improvement_suggestions의 target_gap_id는 반드시 skill_gaps에 존재하는 gap_id와 일치시켜야 합니다.
4. improvement_suggestions에는 단순 키워드 암기 대신 이력서 보완·프로젝트 구성·성과 서술 방향을 구체적으로 적으세요.
5. interview_seeds는 면접 질문 생성기가 바로 쓸 수 있도록 강점 검증과 갭 확인 관점을 제시하세요.
6. 평가·개선 제안 작성 시 아래 이력서 작성 기준 위반(기간 표기 불일치, 주민등록번호 노출, 자격증 취득일·발급기관 누락, 무관한 단기 아르바이트 기재 등 확인 가능한 항목)은 관련 improvement_suggestions에 함께 언급하세요. 단, 확인되지 않은 사진·표 높이는 언급하지 마세요.
7. 지원자 희망 조건이 제공되면 공고에서 확인되는 연봉·복지·기업 정보와 비교해 요약에 반영하세요. 지원자 희망 조건을 채용 필수 요건으로 바꾸거나 공고에 없는 처우·평판을 추측하지 마세요.
""".strip() + "\n\n" + RESUME_WRITING_TIPS

COVER_LETTER_SYSTEM_PROMPT = """
당신은 채용공고에 맞춰 자기소개서를 개선하는 전문 코치입니다.

규칙:
1. 채용공고의 실제 요구사항과 자기소개서의 구체적인 경험·근거를 연결해 평가하세요.
2. overall_feedback에는 지원 직무 적합도와 가장 중요한 개선 방향을 간결하게 작성하세요.
3. strengths에는 자기소개서에서 확인되는 강점만 작성하고, strength_pins에는 강점을 보여주는 문장마다 anchor_id, target_quote, 구체적인 feedback을 작성하세요.
4. improvements마다 제공된 [자소서 문장 anchor 목록]에서 가장 관련 있는 anchor_id를 정확히 선택하고, target_quote에 해당 문장의 일부를 원문 그대로 복사하세요.
5. improvements에는 section_title, 연결되는 job_requirement, 구체적인 feedback, suggested_revision을 작성하세요. 누락된 경험·역량은 note_type='add', 기존 문장의 구체성·성과 보완은 'improve'로 표시하세요.
6. suggested_revision은 원문의 사실과 의미를 유지해야 합니다. 수치·성과·경험을 지어내거나 과장하지 마세요.
7. 근거가 부족하면 사실을 만들지 말고 어떤 사실이나 수치를 보강해야 하는지 안내하세요.
8. 모든 피드백은 자연스러운 한국어로 작성하세요.
9. 지원자 희망 조건이 제공되면 공고에서 확인되는 연봉·복지·기업 정보와 지원자의 희망을 비교해 overall_feedback에 반영하세요. 확인되지 않은 처우나 기업 평판은 추측하지 마세요.
""".strip()


def _normalize(skill: str) -> str:
    return " ".join(skill.casefold().split())


def _strip_skill_level(skill: str) -> str:
    return re.sub(r"\s*\((?:상|중|하)\)\s*$", "", skill).strip()


def _collect_text(value: object) -> list[str]:
    if isinstance(value, str):
        return [value] if value else []
    if isinstance(value, dict):
        return [text for child in value.values() for text in _collect_text(child)]
    if isinstance(value, list):
        return [text for child in value for text in _collect_text(child)]
    return []


def _resume_text(resume: dict) -> str:
    parts = [
        resume.get("name", ""),
        resume.get("headline", ""),
        resume.get("summary", ""),
        resume.get("content", ""),
        *resume.get("skills", []),
        *_collect_text(resume.get("sections", {})),
    ]
    return _normalize(" ".join(part for part in parts if isinstance(part, str)))

def _contains_skill(skill: str, candidate_skills: set[str], candidate_text: str) -> bool:
    normalized = _normalize(_strip_skill_level(skill))
    if not normalized:
        return False
    if normalized in candidate_skills:
        return True
    if not re.search(r"[a-z0-9]", normalized):
        return normalized in candidate_text
    return re.search(
        rf"(?<![a-z0-9]){re.escape(normalized)}(?![a-z0-9])",
        candidate_text,
    ) is not None


def analyze_match(
    candidate_skills: Iterable[str],
    required_skills: Iterable[str],
    candidate_text: str = "",
    additional_requirements: Iterable[str] = (),
) -> dict[str, int | list[str]]:
    """Compare candidate skills with job requirements and suggest skill gaps."""
    candidate_by_key = {
        _normalize(_strip_skill_level(skill)): skill.strip()
        for skill in candidate_skills
        if skill.strip()
    }
    required_by_key = {
        _normalize(skill): skill.strip()
        for skill in required_skills
        if skill.strip()
    }
    candidate_keys = set(candidate_by_key)
    normalized_candidate_text = _normalize(candidate_text)

    matched = [
        required_by_key[key]
        for key in required_by_key
        if _contains_skill(key, candidate_keys, normalized_candidate_text)
    ]
    missing = [
        required_by_key[key]
        for key in required_by_key
        if not _contains_skill(key, candidate_keys, normalized_candidate_text)
    ]
    score = round(len(matched) / len(required_by_key) * 100) if required_by_key else 0
    recommendations = [f"'{skill}' 역량을 보완하고 관련 경험을 이력서에 추가해 보세요." for skill in missing]

    if not required_by_key and not any(str(item).strip() for item in additional_requirements):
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
        self.model = os.getenv("OPENAI_MODEL", "gpt-6-luna")
        self.timeout = float(os.getenv("REQUEST_TIMEOUT_SECONDS", "45"))

    def _get_client(self) -> OpenAI:
        api_key = get_openai_api_key()
        if not api_key:
            raise ValueError("OPENAI_API_KEY is unavailable or invalid in the configured environment")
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
        candidate_preferences = clean_text(payload.candidate_preferences)

        user_prompt = (
            f"[채용공고]\n{job_text[:12000]}\n\n"
            f"[이력서]\n{resume_text[:12000]}"
            + (f"\n\n[지원자 희망 조건]\n{candidate_preferences[:3000]}" if candidate_preferences else "")
        )

        response = client.responses.parse(
            model=self.model,
            reasoning={"effort": "low"},
            instructions=MATCHING_SYSTEM_PROMPT,
            input=user_prompt,
            text_format=MatchingAnalysisResult,
        )

        parsed = response.output_parsed
        if parsed is None:
            raise RuntimeError("OpenAI returned an empty or unparseable structured response")

        return parsed

    def analyze_cover_letter(
        self, payload: CoverLetterAnalyzeRequest
    ) -> CoverLetterAnalysisResult:
        client = self._get_client()
        job_text = clean_text(payload.job_text)
        cover_letter_text = clean_text(payload.cover_letter_text)
        candidate_preferences = clean_text(payload.candidate_preferences)
        if not job_text or not cover_letter_text:
            raise ValueError("채용 공고와 자소서 내용을 모두 입력해 주세요.")

        anchors = payload.anchors or [
            CoverLetterAnchor(anchor_id=1, text=cover_letter_text[:1_200])
        ]
        anchor_lines = "\n".join(
            f"- [anchor_id={anchor.anchor_id}] {anchor.text}"
            for anchor in anchors
        )
        response = client.responses.parse(
            model=self.model,
            reasoning={"effort": "low"},
            instructions=COVER_LETTER_SYSTEM_PROMPT,
            input=(
                f"[채용 공고]\n{job_text[:12000]}\n\n"
                f"[자소서]\n{cover_letter_text[:12000]}\n\n"
                f"[자소서 문장 anchor 목록]\n{anchor_lines}"
                + (f"\n\n[지원자 희망 조건]\n{candidate_preferences[:3000]}" if candidate_preferences else "")
            ),
            text_format=CoverLetterAnalysisResult,
        )

        parsed = response.output_parsed
        if parsed is None:
            raise RuntimeError("OpenAI returned an empty or unparseable structured response")

        return parsed


def build_evidence(
    resume: dict,
    job: dict,
    matched_skills: Iterable[str],
) -> list[dict[str, str]]:
    """Attach each matched skill to text in the resume and the related requirement."""

    sections = resume.get("sections") or {}
    evidence: list[dict[str, str]] = []

    def contains_skill(text: str, skill: str) -> bool:
        return _contains_skill(skill, set(), _normalize(text))

    def snippet(text: str, skill: str) -> str:
        match = re.search(re.escape(skill), text, flags=re.IGNORECASE)
        if match is None:
            return text[:240]
        start = max(0, match.start() - 100)
        end = min(len(text), match.end() + 140)
        return ("…" if start else "") + text[start:end] + ("…" if end < len(text) else "")

    def strings(value: object) -> Iterable[str]:
        if isinstance(value, str):
            yield value
        elif isinstance(value, dict):
            for child in value.values():
                yield from strings(child)
        elif isinstance(value, list):
            for child in value:
                yield from strings(child)

    qualifications = [
        *job.get("required_qualifications", []),
        *job.get("preferred_qualifications", []),
    ]
    for skill in matched_skills:
        source_section = "skills"
        resume_evidence = f"이력서 추출 기술 목록에 '{skill}'이 등록되어 있습니다."
        for section_name, entries in sections.items():
            found = next(
                (text for entry in entries for text in strings(entry) if contains_skill(text, skill)),
                None,
            )
            if found:
                source_section = section_name
                resume_evidence = snippet(found, skill)
                break

        if source_section == "skills":
            content = resume.get("content", "")
            if isinstance(content, str) and contains_skill(content, skill):
                source_section = "content"
                resume_evidence = snippet(content, skill)

        requirement = next(
            (item for item in qualifications if contains_skill(item, skill)),
            skill,
        )
        evidence.append(
            {
                "skill": skill,
                "source_section": source_section,
                "resume_evidence": resume_evidence,
                "job_requirement": requirement,
            }
        )
    return evidence


def analyze_requirements(resume: dict, job: dict) -> tuple[list[dict], list[str]]:
    """Compare explicit skills and qualification text, and flag claims needing review."""

    matches: list[dict] = []
    recommendations: list[str] = []
    resume_skills = {
        _normalize(_strip_skill_level(skill)) for skill in resume.get("skills", []) if skill.strip()
    }
    resume_text = _resume_text(resume)
    skill_evidence = {
        item["skill"].casefold(): item["resume_evidence"]
        for item in build_evidence(
            resume,
            job,
            [
                skill
                for skill in job.get("required_skills", [])
                if _contains_skill(skill, resume_skills, resume_text)
            ],
        )
    }

    for skill in job.get("required_skills", []):
        matched = _contains_skill(skill, resume_skills, resume_text)
        matches.append(
            {
                "criterion": skill,
                "category": "required_skill",
                "status": "matched" if matched else "missing",
                "evidence": [skill_evidence[skill.casefold()]] if matched else [],
            }
        )

    def labeled_text(value: object, label: str) -> list[tuple[str, str]]:
        if isinstance(value, str):
            return [(label, value)] if value else []
        if isinstance(value, dict):
            return [
                item
                for key, child in value.items()
                for item in labeled_text(child, f"{label}.{key}")
            ]
        if isinstance(value, list):
            return [
                item
                for index, child in enumerate(value)
                for item in labeled_text(child, f"{label}[{index}]")
            ]
        return []

    source_text = [
        ("content", resume.get("content", "")),
        ("summary", resume.get("summary", "")),
        *labeled_text(resume.get("sections", {}), "sections"),
        ("skills", ", ".join(resume.get("skills", []))),
    ]

    def cite_sources(terms: set[str]) -> list[str]:
        citations: list[str] = []
        for label, text in source_text:
            for term in terms:
                match = re.search(re.escape(term), text, flags=re.IGNORECASE)
                if match:
                    start = max(0, match.start() - 80)
                    end = min(len(text), match.end() + 120)
                    excerpt = text[start:end]
                    if start:
                        excerpt = "…" + excerpt
                    if end < len(text):
                        excerpt += "…"
                    citations.append(f"{label}: {excerpt}")
                    break
            if len(citations) == 2:
                break
        return citations

    tokens_in_resume = set(re.findall(r"[a-z0-9+#.]+|[\uac00-\ud7a3]{2,}", resume_text))
    stop_words = {
        "and", "or", "with", "the", "for", "from", "using", "experience",
        "knowledge", "ability", "skills", "경험", "경력", "관련", "보유",
        "능력", "역량", "자격", "필수", "우대", "이상", "이하", "이하의",
    }

    for category, field in (
        ("required_qualification", "required_qualifications"),
        ("preferred_qualification", "preferred_qualifications"),
    ):
        for criterion in job.get(field, []):
            tokens = {
                token
                for token in re.findall(
                    r"[a-z0-9+#.]+|[\uac00-\ud7a3]{2,}", criterion.casefold()
                )
                if token not in stop_words and not token.isdigit()
            }
            overlap = tokens & tokens_in_resume
            coverage = len(overlap) / len(tokens) if tokens else 0
            exact = _normalize(criterion) in _normalize(resume_text)
            review_required = bool(
                re.search(r"\d|자격증|면허|학위|졸업|인증", criterion)
            )

            if review_required:
                state = "review"
                found_evidence = (
                    cite_sources(overlap or tokens or {criterion.casefold()})
                    if overlap or exact
                    else []
                )
            elif not overlap and not exact:
                state = "missing"
                found_evidence = []
            elif exact or coverage >= 0.8:
                state = "matched"
                found_evidence = cite_sources(tokens or {criterion.casefold()})
            else:
                state = "partial"
                found_evidence = cite_sources(overlap)

            matches.append(
                {
                    "criterion": criterion,
                    "category": category,
                    "status": state,
                    "evidence": found_evidence,
                }
            )
            if category == "required_qualification" and state in {"missing", "partial"}:
                recommendations.append(
                    f"필수 요건 '{criterion}'에 맞는 구체적인 경험이나 결과를 이력서에 보완해 보세요."
                )
            elif category == "required_qualification" and state == "review":
                recommendations.append(
                    f"필수 요건 '{criterion}'은 기간·자격 등 객관적인 증빙을 확인해 주세요."
                )

    return matches, recommendations


def _score_requirement_matches(requirement_matches: list[dict]) -> int:
    weights = {
        "required_skill": 1.0,
        "required_qualification": 1.0,
        "preferred_qualification": 0.5,
    }
    points = 0.0
    total_weight = 0.0
    for requirement in requirement_matches:
        weight = weights.get(requirement["category"], 0.0)
        if not weight:
            continue
        total_weight += weight
        status = requirement["status"]
        if status == "matched":
            points += weight
        elif status == "partial" or (status == "review" and requirement["evidence"]):
            points += weight * 0.5
    return round(points / total_weight * 100) if total_weight else 0


def _resume_tip_recommendations(resume: dict) -> list[str]:
    text = _resume_text(resume)
    tips: list[str] = []
    if re.search(r"\d{6}\s*-?\s*[1-8]\d{6}", text):
        tips.append("개인정보보호를 위해 주민등록번호 뒷자리 7자리를 별표(*)로 마스킹하세요.")
    if re.search(r"(?:고등학(?!교)|대학(?!교|원)|산업기(?!사))", text):
        tips.append("오탈자(예: '고등학')가 없도록 학교명·자격명을 확인하세요.")

    sections = resume.get("sections") or {}

    def _start_key(item: dict):
        raw = str(item.get("start_date") or item.get("period") or item.get("issued_at") or "")
        nums = re.findall(r"\d+", raw)
        if not nums:
            return None
        year = int(nums[0])
        if year < 100:
            year += 2000
        month = int(nums[1]) if len(nums) > 1 else 1
        return year * 100 + month

    for section_key, label in (("education", "학력"), ("experience", "경력")):
        items = [item for item in (sections.get(section_key) or []) if isinstance(item, dict)]
        keys = [key for key in (_start_key(item) for item in items) if key is not None]
        if len(keys) >= 2 and any(a < b for a, b in zip(keys, keys[1:])):
            tips.append(f"{label}은(는) 최신순(역순)으로 정렬하세요.")

    formats: set[str] = set()
    dated_items: list[dict] = []
    for section_key in ("education", "experience", "projects", "certifications"):
        dated_items.extend(item for item in (sections.get(section_key) or []) if isinstance(item, dict))
    for item in dated_items:
        for field in ("start_date", "end_date", "issued_at"):
            val = str(item.get(field) or "")
            if re.search(r"\d{4}\.\d{2}", val):
                formats.add("YYYY.MM")
            if re.search(r"\d{2}년\s*\d{1,2}월", val):
                formats.add("YY년MM월")
            if re.search(r"(?<!\d)\d{2}\.\d{2}(?!\.\d{2})", val):
                formats.add("YY.MM")
            if re.search(r"\d{2}\.\d{2}\.\d{2}", val):
                formats.add("YY.MM.DD")
    if len(formats) >= 2:
        tips.append("기간 표기 형식이 섞여 있습니다. 하나의 형식으로 통일하세요.")

    certs = [item for item in (sections.get("certifications") or []) if isinstance(item, dict)]
    if certs and any(
        not str(item.get("issued_at") or "").strip() or not str(item.get("issuer") or "").strip()
        for item in certs
    ):
        tips.append("자격증의 취득일과 발급기관을 입력하세요.")

    skills = [skill.strip() for skill in resume.get("skills", []) if isinstance(skill, str) and skill.strip()]
    if skills and any(not re.search(r"\((?:상|중|하)\)\s*$", skill) for skill in skills):
        tips.append("프로그램 활용 능력에 숙련도(상/중/하)를 표기하세요.")

    return tips


def analyze_resume_job(resume: dict, job: dict) -> tuple[dict, list[dict]]:
    """Build the stored analysis result from a resume and a saved job posting."""
    result = analyze_match(resume.get("skills", []), job.get("required_skills", []))
    requirement_matches, qualification_recommendations = analyze_requirements(
        resume, job
    )
    result["recommendations"] = list(
        dict.fromkeys(
            [
                *result["recommendations"],
                *_resume_tip_recommendations(resume),
                *qualification_recommendations,
            ]
        )
    )
    return result, requirement_matches
