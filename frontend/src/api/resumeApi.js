import { apiRequest, apiUpload } from '../api.js';
import { normalizeSkill } from '../utils/resumeSkills';

const STORAGE_PREFIX = 'goodvibe_resumes_';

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
  const parts = periodStr.split(/\s*(?:~|～|〜|–|—)\s*|\s+-\s+/).map((s) => s.trim());
  return { start_date: parts[0] || null, end_date: parts[1] || null };
}

function maskResidentNumber(value = '') {
  return String(value).replace(/(\d{6})\s*-?\s*[1-8]\d{6}\b/g, '$1-*******');
}

export function toBackendPayload(form) {
  const skillsArr = (form.programSkills || [])
    .map(normalizeSkill)
    .filter((p) => p.name)
    .map((p) => `${p.name}(${p.level})`);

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
      issuer: cert.issuer || '',
      number: (cert.number || '').trim(),
      issued_at: cert.date || null,
    }));

  const m = form.military || {};
  const fields = [m.period, m.branch, m.specialty, m.rank, m.status];
  const militaryLine = fields.some(Boolean) ? `[병역] ${fields.join(' | ')}` : '';

  const profileLines = [
    form.profile?.targetCompany ? `[지원기업] ${form.profile.targetCompany}` : '',
    form.profile?.targetRole ? `[희망직무] ${form.profile.targetRole}` : '',
    form.profile?.birth ? `[생년월일] ${maskResidentNumber(form.profile.birth)}` : '',
    form.profile?.phone ? `[연락처] ${form.profile.phone}` : '',
    form.profile?.email ? `[이메일] ${form.profile.email}` : '',
    form.profile?.address ? `[주소] ${form.profile.address}` : '',
    militaryLine,
    form.summary ? `\n[핵심요약]\n${form.summary}` : '',
  ].filter(Boolean);
  const formatPeriod = (start, end) => [start, end].filter(Boolean).join(' ~ ');
  const structuredLines = [
    ...education.map((item) => `[학력] ${[formatPeriod(item.start_date, item.end_date), item.school, item.field_of_study, item.degree].filter(Boolean).join(' | ')}`),
    ...experience.map((item) => `[경력] ${[formatPeriod(item.start_date, item.end_date), item.company, item.role, item.description].filter(Boolean).join(' | ')}`),
    ...projects.map((item) => `[활동] ${[formatPeriod(item.start_date, item.end_date), item.name, item.organization, item.description].filter(Boolean).join(' | ')}`),
    ...certifications.map((item) => `[자격증] ${[item.name, item.issued_at, item.issuer, item.number].filter(Boolean).join(' | ')}`),
  ];

  return {
    name: (form.profile?.name || '지원자').trim(),
    headline: (form.title || form.profile?.targetRole || '표준 이력서').trim(),
    summary: (form.summary || '').trim(),
    content: [...profileLines, ...structuredLines].join('\n').slice(0, 20_000),
    photo: form.profile?.photo || '',
    skills: skillsArr,
    sections: { education, experience, projects, certifications },
  };
}
export function readCertificate(cert) {
  const issuer = cert.issuer || '';
  // Older records stored the number in parentheses after the issuer.
  const legacy = cert.number == null && issuer.match(/(?:^|\s)\(([^()]*\d[^()]*)\)\s*$/);
  return {
    name: cert.name || '',
    date: cert.issued_at || '',
    number: legacy ? legacy[1] : cert.number || '',
    issuer: legacy ? issuer.slice(0, legacy.index).trim() : issuer,
  };
}

export function fromBackendRecord(rec) {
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

  const certificates = (sec.certifications || []).map(readCertificate);

  const militaryMatch = content.match(/^\[병역\]\s*(.*)$/m);
  const militaryFields = militaryMatch
    ? militaryMatch[1].split('|').map((field) => field.trim())
    : [];
  const programSkills = (rec.skills || []).map(normalizeSkill);

  return {
    id: rec.id,
    title: rec.headline || '저장된 이력서',
    profile: {
      name: rec.name || '',
      birth: maskResidentNumber(extractTag('생년월일')),
      phone: extractTag('연락처'),
      email: extractTag('이메일'),
      address: extractTag('주소'),
      targetCompany: extractTag('지원기업'),
      targetRole: extractTag('희망직무') || rec.headline || '',
      photo: rec.photo || '',
    },
    educations: educations.length ? educations : [{ school: '', major: '', period: '', status: '졸업' }],
    careers: careers.length ? careers : [{ company: '', role: '', period: '', duties: '' }],
    activities: activities.length ? activities : [{ period: '', title: '', content: '', org: '' }],
    certificates: certificates.length ? certificates : [{ name: '', date: '', number: '', issuer: '' }],
    military: {
      period: militaryFields[0] || '',
      branch: militaryFields[1] || '',
      specialty: militaryFields[2] || '',
      rank: militaryFields[3] || '',
      status: militaryFields[4] || '',
    },
    programSkills: programSkills.length ? programSkills : [{ name: '', level: '중' }],
    summary: rec.summary || '',
  };
}

export async function saveResumeApi(userId, form) {
  const uid = userId || 'guest';
  const payload = toBackendPayload(form);
  try {
    const isUpdate = Boolean(form.id) && !String(form.id).startsWith('local_');
    const path = isUpdate ? `/resumes/${encodeURIComponent(form.id)}` : '/resumes';
    const record = await apiRequest(path, { method: isUpdate ? 'PATCH' : 'POST', body: payload });
    return fromBackendRecord(record);
  } catch (error) {
    // Authenticated records must never silently fall back to browser-only storage.
    if (uid !== 'guest') throw error;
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
  const data = await apiRequest('/resumes');
  return Array.isArray(data) ? data.map(fromBackendRecord) : [];
}

export async function deleteResumeApi(userId, resumeId) {
  const uid = userId || 'guest';
  if (String(resumeId).startsWith('local_')) {
    const filtered = getLocalList(uid).filter((item) => item.id !== resumeId);
    setLocalList(uid, filtered);
    return;
  }
  await apiRequest(`/resumes/${encodeURIComponent(resumeId)}`, { method: 'DELETE' });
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
  return apiRequest('/resumes/suggest-title', { method: 'POST', body: payload });
}

export async function diagnoseResumeApi(form) {
  const payload = toBackendPayload(form);
  delete payload.photo;
  return apiRequest('/resumes/diagnose', { method: 'POST', body: payload });
}

export async function extractPdfResumeApi(file) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('use_ai', 'true');
  return apiUpload('/resumes/extract', formData);
}
