"""Unit tests for pure matching logic (no network, no OpenAI)."""

import pytest

from app.services.matching import (
    _contains_skill,
    _normalize,
    _resume_tip_recommendations,
    _score_requirement_matches,
    _strip_skill_level,
    analyze_match,
    analyze_requirements,
    analyze_resume_job,
    build_evidence,
    clean_text,
)


class TestNormalize:
    def test_collapses_whitespace_and_casefolds(self):
        assert _normalize("  Python   ") == "python"
        assert _normalize("React   JS") == "react js"
        assert _normalize("") == ""


class TestStripSkillLevel:
    def test_strips_korean_level(self):
        assert _strip_skill_level("Python (상)") == "Python"
        assert _strip_skill_level("Java (중)") == "Java"
        assert _strip_skill_level("SQL (하)") == "SQL"

    def test_unchanged_when_no_level(self):
        assert _strip_skill_level("Python") == "Python"


class TestContainsSkill:
    def test_matches_candidate_skill_exactly(self):
        assert _contains_skill("Python", {"python"}, "") is True
        assert _contains_skill("Java", {"java"}, "") is True

    def test_returns_false_for_empty(self):
        assert _contains_skill("Python", set(), "") is False

    def test_word_boundary_for_alphanumeric(self):
        text = _normalize("I know React")
        assert _contains_skill("React", set(), text) is True
        assert _contains_skill("React", set(), _normalize("Reaction")) is False
        assert _contains_skill("React", set(), _normalize("react")) is True

    def test_substring_for_non_alphanumeric(self):
        assert _contains_skill("C++", set(), _normalize("C++")) is True
        assert _contains_skill("Node.js", set(), _normalize("Node.js")) is True


class TestAnalyzeMatch:
    def test_matches_and_missing(self):
        result = analyze_match(
            ["Python", "React"], ["Python", "Java"], candidate_text="",
        )
        assert result["matched_skills"] == ["Python"]
        assert result["missing_skills"] == ["Java"]
        assert result["match_score"] == 50

    def test_all_matched_score_100(self):
        result = analyze_match(["Python", "Java"], ["Python", "Java"])
        assert result["match_score"] == 100
        assert result["missing_skills"] == []

    def test_empty_required_skills_score_zero(self):
        result = analyze_match([], [])
        assert result["match_score"] == 0
        assert any("요구 역량이 등록되면" in r for r in result["recommendations"])

    def test_candidate_text_counts_as_evidence(self):
        result = analyze_match([], ["Docker"], candidate_text="I use Docker daily")
        assert result["matched_skills"] == ["Docker"]
        assert result["match_score"] == 100


class TestCleanText:
    def test_collapses_whitespace(self):
        # \r\n -> \n; spaces collapse; 3+ newlines collapse to 2 blank lines
        assert clean_text("a\r\nb\n\n\nc  d") == "a\nb\n\nc d"

    def test_strips_edges(self):
        assert clean_text("  hello  ") == "hello"


class TestBuildEvidence:
    def test_evidence_structure(self):
        resume = {
            "skills": ["Python", "Docker"],
            "sections": {
                "experience": [
                    {"company": "Acme", "description": "Built with Python and Docker"}
                ],
            },
            "content": "",
        }
        job = {"required_qualifications": ["Python"]}
        evidence = build_evidence(resume, job, ["Python"])
        assert len(evidence) == 1
        assert evidence[0]["skill"] == "Python"
        assert "source_section" in evidence[0]
        assert "resume_evidence" in evidence[0]
        assert "job_requirement" in evidence[0]


class TestAnalyzeRequirements:
    def test_required_skill_matched_and_missing(self):
        resume = {"skills": ["Python"], "content": "", "sections": {}, "summary": ""}
        job = {
            "required_skills": ["Python", "Java"],
            "required_qualifications": [],
            "preferred_qualifications": [],
        }
        matches, recommendations = analyze_requirements(resume, job)
        statuses = {m["criterion"]: m["status"] for m in matches}
        assert statuses["Python"] == "matched"
        assert statuses["Java"] == "missing"

    def test_review_for_credential_like_criterion(self):
        resume = {"skills": [], "content": "AWS 솔루션즈 아키텍트", "sections": {}, "summary": ""}
        job = {
            "required_skills": [],
            "required_qualifications": ["AWS 자격증 소지자"],
            "preferred_qualifications": [],
        }
        matches, _ = analyze_requirements(resume, job)
        aws_match = next(m for m in matches if m["criterion"] == "AWS 자격증 소지자")
        assert aws_match["category"] == "required_qualification"
        assert aws_match["status"] == "review"


class TestScoreRequirementMatches:
    def test_weighted_score(self):
        matches = [
            {"category": "required_skill", "status": "matched"},
            {"category": "required_qualification", "status": "missing"},
            {"category": "preferred_qualification", "status": "matched"},
        ]
        score = _score_requirement_matches(matches)
        # weights: 1.0 + 1.0 + 0.5 = 2.5; points: 1.0 + 0 + 0.25 = 1.25 -> 50
        assert score == 60

    def test_empty_returns_zero(self):
        assert _score_requirement_matches([]) == 0


class TestResumeTipRecommendations:
    def test_rrn_masking_tip(self):
        resume = {
            "content": "주민등록번호 123456-1234567입니다.",
            "sections": {},
            "skills": [],
            "summary": "",
        }
        tips = _resume_tip_recommendations(resume)
        assert any("마스킹" in t for t in tips)

    def test_typo_tip(self):
        resume = {
            "content": "고등학 졸업",
            "sections": {},
            "skills": [],
            "summary": "",
        }
        tips = _resume_tip_recommendations(resume)
        assert any("오탈자" in t for t in tips)

    def test_skill_level_tip(self):
        resume = {
            "content": "",
            "sections": {},
            "skills": ["Python", "Java"],
            "summary": "",
        }
        tips = _resume_tip_recommendations(resume)
        assert any("숙련도" in t for t in tips)


class TestAnalyzeResumeJob:
    def test_returns_result_and_requirement_matches(self):
        resume = {
            "skills": ["Python"],
            "content": "Python 개발자입니다",
            "sections": {},
            "summary": "",
        }
        job = {
            "required_skills": ["Python", "Java"],
            "required_qualifications": [],
            "preferred_qualifications": [],
        }
        result, requirement_matches = analyze_resume_job(resume, job)
        assert result["match_score"] == 50
        assert result["matched_skills"] == ["Python"]
        assert len(requirement_matches) == 2


class TestMatchingServiceMocked:
    @pytest.mark.asyncio
    async def test_analyze_uses_mocked_openai(self, monkeypatch):
        from app.services.matching import MatchingService
        from app.schemas import (
            FitDecision,
            MatchingAnalysisResult,
            MatchingAnalyzeRequest,
            PassCriteria,
        )

        service = MatchingService()

        parsed = MatchingAnalysisResult(
            job_title="Backend Developer",
            overall_fit_score=85.0,
            pass_criteria=PassCriteria(
                required_skill_match_rate=100.0,
                minimum_passing_score=70.0,
                decision=FitDecision.STRONG_FIT,
                rationale="요건 충족",
            ),
            summary="적합",
        )

        class MockResponses:
            @staticmethod
            def parse(*args, **kwargs):
                class Response:
                    output_parsed = parsed
                return Response()

        class MockClient:
            responses = MockResponses()

        monkeypatch.setattr(service, "_get_client", lambda: MockClient())

        payload = MatchingAnalyzeRequest(
            resume_text="a" * 25, job_posting_text="backend developer role"
        )
        result = await service.analyze(payload)
        assert result.job_title == "Backend Developer"
        assert result.overall_fit_score == 85.0

