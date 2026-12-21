"""Integration tests for the database layer (temp SQLite)."""

from uuid import uuid4

from app import database


def _resume():
    return {
        "id": str(uuid4()),
        "name": "홍길동",
        "headline": "백엔드 개발자",
        "summary": "요약",
        "content": "내용",
        "skills": ["Python", "FastAPI"],
        "sections": {},
    }


def _job():
    return {
        "id": str(uuid4()),
        "company": "Acme",
        "title": "Backend Developer",
        "description": "desc",
        "content": "content",
        "required_skills": ["Python"],
        "required_qualifications": [],
        "preferred_qualifications": [],
        "company_info": "",
        "company_info_status": "unknown",
    }


def test_crud_resume(temp_db):
    database.insert_resume(_resume(), owner_id="user-1")
    database.insert_resume(_resume(), owner_id="user-2")

    resumes = database.list_resumes("user-1")
    assert len(resumes) == 1
    assert resumes[0]["name"] == "홍길동"

    resume_id = resumes[0]["id"]
    got = database.get_resume(resume_id, "user-1")
    assert got is not None
    assert got["skills"] == ["Python", "FastAPI"]

    updated = database.update_resume(resume_id, "user-1", {"headline": "시니어 개발자"})
    assert updated["headline"] == "시니어 개발자"

    assert database.delete_resume(resume_id, "user-1") is True
    assert database.get_resume(resume_id, "user-1") is None
    assert database.list_resumes("user-1") == []
    # Other owner unaffected
    assert len(database.list_resumes("user-2")) == 1


def test_crud_job(temp_db):
    database.insert_job(_job(), owner_id="user-1")
    jobs = database.list_jobs("user-1")
    assert len(jobs) == 1
    assert jobs[0]["company"] == "Acme"

    job_id = jobs[0]["id"]
    assert database.get_job(job_id, "user-1") is not None
    assert database.delete_job(job_id, "user-1") is True
    assert database.get_job(job_id, "user-1") is None


def test_crud_analysis(temp_db):
    database.insert_resume(_resume(), owner_id="user-1")
    database.insert_job(_job(), owner_id="user-1")
    resume_id = database.list_resumes("user-1")[0]["id"]
    job_id = database.list_jobs("user-1")[0]["id"]

    database.insert_analysis(
        {
            "id": str(uuid4()),
            "resume_id": resume_id,
            "job_id": job_id,
            "match_score": 80,
            "matched_skills": ["Python"],
            "missing_skills": [],
            "evidence": [],
            "recommendations": [],
        },
        owner_id="user-1",
    )
    analyses = database.list_analyses("user-1")
    assert len(analyses) == 1
    assert analyses[0]["match_score"] == 80

    assert database.delete_analysis(analyses[0]["id"], "user-1") is True
    assert database.list_analyses("user-1") == []


def test_user_and_session(temp_db):
    database.create_user(
        {
            "id": "user-1",
            "email": "user@example.com",
            "name": "홍길동",
            "password_hash": "hash",
            "created_at": "2024-01-01T00:00:00Z",
        },
    )
    by_email = database.get_user_by_email("USER@Example.COM")
    assert by_email is not None
    assert by_email["id"] == "user-1"

    assert database.get_user_by_email("nope@example.com") is None

    database.create_session("token-hash", "user-1", "2099-01-01T00:00:00Z")
    user = database.get_user_for_session("token-hash", "2025-01-01T00:00:00Z")
    assert user is not None
    assert user["id"] == "user-1"

    expired = database.get_user_for_session("token-hash", "2100-01-01T00:00:00Z")
    assert expired is None

    database.delete_session("token-hash")
    assert database.get_user_for_session("token-hash", "2025-01-01T00:00:00Z") is None


def test_application_crud(temp_db):
    app_id = str(uuid4())
    database.insert_application(
        {
            "id": app_id,
            "user_id": "user-1",
            "company": "Acme",
            "title": "Dev",
            "stage": "saved",
            "company_info_status": "unknown",
            "notes": "",
            "created_at": "2024-01-01T00:00:00Z",
            "updated_at": "2024-01-01T00:00:00Z",
        }
    )
    apps = database.list_applications("user-1")
    assert len(apps) == 1
    assert apps[0]["company"] == "Acme"

    got = database.get_application(app_id, "user-1")
    assert got is not None

    updated = database.update_application(app_id, "user-1", {"stage": "applied"})
    assert updated["stage"] == "applied"

    assert database.delete_application(app_id, "user-1") is True
    assert database.get_application(app_id, "user-1") is None


def test_trash_move_and_restore(temp_db):
    database.insert_resume(_resume(), owner_id="user-1")
    resume_id = database.list_resumes("user-1")[0]["id"]

    assert database.move_to_trash("resumes", resume_id, "user-1") is True
    assert database.get_resume(resume_id, "user-1") is None

    trash = database.list_trash("user-1")
    assert len(trash) == 1
    assert trash[0]["resource"] == "resumes"

    assert database.restore_from_trash(trash[0]["id"], "user-1") is True
    assert database.get_resume(resume_id, "user-1") is not None
    assert database.list_trash("user-1") == []


def test_public_usage_stats(temp_db):
    database.insert_resume(_resume(), owner_id="user-1")
    database.insert_job(_job(), owner_id="user-1")

    stats = database.public_usage_stats()
    assert stats["resumes"] == 1
    assert stats["jobs"] == 1
    assert "analyses" in stats
    assert "documents" in stats
    assert "companies" in stats
