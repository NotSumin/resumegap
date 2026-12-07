<<<<<<< HEAD
from fastapi import APIRouter, HTTPException

from app.schemas import (
    AnalysisRequest,
    AnalysisResponse,
    MatchingAnalysisResult,
    MatchingAnalyzeRequest,
)
from app.services.matching import MatchingService, analyze_match
=======
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app import database
from app.auth import get_optional_user
from app import guest_store
from app.schemas import AnalysisRequest, AnalysisResponse
from app.services.matching import analyze_match, analyze_requirements, build_evidence
>>>>>>> main

router = APIRouter(prefix="/analyses", tags=["analyses"])
matching_service = MatchingService()


<<<<<<< HEAD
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
=======
def _create_analysis(
    payload: AnalysisRequest,
    owner_id: str | None,
    guest_id: str | None,
) -> AnalysisResponse:
    resume = (
        database.get_resume(payload.resume_id, owner_id)
        if owner_id
        else guest_store.get("resumes", guest_id or "", payload.resume_id)
    )
    if resume is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="이력서를 찾을 수 없습니다.",
        )

    job = (
        database.get_job(payload.job_id, owner_id)
        if owner_id
        else guest_store.get("jobs", guest_id or "", payload.job_id)
    )
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="채용 공고를 찾을 수 없습니다.",
        )

    result = analyze_match(resume["skills"], job["required_skills"])
    requirement_matches, qualification_recommendations = analyze_requirements(
        resume, job
    )
    result["recommendations"].extend(qualification_recommendations)
    analysis = AnalysisResponse(
        id=str(uuid4()),
        resume_id=payload.resume_id,
        job_id=payload.job_id,
        evidence=build_evidence(resume, job, result["matched_skills"]),
        requirement_matches=requirement_matches,
        **result,
    )
    if owner_id:
        database.insert_analysis(analysis.model_dump(), owner_id)
    else:
        guest_store.insert(
            "analyses", guest_id or "", analysis.model_dump()
        )
    return analysis


@router.post(
    "",
    response_model=AnalysisResponse,
    status_code=status.HTTP_201_CREATED,
    summary="이력서와 채용 공고 분석",
)
def create_analysis(
    payload: AnalysisRequest,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> AnalysisResponse:
    return _create_analysis(
        payload,
        user["id"] if user else None,
        request.state.guest_id,
    )


@router.post("/match", response_model=AnalysisResponse, include_in_schema=False)
def analyze_resume_match(
    payload: AnalysisRequest,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> AnalysisResponse:
    """Backward-compatible alias for the original analysis endpoint."""
    return _create_analysis(
        payload,
        user["id"] if user else None,
        request.state.guest_id,
    )


@router.get(
    "/{analysis_id}",
    response_model=AnalysisResponse,
    summary="분석 결과 조회",
)
def get_analysis(
    analysis_id: str,
    request: Request,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> AnalysisResponse:
    record = (
        database.get_analysis(analysis_id, user["id"])
        if user
        else guest_store.get("analyses", request.state.guest_id, analysis_id)
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="분석 결과를 찾을 수 없습니다.",
        )
    return AnalysisResponse.model_validate(record)
>>>>>>> main
