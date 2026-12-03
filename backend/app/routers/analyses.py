from fastapi import APIRouter

from app.schemas import AnalysisRequest, AnalysisResponse
from app.services.matching import analyze_match

router = APIRouter(prefix="/analyses", tags=["analyses"])


@router.post("/match", response_model=AnalysisResponse)
def analyze_resume_match(payload: AnalysisRequest) -> AnalysisResponse:
    result = analyze_match(payload.resume.skills, payload.job.required_skills)
    return AnalysisResponse(**result)
