const STORAGE_PREFIX = 'goodvibe_resumes_';

function getAuthHeaders() {
  const token = localStorage.getItem('access_token') || localStorage.getItem('token');
  return token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };
}

function getLocalList(userId) {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId || 'guest'}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function setLocalList(userId, list) {
  localStorage.setItem(`${STORAGE_PREFIX}${userId || 'guest'}`, JSON.stringify(list));
}

function splitPeriod(periodStr) {
  if (!periodStr) return { start_date: null, end_date: null };
  const parts = periodStr.split(/[~-]/).map((s) => s.trim());
  return { start_date: parts[0] || null, end_date: parts[1] || null };
}

function toBackendPayload(form) {
  const skillsArr = (form.programSkills || [])
    .filter((p) => p.name && p.name.trim())
    .map((p) => `${p.name.trim()}(${p.level})`);

  const education = (form.educations || [])
    .filter((e) => e.school && e.school.trim())
    .map((e) => {
      const { start_date, end_date } = splitPeriod(e.period);
      return {
        school: e.school.trim(),
        degree: e.status || '',
        field_of_study: e.major || '',
        start_date,
        end_date,
        description: '',
      };
    });

  const experience = (form.careers || [])
    .filter((c) => c.company && c.company.trim())
    .map((c) => {
      const { start_date, end_date } = splitPeriod(c.period);
      return {
        company: c.company.trim(),
        role: (c.role || '담당자').trim(),
        start_date,
        end_date,
        description: c.duties || '',
        achievements: [],
        personal_contributions: [],
      };
    });

  const projects = (form.activities || [])
    .filter((a) => a.title && a.title.trim())
    .map((a) => {
      const { start_date, end_date } = splitPeriod(a.period);
      return {
        name: a.title.trim(),
        organization: a.org || '',
        start_date,
        end_date,
        description: a.content || '',
        team_result: '',
        personal_contribution: '',
        skills: [],
      };
    });

  const certifications = (form.certificates || [])
    .filter((cert) => cert.name && cert.name.trim())
    .map((cert) => ({
      name: cert.name.trim(),
      issuer: cert.number ? `${cert.issuer || ''} (${cert.number})`.trim() : cert.issuer || '',
      issued_at: cert.date || null,
    }));

  const m = form.military || {};
  const militaryLine = m.status
    ? `[병역] ${m.period || ''} | ${m.branch || ''} | ${m.specialty || ''} | ${m.rank || ''} | ${m.status}`
    : '';

  const profileLines = [
    form.profile?.targetCompany ? `[지원기업] ${form.profile.targetCompany}` : '',
    form.profile?.targetRole ? `[희망직무] ${form.profile.targetRole}` : '',
    form.profile?.birth ? `[생년월일] ${form.profile.birth}` : '',
    form.profile?.phone ? `[연락처] ${form.profile.phone}` : '',
    form.profile?.email ? `[이메일] ${form.profile.email}` : '',
    form.profile?.address ? `[주소] ${form.profile.address}` : '',
    militaryLine,
    form.summary ? `\n[핵심요약]\n${form.summary}` : '',
  ].filter(Boolean);

  return {
    name: (form.profile?.name || '지원자').trim(),
    headline: (form.title || form.profile?.targetRole || '표준 이력서').trim(),
    summary: (form.summary || '').trim(),
    content: profileLines.join('\n'),
    skills: skillsArr,
    sections: { education, experience, projects, certifications },
  };
}
function fromBackendRecord(rec) {
  const sec = rec.sections || {};
  const content = rec.content || '';
  const extractTag = (tag) => {
    const match = content.match(new RegExp(`\\[${tag}\\]\\s*(.+)`));
    return match ? match[1].trim() : '';
  };

  const educations = (sec.education || []).map((e) => ({
    school: e.school || '',
    major: e.field_of_study || '',
    period: [e.start_date, e.end_date].filter(Boolean).join(' ~ '),
    status: e.degree || '졸업',
  }));

  const careers = (sec.experience || []).map((c) => ({
    company: c.company || '',
    role: c.role || '',
    period: [c.start_date, c.end_date].filter(Boolean).join(' ~ '),
    duties: c.description || '',
  }));

  const activities = (sec.projects || []).map((p) => ({
    period: [p.start_date, p.end_date].filter(Boolean).join(' ~ '),
    title: p.name || '',
    content: p.description || '',
    org: p.organization || '',
  }));

  const certificates = (sec.certifications || []).map((cert) => ({
    name: cert.name || '',
    date: cert.issued_at || '',
    number: '',
    issuer: cert.issuer || '',
  }));

  const programSkills = (rec.skills || []).map((s) => {
    const m = s.match(/^(.+?)\((상|중|하)\)$/);
    return m ? { name: m[1], level: m[2] } : { name: s, level: '중' };
  });

  return {
    id: rec.id,
    title: rec.headline || '저장된 이력서',
    profile: {
      name: rec.name || '',
      birth: extractTag('생년월일'),
      phone: extractTag('연락처'),
      email: extractTag('이메일'),
      address: extractTag('주소'),
      targetCompany: extractTag('지원기업'),
      targetRole: extractTag('희망직무') || rec.headline || '',
      photo: '',
    },
    educations: educations.length ? educations : [{ school: '', major: '', period: '', status: '졸업' }],
    careers: careers.length ? careers : [{ company: '', role: '', period: '', duties: '' }],
    activities: activities.length ? activities : [{ period: '', title: '', content: '', org: '' }],
    certificates: certificates.length ? certificates : [{ name: '', date: '', number: '', issuer: '' }],
    military: { period: '', branch: '', specialty: '', rank: '', status: '군필' },
    programSkills: programSkills.length ? programSkills : [{ name: '', level: '중' }],
    summary: rec.summary || '',
  };
}

export async function saveResumeApi(userId, form) {
  const uid = userId || 'guest';
  const payload = toBackendPayload(form);
  try {
    const isUpdate = Boolean(form.id) && !String(form.id).startsWith('local_');
    const url = isUpdate ? `/api/resumes/${encodeURIComponent(form.id)}` : '/api/resumes';
    const method = isUpdate ? 'PATCH' : 'POST';
    const res = await fetch(url, { method, headers: getAuthHeaders(), body: JSON.stringify(payload) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return fromBackendRecord(await res.json());
  } catch {
    const list = getLocalList(uid);
    const id = form.id || `local_${Date.now()}`;
    const savedItem = { ...form, id, updated_at: new Date().toISOString() };
    const idx = list.findIndex((item) => item.id === id);
    if (idx >= 0) list[idx] = savedItem;
    else list.unshift(savedItem);
    setLocalList(uid, list);
    return savedItem;
  }
}

export async function fetchResumesApi(userId) {
  const uid = userId || 'guest';
  try {
    const res = await fetch('/api/resumes', { headers: getAuthHeaders() });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data.map(fromBackendRecord) : [];
  } catch {
    return getLocalList(uid);
  }
}

export async function deleteResumeApi(userId, resumeId) {
  const uid = userId || 'guest';
  const filtered = getLocalList(uid).filter((item) => item.id !== resumeId);
  setLocalList(uid, filtered);
}

export async function suggestResumeTitlesApi(form) {
  const payload = {
    name: form.profile?.name || '지원자',
    company: form.profile?.targetCompany || '',
    headline: form.title || form.profile?.targetRole || '',
    summary: form.summary || '',
    position: form.profile?.targetRole || '',
    skills: (form.programSkills || []).map((p) => p.name).filter(Boolean),
    experiences: form.careers.map((c) => `${c.company} ${c.duties}`.trim()).filter(Boolean),
  };
  const res = await fetch('/api/resumes/suggest-title', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('제목 추천 요청 실패');
  return await res.json();
}

export async function diagnoseResumeApi(form) {
  const payload = toBackendPayload(form);
  const res = await fetch('/api/resumes/diagnose', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('진단 요청 실패');
  return await res.json();
}

export async function extractPdfResumeApi(file) {
  const formData = new FormData();
  formData.append('file', file);
  const token = localStorage.getItem('access_token') || localStorage.getItem('token');
  const res = await fetch('/api/resumes/extract', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  if (!res.ok) throw new Error('문서 추출 실패');
  return await res.json();
}
