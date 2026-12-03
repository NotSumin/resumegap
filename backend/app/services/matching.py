from collections.abc import Iterable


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
