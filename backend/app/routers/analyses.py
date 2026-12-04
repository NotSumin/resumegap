from fastapi import APIRouter, HTTPException, status

from app import database
from app.schemas import AnalysisRequest, AnalysisResponse
from app.services.matching import analyze_match

router = APIRouter(prefix="/analyses", tags=["analyses"])


@router.post("/match", response_model=AnalysisResponse)
def analyze_resume_match(payload: AnalysisRequest) -> AnalysisResponse:
    resume = database.get_resume(payload.resume_id)
    if resume is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="이력서를 찾을 수 없습니다.",
        )

    job = database.get_job(payload.job_id)
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="채용 공고를 찾을 수 없습니다.",
        )

    result = analyze_match(resume["skills"], job["required_skills"])
    return AnalysisResponse(**result)
