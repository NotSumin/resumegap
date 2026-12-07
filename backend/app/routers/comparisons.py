from fastapi import APIRouter, Depends, HTTPException, Request

from app import database, guest_store
from app.auth import get_optional_user
from app.schemas import ComparisonRequest, ComparisonResponse, JobComparison
from app.services.matching import analyze_match

router = APIRouter(prefix="/comparisons", tags=["comparisons"])


@router.post("", response_model=ComparisonResponse, summary="채용 공고 비교")
def compare_jobs(
    payload: ComparisonRequest,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> ComparisonResponse:
    owner_id = user["id"] if user else None
    guest_id = request.state.guest_id
    resume = (
        database.get_resume(payload.resume_id, owner_id)
        if owner_id
        else guest_store.get("resumes", guest_id, payload.resume_id)
    )
    if resume is None:
        raise HTTPException(status_code=404, detail="이력서를 찾을 수 없습니다.")

    comparisons: list[JobComparison] = []
    for job_id in payload.job_ids:
        job = (
            database.get_job(job_id, owner_id)
            if owner_id
            else guest_store.get("jobs", guest_id, job_id)
        )
        if job is None:
            raise HTTPException(
                status_code=404,
                detail=f"비교할 채용 공고를 찾을 수 없습니다: {job_id}",
            )
        result = analyze_match(resume["skills"], job["required_skills"])
        comparisons.append(
            JobComparison(
                job_id=job_id,
                company=job["company"],
                title=job["title"],
                **result,
            )
        )
    return ComparisonResponse(resume_id=payload.resume_id, comparisons=comparisons)
