const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include', // Important for resumegap_guest cookie!
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `요청 실패 (${res.status})`);
  }
  return res.json();
}

// 1. 이력서 등록 -> resume_id 반환
export function createResume({ name = '지원자', summary, content, skills }) {
  return request('/resumes', {
    method: 'POST',
    body: JSON.stringify({
      name,
      summary,
      content,
      skills,
    }),
  });
}

// 2. 채용 공고 등록 -> job_id 반환
export function createJob({
  company,
  title,
  description,
  content = '',
  required_skills = [],
  required_qualifications = [],
  preferred_qualifications = [],
  source_url = null,
  company_info = '',
}) {
  return request('/jobs', {
    method: 'POST',
    body: JSON.stringify({
      company,
      title,
      description,
      content,
      required_skills,
      required_qualifications,
      preferred_qualifications,
      source_url,
      company_info,
    }),
  });
}

// 3. 매칭 & 갭 분석 실행 -> analysis_id 및 결과 반환
export function createAnalysis({ resume_id, job_id }) {
  return request('/analyses', {
    method: 'POST',
    body: JSON.stringify({ resume_id, job_id }),
  });
}