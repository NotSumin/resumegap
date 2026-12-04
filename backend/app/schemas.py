from pydantic import BaseModel, ConfigDict, Field, field_validator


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
    resume_id: str = Field(min_length=1, description="분석할 이력서 ID")
    job_id: str = Field(min_length=1, description="분석할 채용 공고 ID")


class AnalysisResponse(BaseModel):
    match_score: int = Field(ge=0, le=100, description="요구 역량 기준 매칭 점수")
    matched_skills: list[str]
    missing_skills: list[str]
    recommendations: list[str]
