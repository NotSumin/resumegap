from fastapi import APIRouter, HTTPException

from app.schemas import (
    AnalysisRequest,
    AnalysisResponse,
    MatchingAnalysisResult,
    MatchingAnalyzeRequest,
)
from app.services.matching import MatchingService, analyze_match

router = APIRouter(prefix="/analyses", tags=["analyses"])
matching_service = MatchingService()


@router.post("/match", response_model=AnalysisResponse)
def analyze_resume_match(payload: AnalysisRequest) -> AnalysisResponse:
    result = analyze_match(payload.resume.skills, payload.job.required_skills)
    return AnalysisResponse(**result)


@router.post("/matching", response_model=MatchingAnalysisResult)
async def analyze_matching(payload: MatchingAnalyzeRequest) -> MatchingAnalysisResult:
    try:
        return await matching_service.analyze(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Matching analysis failed: {exc}") from exc