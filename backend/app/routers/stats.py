from fastapi import APIRouter, Request
from pydantic import BaseModel

from app import database, guest_store

router = APIRouter(prefix="/stats", tags=["stats"])


class PublicUsageStats(BaseModel):
    resumes: int
    jobs: int
    analyses: int
    documents: int
    interviews: int
    companies: int


@router.get("", response_model=PublicUsageStats, summary="서비스 사용 기록 집계")
def get_public_usage_stats(request: Request) -> PublicUsageStats:
    totals = database.public_usage_stats()
    guest_id = request.state.guest_id
    for key, collection in (
        ("resumes", "resumes"),
        ("jobs", "jobs"),
        ("analyses", "analyses"),
        ("documents", "documents"),
        ("interviews", "interviews"),
    ):
        totals[key] += len(guest_store.list_records(collection, guest_id))
    guest_jobs = guest_store.list_records("jobs", guest_id)
    all_companies = database.list_jobs() + guest_jobs
    totals["companies"] = len(
        {
            str(job.get("company", "")).strip().casefold()
            for job in all_companies
            if job.get("company")
        }
    )
    return PublicUsageStats(**totals)
