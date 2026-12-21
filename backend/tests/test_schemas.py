"""Unit tests for Pydantic schema validation."""

import pytest
from pydantic import ValidationError

from app.schemas import (
    JobCreate,
    LoginRequest,
    MatchingAnalyzeRequest,
    ResumeCreate,
    UserCreate,
)


class TestResumeCreate:
    def test_valid(self):
        resume = ResumeCreate(name="홍길동", skills=["Python", "python", "  React  "])
        assert resume.name == "홍길동"
        assert resume.skills == ["Python", "React"]

    def test_empty_name_fails(self):
        with pytest.raises(ValidationError):
            ResumeCreate(name="")

    def test_resident_number_masked(self):
        resume = ResumeCreate(
            name="홍길동", content="주민번호 123456-1234567 입니다."
        )
        assert "123456-*******"
        assert "******" in resume.content

    def test_skills_dedup_case_insensitive(self):
        resume = ResumeCreate(name="홍길동", skills=["Python", "PYTHON", "Java"])
        assert resume.skills == ["Python", "Java"]


class TestUserCreate:
    def test_valid(self):
        user = UserCreate(
            email="user@example.com", name="홍길동", password="abcdefghij",
        )
        assert user.email == "user@example.com"

    def test_invalid_email(self):
        with pytest.raises(ValidationError):
            UserCreate(email="not-an-email", name="홍길동", password="abcdefghij")

    def test_short_password_fails(self):
        with pytest.raises(ValidationError):
            UserCreate(email="user@example.com", name="홍길동", password="short")

    def test_invalid_username(self):
        with pytest.raises(ValidationError):
            UserCreate(
                email="user@example.com", name="홍길동",
                username="ab", password="abcdefghij",
            )


class TestLoginRequest:
    def test_requires_identifier_or_email(self):
        with pytest.raises(ValidationError):
            LoginRequest(password="abcdefghij")

    def test_identifier_casefolded(self):
        req = LoginRequest(identifier="USER@Example.COM", password="abcdefghij")
        assert req.login_identifier == "user@example.com"


class TestMatchingAnalyzeRequest:
    def test_requires_job_source(self):
        with pytest.raises(ValidationError):
            MatchingAnalyzeRequest(resume_text="short resume text here")

    def test_job_text_sufficient(self):
        req = MatchingAnalyzeRequest(
            resume_text="a" * 25, job_posting_text="backend developer",
        )
        assert req.job_posting_text == "backend developer"


class TestJobCreate:
    def test_url_normalized(self):
        job = JobCreate(
            company="Acme", title="Dev", source_url="//example.com/job",
        )
        assert str(job.source_url) == "https://example.com/job"
