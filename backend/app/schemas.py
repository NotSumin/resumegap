from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class RequestModel(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class ResumeCreate(RequestModel):
    name: str = Field(min_length=1, max_length=100, description="지원자 이름")
    summary: str = Field(default="", max_length=2_000, description="이력서 요약")
    skills: list[str] = Field(
        default_factory=list, max_length=50, description="보유 역량 목록"
    )

    @field_validator("skills")
    @classmethod
    def clean_skills(cls, skills: list[str]) -> list[str]:
        cleaned: list[str] = []
        seen: set[str] = set()
        for skill in skills:
            skill = skill.strip()
            key = skill.casefold()
            if skill and key not in seen:
                cleaned.append(skill)
                seen.add(key)
        return cleaned


class ResumeResponse(ResumeCreate):
    id: str


class JobCreate(RequestModel):
    company: str = Field(min_length=1, max_length=150, description="회사명")
    title: str = Field(min_length=1, max_length=150, description="채용 직무")
    description: str = Field(
        default="", max_length=5_000, description="채용 공고 설명"
    )
    required_skills: list[str] = Field(
        default_factory=list, max_length=50, description="요구 역량 목록"
    )

    @field_validator("required_skills")
    @classmethod
    def clean_required_skills(cls, skills: list[str]) -> list[str]:
        cleaned: list[str] = []
        seen: set[str] = set()
        for skill in skills:
            skill = skill.strip()
            key = skill.casefold()
            if skill and key not in seen:
                cleaned.append(skill)
                seen.add(key)
        return cleaned


class JobResponse(JobCreate):
    id: str


class AnalysisRequest(RequestModel):
    resume: ResumeCreate
    job: JobCreate


class AnalysisResponse(BaseModel):
    match_score: int = Field(ge=0, le=100, description="요구 역량 기준 매칭 점수")
    matched_skills: list[str]
    missing_skills: list[str]
    recommendations: list[str]


class GapSeverity(str, Enum):
    MISSING = "missing"
    PARTIAL = "partial"


class FitDecision(str, Enum):
    STRONG_FIT = "strong_fit"
    CONDITIONAL_FIT = "conditional_fit"
    LOW_FIT = "low_fit"


class PassCriteria(BaseModel):
    required_skill_match_rate: float = Field(..., ge=0.0, le=100.0)
    minimum_passing_score: float = Field(..., ge=0.0, le=100.0)
    decision: FitDecision
    rationale: str = Field(..., min_length=1)


class StrengthItem(BaseModel):
    requirement: str = Field(..., min_length=1)
    resume_evidence: str = Field(..., min_length=1)
    alignment_reason: str = Field(..., min_length=1)


class SkillGapItem(BaseModel):
    gap_id: str = Field(..., pattern=r"^gap_[0-9]+$")
    skill_or_requirement: str = Field(..., min_length=1)
    severity: GapSeverity
    gap_detail: str = Field(..., min_length=1)


class ImprovementSuggestion(BaseModel):
    target_gap_id: str = Field(..., pattern=r"^gap_[0-9]+$")
    action_type: Literal["project", "resume_framing", "skill_acquisition", "proof_metric"]
    action_title: str = Field(..., min_length=1)
    concrete_guide: str = Field(..., min_length=1)


class InterviewSeed(BaseModel):
    focus_area: str = Field(..., min_length=1)
    question_angle: Literal["strength_verification", "gap_probe", "experience_depth"]
    intent: str = Field(..., min_length=1)


class MatchingAnalyzeRequest(RequestModel):
    job_url: str | None = None
    job_posting_text: str | None = None
    resume_text: str = Field(..., min_length=20)

    @model_validator(mode="after")
    def validate_job_source(self) -> "MatchingAnalyzeRequest":
        has_url = bool(self.job_url and self.job_url.strip())
        has_text = bool(self.job_posting_text and self.job_posting_text.strip())
        if not has_url and not has_text:
            raise ValueError("Either job_url or job_posting_text must be provided")
        return self


class MatchingAnalysisResult(BaseModel):
    job_title: str = Field(..., min_length=1)
    overall_fit_score: float = Field(..., ge=0.0, le=100.0)
    pass_criteria: PassCriteria
    summary: str = Field(..., min_length=1)
    strengths: list[StrengthItem] = Field(default_factory=list)
    skill_gaps: list[SkillGapItem] = Field(default_factory=list)
    improvement_suggestions: list[ImprovementSuggestion] = Field(default_factory=list)
    interview_seeds: list[InterviewSeed] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_gap_references(self) -> "MatchingAnalysisResult":
        valid_gap_ids = {gap.gap_id for gap in self.skill_gaps}
        for suggestion in self.improvement_suggestions:
            if suggestion.target_gap_id not in valid_gap_ids:
                raise ValueError(
                    f"Unknown target_gap_id '{suggestion.target_gap_id}' in improvement_suggestions"
                )
        return self