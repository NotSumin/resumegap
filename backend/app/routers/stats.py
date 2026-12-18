from datetime import date, datetime, timezone
from pathlib import Path
import sqlite3
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field

from app import database, guest_store
from app.auth import require_user

router = APIRouter(prefix="/stats", tags=["stats"])

KST = ZoneInfo("Asia/Seoul")

class PublicUsageStats(BaseModel):
    resumes: int
    jobs: int
    analyses: int
    documents: int
    cover_letters: int
    interviews: int
    companies: int


class GuestSessionStats(BaseModel):
    resumes: int
    jobs: int
    analyses: int
    documents: int
    cover_letters: int
    interviews: int
    visits: int
    companies: int
    activities: int


class GuestVisitRequest(BaseModel):
    visit_id: str = Field(min_length=1, max_length=100)


class CoachingOverviewStats(BaseModel):
    member_count: int
    today_visitors: int
    total_ai_coaching: int


def _resolve_db_path() -> Path:
    for attr in ("DB_PATH", "DATABASE_PATH", "SQLITE_PATH"):
        val = getattr(database, attr, None)
        if val:
            return Path(val)
    return Path(__file__).resolve().parents[2] / "resumegap.sqlite3"


def _open_stats_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(_resolve_db_path())
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS page_visits (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            path TEXT NOT NULL DEFAULT '/',
            client_ip TEXT,
            visit_date TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
        )
        """
    )
    conn.commit()
    return conn


def _count_existing_tables(conn: sqlite3.Connection, candidates: list[str]) -> int:
    existing = {
        row[0].lower(): row[0]
        for row in conn.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table'"
        ).fetchall()
    }
    total = 0
    for name in candidates:
        real_name = existing.get(name.lower())
        if real_name:
            total += int(conn.execute(f'SELECT COUNT(*) FROM "{real_name}"').fetchone()[0])
    return total


@router.get("/overview", response_model=CoachingOverviewStats, summary="굿바이브 코칭 내역 집계")
def get_coaching_overview(
    request: Request,
    track: int = 1,
    path: str = "/",
) -> CoachingOverviewStats:
    today_str = datetime.now(KST).date().isoformat()

    with _open_stats_conn() as conn:
        if track == 1:
            client_ip = request.client.host if request.client else ""
            conn.execute(
                "INSERT INTO page_visits (path, client_ip, visit_date) VALUES (?, ?, ?)",
                (path[:200], client_ip, today_str),
            )
            conn.commit()

        today_visits = int(
            conn.execute(
                "SELECT COUNT(*) FROM page_visits WHERE visit_date = ?",
                (today_str,),
            ).fetchone()[0]
        )

    # Get member count from main database (uses DATABASE_URL if set, else local SQLite)
    with database._connect() as conn:
        cursor = conn.execute("SELECT COUNT(*) FROM users")
        row = cursor.fetchone()
        member_count = int(row[0]) if row else 0

    usage = database.public_usage_stats()
    total_ai_coaching = (
        int(usage.get("analyses", 0))
        + int(usage.get("cover_letters", 0))
        + int(usage.get("interviews", 0))
    )

    return CoachingOverviewStats(
        member_count=member_count,
        today_visitors=today_visits,
        total_ai_coaching=total_ai_coaching,
    )

@router.get("", response_model=PublicUsageStats, summary="서비스 사용 기록 집계")
def get_public_usage_stats(request: Request) -> PublicUsageStats:
    totals = database.public_usage_stats()
    guest_id = request.state.guest_id
    for key, collection in (
        ("resumes", "resumes"),
        ("jobs", "jobs"),
        ("analyses", "analyses"),
        ("documents", "documents"),
    ):
        totals[key] += len(guest_store.list_records(collection, guest_id))
    totals["interviews"] += sum(
        bool(record.get("completed"))
        for record in guest_store.list_records("interviews", guest_id)
    )
    guest_documents = guest_store.list_records("documents", guest_id)
    totals["cover_letters"] += sum(
        str(document.get("title", "")).strip().startswith(("자소서:", "자기소개서:"))
        for document in guest_documents
    )
    guest_jobs = guest_store.list_records("jobs", guest_id)
    analyzed_guest_job_ids = {
        str(analysis.get("job_id", ""))
        for analysis in guest_store.list_records("analyses", guest_id)
        if analysis.get("job_id")
    }
    analyzed_companies = set(database.public_analyzed_company_names())
    analyzed_companies.update(
        str(job.get("company", "")).strip().casefold()
        for job in guest_jobs
        if job.get("company")
        and (
            job.get("id") in analyzed_guest_job_ids
            or job.get("source_checked_at")
            or job.get("company_info_checked_at")
        )
    )
    totals["companies"] = len(analyzed_companies)
    return PublicUsageStats(**totals)


@router.get("/me", response_model=PublicUsageStats, summary="로그인 사용자 기록 집계")
def get_member_usage_stats(
    user: dict[str, str] = Depends(require_user),
) -> PublicUsageStats:
    """Return counts for the signed-in account, not the site-wide totals."""
    user_id = user["id"]
    resumes = database.list_resumes(user_id)
    jobs = database.list_jobs(user_id)
    analyses = database.list_analyses(user_id)
    documents = database.list_documents(user_id)
    interviews = database.list_interviews(user_id)
    analyzed_job_ids = {str(item.get("job_id", "")) for item in analyses if item.get("job_id")}
    analyzed_companies = {
        str(job.get("company", "")).strip().casefold()
        for job in jobs
        if job.get("company")
        and (
            str(job.get("id", "")) in analyzed_job_ids
            or job.get("source_checked_at")
            or job.get("company_info_checked_at")
        )
    }
    return PublicUsageStats(
        resumes=len(resumes),
        jobs=len(jobs),
        analyses=len(analyses),
        documents=len(documents),
        cover_letters=sum(
            str(document.get("title", "")).strip().startswith(("자소서:", "자기소개서:"))
            for document in documents
        ),
        interviews=sum(bool(interview.get("completed")) for interview in interviews),
        companies=len(analyzed_companies),
    )


@router.get("/guest", response_model=GuestSessionStats, summary="비회원 현재 방문 기록 집계")
def get_guest_session_stats(request: Request) -> GuestSessionStats:
    """Return only ephemeral records associated with this guest browser session."""
    guest_id = request.state.guest_id
    totals = {
        key: len(guest_store.list_records(collection, guest_id))
        for key, collection in (
            ("resumes", "resumes"),
            ("jobs", "jobs"),
            ("analyses", "analyses"),
            ("documents", "documents"),
        )
    }
    guest_interviews = guest_store.list_records("interviews", guest_id)
    totals["interviews"] = sum(bool(record.get("completed")) for record in guest_interviews)
    totals["visits"] = len(guest_store.list_records("visits", guest_id))
    guest_documents = guest_store.list_records("documents", guest_id)
    totals["cover_letters"] = sum(
        str(document.get("title", "")).strip().startswith(("자소서:", "자기소개서:"))
        for document in guest_documents
    )
    guest_jobs = guest_store.list_records("jobs", guest_id)
    analyzed_job_ids = {
        str(analysis.get("job_id", ""))
        for analysis in guest_store.list_records("analyses", guest_id)
        if analysis.get("job_id")
    }
    analyzed_companies = {
        str(job.get("company", "")).strip().casefold()
        for job in guest_jobs
        if job.get("company")
        and (
            job.get("id") in analyzed_job_ids
            or job.get("source_checked_at")
            or job.get("company_info_checked_at")
        )
    }
    totals["companies"] = len(analyzed_companies)
    totals["activities"] = sum(
        totals[key] for key in ("resumes", "documents", "jobs", "analyses", "interviews", "visits")
    )
    return GuestSessionStats(**totals)


@router.post(
    "/guest/visit",
    response_model=GuestSessionStats,
    summary="비회원 메인 페이지 방문 기록 추가",
)
def record_guest_visit(payload: GuestVisitRequest, request: Request) -> GuestSessionStats:
    guest_id = request.state.guest_id
    guest_store.insert(
        "visits",
        guest_id,
        {
            "id": payload.visit_id,
            "created_at": datetime.now(timezone.utc).isoformat(),
        },
    )
    return get_guest_session_stats(request)