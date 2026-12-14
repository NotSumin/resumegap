import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BriefcaseBusiness, ChevronDown, FileText, Loader2, LogIn, PenTool, Sparkles } from 'lucide-react';
import { apiRequest } from '../api.js';
import { fromBackendRecord } from '../api/resumeApi.js';
import ReportPage from '../components/ReportPage.jsx';
import CoverLetterFeedbackReport from '../components/CoverLetterFeedbackReport.jsx';

function collectText(value) {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collectText);
  if (value && typeof value === 'object') return Object.values(value).flatMap(collectText);
  return [];
}

function getResumeText(resume) {
  if (!resume) return '';
  return [
    resume.headline,
    resume.summary,
    resume.content,
    ...(resume.skills || []),
    ...collectText(resume.sections),
  ]
    .filter((text) => typeof text === 'string' && text.trim())
    .join('\n');
}

function getJobText(job) {
  if (!job) return '';
  return [
    job.company && `회사: ${job.company}`,
    job.title && `직무: ${job.title}`,
    job.description && `주요 업무:\n${job.description}`,
    job.required_experience && `필요 경력: ${job.required_experience}`,
    job.required_skills?.length && `필수 역량: ${job.required_skills.join(', ')}`,
    job.required_qualifications?.length && `필수 자격요건: ${job.required_qualifications.join(', ')}`,
    job.preferred_qualifications?.length && `우대사항: ${job.preferred_qualifications.join(', ')}`,
  ]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 20_000);
}

function getCoverLetterAnchors(text) {
  const parts = text.split(/(?<=[.!?。？！])(?=\s)|(?<=\n)/u);
  let anchorId = 0;
  const anchors = [];
  let pendingWhitespace = '';

  parts.forEach((displayText) => {
    const anchorText = displayText.trim();
    if (!anchorText) {
      pendingWhitespace += displayText;
      return;
    }
    anchorId += 1;
    anchors.push({
      anchor_id: anchorId,
      text: `${pendingWhitespace}${anchorText}`.trim().slice(0, 1_200),
      display_text: `${pendingWhitespace}${displayText}`,
    });
    pendingWhitespace = '';
  });

  if (pendingWhitespace && anchors.length) {
    anchors[anchors.length - 1].display_text += pendingWhitespace;
  }

  if (!anchors.length) return [];

  const groupSize = Math.ceil(anchors.length / 80);
  return Array.from({ length: Math.ceil(anchors.length / groupSize) }, (_, index) => {
    const group = anchors.slice(index * groupSize, (index + 1) * groupSize);
    return {
      anchor_id: index + 1,
      text: group.map((anchor) => anchor.text).join(' ').slice(0, 1_200),
      display_text: group.map((anchor) => anchor.display_text).join(''),
    };
  });
}

function getResumeSectionAnchors(resume) {
  const sections = resume?.sections || {};
  const contentTag = (tag) => resume?.content?.match(new RegExp(`^\\[${tag}\\]\\s*(.*)$`, 'm'))?.[1] || '';
  const militaryFields = resume?.content?.match(/^\[병역\]\s*(.*)$/m)?.[1]?.split('|').map((field) => field.trim()) || [];
  const formatDates = (section) => [section.start_date, section.end_date].filter(Boolean).join(' ~ ');
  const sectionTexts = [
    {
      section_key: 'profile',
      text: [
        contentTag('지원기업') && `지원기업: ${contentTag('지원기업')}`,
        contentTag('희망직무') && `희망직무: ${contentTag('희망직무')}`,
      ].filter(Boolean).join('\n'),
    },
    {
      section_key: 'education',
      text: (sections.education || [])
        .map((item) => [formatDates(item), item.school, item.field_of_study, item.degree].filter(Boolean).join(' · '))
        .join('\n'),
    },
    {
      section_key: 'experience',
      text: (sections.experience || [])
        .map((item) => [formatDates(item), item.company, item.role, item.description].filter(Boolean).join(' · '))
        .join('\n'),
    },
    {
      section_key: 'projects',
      text: (sections.projects || [])
        .map((item) => [formatDates(item), item.name, item.organization, item.description].filter(Boolean).join(' · '))
        .join('\n'),
    },
    {
      section_key: 'certifications',
      text: (sections.certifications || [])
        .map((item) => [item.name, item.issued_at, item.issuer].filter(Boolean).join(' · '))
        .join('\n'),
    },
    {
      section_key: 'military',
      text: [militaryFields[0], militaryFields[1], militaryFields[3], militaryFields[4]].filter(Boolean).join(' · '),
    },
    {
      section_key: 'skills',
      text: (resume?.skills || []).join(' · '),
    },
    {
      section_key: 'summary',
      text: resume?.summary || '',
    },
  ];

  return sectionTexts.map((section, index) => ({
    anchor_id: index + 1,
    page: 1,
    x_pct: 95,
    y_pct: 12 + index * 10,
    section_key: section.section_key,
    text: `${section.section_key}: ${section.text.slice(0, 1100) || '(내용 없음)'}`,
  }));
}

export default function FeedbackPage({ user, authLoading, onLogin }) {
  const [resumes, setResumes] = useState([]);
  const [resumeId, setResumeId] = useState('');
  const [coverLetters, setCoverLetters] = useState([]);
  const [coverLetterId, setCoverLetterId] = useState('');
  const [jobs, setJobs] = useState([]);
  const [jobId, setJobId] = useState('');
  const [jobUrl, setJobUrl] = useState('');
  const [reportData, setReportData] = useState(null);
  const reportRef = useRef(null);
  const coverLetterReportRef = useRef(null);
  const [coverLetterScrollRequest, setCoverLetterScrollRequest] = useState(0);
  const [isLoadingInputs, setIsLoadingInputs] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCoverLetterReanalyzing, setIsCoverLetterReanalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    if (authLoading) {
      setIsLoadingInputs(true);
      return () => {
        active = false;
      };
    }
    if (!user?.id) {
      setResumes([]);
      setResumeId('');
      setCoverLetters([]);
      setCoverLetterId('');
      setJobs([]);
      setJobId('');
      setIsLoadingInputs(false);
      return () => {
        active = false;
      };
    }

    setIsLoadingInputs(true);
    setErrorMsg('');
    Promise.all([apiRequest('/resumes'), apiRequest('/documents'), apiRequest('/jobs')])
      .then(([resumeRecords, documentRecords, jobRecords]) => {
        if (!active) return;
        // Resume and job endpoints return insertion order; reverse them to show newest first.
        const savedResumes = Array.isArray(resumeRecords) ? [...resumeRecords].reverse() : [];
        const savedCoverLetters = (Array.isArray(documentRecords) ? documentRecords : []).filter(
          (document) => document.title?.startsWith('자소서: ') && document.content?.trim(),
        );
        setResumes(savedResumes);
        setResumeId('');
        setCoverLetters(savedCoverLetters);
        setCoverLetterId('');
        setJobs(Array.isArray(jobRecords) ? [...jobRecords].reverse() : []);
        setJobId('');
      })
      .catch((error) => {
        if (active) setErrorMsg(error.message || '저장된 이력서, 자소서와 채용 공고를 불러오지 못했습니다.');
      })
      .finally(() => {
        if (active) setIsLoadingInputs(false);
      });

    return () => {
      active = false;
    };
  }, [authLoading, user?.id]);

  const selectedResume = resumes.find((resume) => resume.id === resumeId);
  const selectedResumeText = getResumeText(selectedResume);
  const selectedCoverLetter = coverLetters.find((document) => document.id === coverLetterId);
  const selectedCoverLetterText = selectedCoverLetter?.content?.trim() || '';
  const selectedCoverLetterAnchors = getCoverLetterAnchors(selectedCoverLetterText);
  const selectedJob = jobs.find((job) => job.id === jobId);
  const hasResume = Boolean(selectedResumeText.trim());
  const hasCoverLetter = Boolean(selectedCoverLetterText);
  const analysisResult = reportData?.analysis;
  const coverLetterAnalysisResult = reportData?.coverLetterAnalysis;

  useEffect(() => {
    if (!analysisResult && !coverLetterAnalysisResult) return;
    if (coverLetterScrollRequest) return;
    const targetRef = analysisResult ? reportRef : coverLetterReportRef;
    targetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [analysisResult, coverLetterAnalysisResult, coverLetterScrollRequest]);

  useEffect(() => {
    if (coverLetterScrollRequest) {
      coverLetterReportRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [coverLetterScrollRequest]);

  const handleCoverLetterSave = async (content) => {
    const documentId = reportData?.coverLetter?.id;
    if (!documentId) throw new Error('저장된 자기소개서를 찾을 수 없습니다.');

    const updatedDocument = await apiRequest(`/documents/${encodeURIComponent(documentId)}`, {
      method: 'PATCH',
      body: { content },
    });
    setCoverLetters((current) =>
      current.map((document) =>
        document.id === updatedDocument.id ? updatedDocument : document,
      ),
    );
    setReportData((current) =>
      current?.coverLetter?.id === updatedDocument.id
        ? {
            ...current,
            coverLetter: updatedDocument,
            coverLetterAnchors: getCoverLetterAnchors(updatedDocument.content),
          }
        : current,
    );
    setCoverLetterScrollRequest((current) => current + 1);
    return updatedDocument;
  };

  const handleCoverLetterReanalyze = async (contentOverride) => {
    const currentReport = reportData;
    const currentCoverLetter = currentReport?.coverLetter;
    const currentJob = currentReport?.job;
    const coverLetterText = (
      typeof contentOverride === 'string' ? contentOverride : currentCoverLetter?.content || ''
    ).trim();
    if (!currentCoverLetter?.id || !coverLetterText || !currentJob) {
      throw new Error('다시 분석할 자기소개서와 채용 공고를 찾을 수 없습니다.');
    }

    const currentAnchors = getCoverLetterAnchors(coverLetterText);
    setIsCoverLetterReanalyzing(true);
    try {
      const analysis = await apiRequest('/analyses/cover-letter', {
        method: 'POST',
        body: {
          job_text: getJobText(currentJob),
          cover_letter_text: coverLetterText,
          anchors: currentAnchors.map(({ anchor_id, text }) => ({ anchor_id, text })),
        },
      });

      setReportData((current) =>
        current?.coverLetter?.id === currentCoverLetter.id &&
        current?.job?.id === currentJob.id
          ? {
              ...current,
              coverLetterAnalysis: analysis,
              coverLetterAnchors: currentAnchors,
            }
          : current,
      );
      setCoverLetterScrollRequest((current) => current + 1);
      return analysis;
    } finally {
      setIsCoverLetterReanalyzing(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMsg('');
    setCoverLetterScrollRequest(0);
    setReportData(null);

    if (!user?.id) {
      setErrorMsg('로그인 후 AI 코칭을 이용해 주세요.');
      onLogin?.();
      return;
    }

    if (!hasResume && !hasCoverLetter) {
      setErrorMsg('분석할 이력서 또는 자소서 내용을 선택해 주세요.');
      return;
    }

    if (!selectedJob && !jobUrl.trim()) {
      setErrorMsg('저장된 공고를 선택하거나 채용 공고 URL을 입력해 주세요.');
      return;
    }

    let parsedUrl = null;
    if (jobUrl.trim()) {
      try {
        const rawUrl = jobUrl.trim().replace(/[.,;)]*$/, '');
        const absoluteUrl = rawUrl.startsWith('//')
          ? `https:${rawUrl}`
          : /^[a-z][a-z0-9+.-]*:\/\//i.test(rawUrl)
            ? rawUrl
            : `https://${rawUrl}`;
        parsedUrl = new URL(absoluteUrl);
      } catch {
        setErrorMsg('채용 공고 주소를 확인해 주세요. 예: https://www.saramin.co.kr/...');
        return;
      }
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        setErrorMsg('채용 공고 URL은 http 또는 https 주소여야 합니다.');
        return;
      }
      setJobUrl(parsedUrl.toString());
    }

    setIsSubmitting(true);
    try {
      let coachingJob = selectedJob;
      if (parsedUrl) {
        const parsedPosting = await apiRequest('/jobs/parse-url', {
          method: 'POST',
          body: {
            url: parsedUrl.toString(),
            resume_skills: selectedResume?.skills || [],
            resume_summary: selectedResume?.summary || selectedResume?.content || selectedCoverLetterText.slice(0, 4_000),
          },
        });
        coachingJob = parsedPosting.job;
      }
      if (!coachingJob) throw new Error('채용 공고를 불러오지 못했습니다.');

      const [analysis, coverLetterAnalysis] = await Promise.all([
        hasResume
          ? apiRequest('/analyses', {
              method: 'POST',
              body: {
                resume_id: selectedResume.id,
                job_id: coachingJob.id,
              },
            })
          : Promise.resolve(null),
        hasCoverLetter
          ? apiRequest('/analyses/cover-letter', {
              method: 'POST',
              body: {
                job_text: getJobText(coachingJob),
                cover_letter_text: selectedCoverLetterText,
                anchors: selectedCoverLetterAnchors.map(({ anchor_id, text }) => ({ anchor_id, text })),
              },
            })
          : Promise.resolve(null),
      ]);

      setReportData({
        analysis,
        resume: hasResume ? selectedResume : null,
        visualResume: hasResume ? fromBackendRecord(selectedResume) : null,
        visualResumeAnchors: hasResume ? getResumeSectionAnchors(selectedResume) : [],
        job: coachingJob,
        coverLetterAnalysis,
        coverLetter: hasCoverLetter ? selectedCoverLetter : null,
        coverLetterAnchors: hasCoverLetter ? selectedCoverLetterAnchors : [],
      });
    } catch (error) {
      setErrorMsg(error.message || 'AI 코칭을 완료하지 못했습니다.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center gap-2 text-sm font-semibold text-[#546657]">
        <Loader2 className="w-5 h-5 animate-spin text-[#2f6f44]" />
        계정 정보를 확인하고 있어요…
      </div>
    );
  }

  if (!user?.id) {
    return (
      <div className="space-y-10 pb-16">
        <section className="relative overflow-hidden rounded-[28px] border border-emerald-100 bg-gradient-to-br from-[#f1fbf5] via-white to-[#f7f4ff] p-6 sm:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full bg-emerald-100/70 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-5">
            <div className="max-w-none">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-emerald-800 shadow-sm">
                <Sparkles className="w-4 h-4 text-emerald-700" />
                <span>AI 이력서 · 자소서 맞춤 코칭</span>
              </div>
              <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                이력서와 자소서를 <span className="text-emerald-700">채용 공고에 맞춰</span> 개선해 보세요
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-600 lg:whitespace-nowrap">
                저장된 이력서 또는 자소서와 채용 공고를 선택해 분석합니다. 로그인 후 이용해 주세요.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-[#d7e2d8] bg-white p-8 text-center shadow-xs space-y-4">
          <h2 className="text-lg font-extrabold text-[#162419]">로그인이 필요합니다</h2>
          <p className="text-sm text-[#546657]">저장된 이력서나 자소서를 선택하려면 먼저 로그인해 주세요.</p>
          <button
            type="button"
            onClick={onLogin}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2f6f44] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-[#245a36]"
          >
            <LogIn className="w-4 h-4" />
            로그인 / 회원가입
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-16">
      <section className="relative overflow-hidden rounded-[28px] border border-emerald-100 bg-gradient-to-br from-[#f1fbf5] via-white to-[#f7f4ff] p-6 sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full bg-emerald-100/70 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-none">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-emerald-800 shadow-sm">
              <Sparkles className="w-4 h-4 text-emerald-700" />
              <span>AI 이력서 · 자소서 맞춤 코칭</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              이력서와 자소서를 <span className="text-emerald-700">채용 공고에 맞춰</span> 개선해 보세요
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600 lg:whitespace-nowrap">
              이력서 또는 자소서와 저장된 채용 공고를 선택하면, 선택한 자료에 대해서만 AI 맞춤 피드백을 제공합니다.
            </p>
          </div>
        </div>
      </section>

      {errorMsg && (
        <div role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-[#d7e2d8] p-6 md:p-8 shadow-xs space-y-6">
        <div className="space-y-2">
          <label htmlFor="job-posting" className="flex items-center gap-2 text-sm font-extrabold text-[#162419]">
            <BriefcaseBusiness className="h-4 w-4 text-[#2f6f44]" />
            채용 공고
          </label>
          <div className="relative">
            <select
              id="job-posting"
              value={jobId}
              onChange={(event) => { setJobId(event.target.value); setJobUrl(''); }}
              disabled={isLoadingInputs}
              className="w-full appearance-none rounded-xl border border-[#c7d6c9] bg-[#fbfdfb] py-3 pl-4 pr-12 text-sm text-[#162419] outline-none focus:border-[#2f6f44] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">저장된 채용 공고 선택</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.company} · {job.title}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#718174]" />
          </div>
          {jobs.length === 0 && !isLoadingInputs ? (
            <p className="text-xs text-[#718174]">
              저장된 채용 공고가 없습니다. URL을 입력해 분석할 수 있습니다.{' '}
              <Link to="/mypage" className="font-bold text-[#2f6f44] underline">
                마이페이지에서 등록
              </Link>
            </p>
          ) : (
            <p className="text-xs text-[#718174]">저장된 공고를 선택하거나 아래에 공고 URL을 입력해 주세요.</p>
          )}
          <div className="relative">
            <input
              id="job-posting-url"
              type="url"
              value={jobUrl}
              onChange={(event) => { setJobUrl(event.target.value); if (event.target.value) setJobId(''); }}
              placeholder="또는 채용 공고 URL을 입력하세요"
              disabled={isLoadingInputs}
              className="w-full rounded-xl border border-[#c7d6c9] bg-[#fbfdfb] py-3 pl-4 pr-4 text-sm text-[#162419] outline-none focus:border-[#2f6f44] disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="resume-selection" className="flex items-center gap-2 text-sm font-extrabold text-[#162419]">
                <FileText className="h-4 w-4 text-[#2f6f44]" />
                이력서
              </label>
              {isLoadingInputs ? (
                <div className="flex items-center gap-2 py-3 text-sm text-[#546657]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  저장된 이력서를 불러오는 중…
                </div>
              ) : resumes.length ? (
                <div className="relative">
                  <select
                    id="resume-selection"
                    value={resumeId}
                    onChange={(event) => setResumeId(event.target.value)}
                    className="w-full appearance-none rounded-xl border border-[#c7d6c9] bg-[#fbfdfb] py-3 pl-4 pr-12 text-sm text-[#162419] outline-none focus:border-[#2f6f44]"
                  >
                    <option value="">이력서 선택 안 함</option>
                    {resumes.map((resume) => (
                      <option key={resume.id} value={resume.id}>
                        {resume.headline || resume.name || '제목 없는 이력서'}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#546657]"
                  />
                </div>
              ) : (
                <div className="rounded-2xl bg-[#f4f7f4] p-4 text-sm text-[#546657]">
                  저장된 이력서가 없습니다. 자소서만으로도 분석할 수 있습니다.
                  <Link to="/resume-builder" className="ml-2 inline-flex items-center gap-1 font-bold text-[#2f6f44] hover:underline">
                    이력서 작성하기 <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>

            {selectedResume && (
              <div className="space-y-2 rounded-2xl border border-[#e3f0e5] bg-[#f4f7f4] p-4">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#162419]">
                  <FileText className="h-4 w-4 text-[#2f6f44]" />
                  {selectedResume.headline || selectedResume.name || '선택한 이력서'}
                </div>
                {selectedResume.summary && (
                  <p className="text-xs leading-relaxed text-[#546657]">{selectedResume.summary}</p>
                )}
                {selectedResume.skills?.length > 0 && (
                  <p className="text-xs text-[#546657]">
                    보유 역량: {selectedResume.skills.join(', ')}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="cover-letter-selection" className="flex items-center gap-2 text-sm font-extrabold text-[#162419]">
                <PenTool className="h-4 w-4 text-[#2f6f44]" />
                자소서
              </label>
              {isLoadingInputs ? (
                <div className="flex items-center gap-2 py-3 text-sm text-[#546657]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  저장된 자소서를 불러오는 중…
                </div>
              ) : coverLetters.length ? (
                <div className="relative">
                  <select
                    id="cover-letter-selection"
                    value={coverLetterId}
                    onChange={(event) => setCoverLetterId(event.target.value)}
                    className="w-full appearance-none rounded-xl border border-[#c7d6c9] bg-[#fbfdfb] py-3 pl-4 pr-12 text-sm text-[#162419] outline-none focus:border-[#2f6f44]"
                  >
                    <option value="">자소서 선택 안 함</option>
                    {coverLetters.map((document) => (
                      <option key={document.id} value={document.id}>
                        {document.title.replace(/^자소서:\s*/, '')}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#546657]"
                  />
                </div>
              ) : (
                <div className="rounded-2xl bg-[#f4f7f4] p-4 text-sm text-[#546657]">
                  저장된 자소서가 없습니다.
                  <Link to="/cover-letter" className="ml-2 inline-flex items-center gap-1 font-bold text-[#2f6f44] hover:underline">
                    자소서 작성하기 <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>

            {selectedCoverLetter && (
              <div className="space-y-2 rounded-2xl border border-[#e3f0e5] bg-[#f4f7f4] p-4">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#162419]">
                  <FileText className="h-4 w-4 text-[#2f6f44]" />
                  {selectedCoverLetter.title.replace(/^자소서:\s*/, '')}
                </div>
                <p className="line-clamp-4 whitespace-pre-wrap break-words text-xs leading-relaxed text-[#546657]">
                  {selectedCoverLetterText}
                </p>
              </div>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={
            isLoadingInputs ||
            (!jobId && !jobUrl.trim()) ||
            (!resumeId && !coverLetterId) ||
            isSubmitting ||
            isCoverLetterReanalyzing
          }
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2f6f44] px-5 py-3.5 text-sm font-extrabold text-white transition hover:bg-[#245a36] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting || isCoverLetterReanalyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              공고와 선택한 자료를 분석하고 있어요…
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              AI 맞춤 코칭 받기
            </>
          )}
        </button>
      </form>

      {(isSubmitting || isCoverLetterReanalyzing) && (
        <div
          role="status"
          aria-live="polite"
          aria-label={isCoverLetterReanalyzing ? '자기소개서 재분석 중' : 'AI 맞춤 코칭 분석 중'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs print:hidden"
        >
          <div className="w-full max-w-md space-y-5 rounded-3xl border border-[#b5d9be] bg-[#fbfdfb] p-7 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e3f0e5] text-[#2f6f44]">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-black text-[#162419]">
                {isCoverLetterReanalyzing
                  ? '자기소개서를 다시 분석하고 있습니다'
                  : 'AI 맞춤 코칭을 준비하고 있습니다'}
              </h3>
              <p className="text-xs leading-relaxed text-[#546657]">
                {isCoverLetterReanalyzing
                  ? '저장된 자기소개서를 채용 공고와 다시 대조하고 있어요.'
                  : '선택한 이력서·자소서와 채용 공고의 조건을 대조하고 있어요.'}
              </p>
            </div>
            <div className="space-y-2 rounded-2xl border border-[#dfeadf] bg-[#f4f7f4] p-4 text-left text-xs">
              <p className="flex items-center gap-2 font-bold text-[#546657]">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px]">1</span>
                {isCoverLetterReanalyzing ? '저장된 자기소개서를 확인하고 있어요' : '선택한 자료를 확인하고 있어요'}
              </p>
              <p className="flex items-center gap-2 font-bold text-[#546657]">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px]">2</span>
                {isCoverLetterReanalyzing ? '채용 공고 요건과 다시 비교하고 있어요' : '공고 요건과의 매칭 항목을 분석하고 있어요'}
              </p>
              <p className="flex items-center gap-2 font-bold text-[#546657]">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px]">3</span>
                {isCoverLetterReanalyzing ? '새로운 자소서 피드백을 만들고 있어요' : '맞춤 개선 피드백을 생성하고 있어요'}
              </p>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e3f0e5]">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-[#2f6f44]" />
            </div>
          </div>
        </div>
      )}

      {reportData?.analysis && (
        <div ref={reportRef} className="scroll-mt-44">
          <ReportPage
            key={reportData.analysis.id}
            reportData={reportData}
            onReset={() => setReportData(null)}
          />
        </div>
      )}
      {reportData?.coverLetterAnalysis && (
        <div ref={coverLetterReportRef} className="scroll-mt-44">
          <CoverLetterFeedbackReport
            report={reportData.coverLetterAnalysis}
            job={reportData.job}
            coverLetter={reportData.coverLetter}
            anchors={reportData.coverLetterAnchors}
            onSaveCoverLetter={handleCoverLetterSave}
            onReanalyze={handleCoverLetterReanalyze}
          />
        </div>
      )}
    </div>
  );
}
