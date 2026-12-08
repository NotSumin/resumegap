// FastAPI 백엔드 연동 전용 비동기 API 클라이언트
async function postJson(endpoint, payload, fallbackFn) {
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    // 백엔드 서버가 아직 실행 전일 경우 프론트엔드 단독 테스트용 폴백 실행
    return fallbackFn();
  }
}

// 1. 이력서 일반 진단 API (POST /api/resume/diagnose)
export const diagnoseResumeApi = (resumeData, fallbackFn) =>
  postJson('/api/resume/diagnose', resumeData, fallbackFn);

// 2. 자소서 일반 맞춤법·문장 코칭 API (POST /api/cover-letter/coach)
export const coachCoverLetterApi = (itemData, fallbackFn) =>
  postJson('/api/cover-letter/coach', itemData, fallbackFn);

// 3. 기업 공고 URL 맞춤 분석 API (POST /api/analyze/job)
export const analyzeJobMatchApi = (analyzePayload, fallbackFn) =>
  postJson('/api/analyze/job', analyzePayload, fallbackFn);
