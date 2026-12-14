from fastapi import APIRouter, Request
from pydantic import BaseModel

from app import database, guest_store

router = APIRouter(prefix="/stats", tags=["stats"])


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
    companies: int
    activities: int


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
        totals[key] for key in ("resumes", "documents", "jobs", "analyses", "interviews")
    )
    return GuestSessionStats(**totals)
