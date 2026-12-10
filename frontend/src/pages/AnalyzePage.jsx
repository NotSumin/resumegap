import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, apiUpload } from '../api.js';
// 1. Add ChevronDown, ChevronUp to lucide-react imports:
import {
  UploadCloud, CheckCircle2, Loader2, Sparkles, X, HeartHandshake,
  ArrowRight, ThumbsUp, AlertCircle, Link2, Target, Compass,
  FileText, Globe, AlertTriangle, CheckSquare, ChevronDown, ChevronUp
} from 'lucide-react';

const STEPS = [
  { step: 1, text: '이력서의 강점과 보완할 점을 꼼꼼히 분석하고 있어요' },
  { step: 2, text: '채용 공고의 요구 조건별 충족 여부를 점검하고 있어요' },
  { step: 3, text: '조건 일치도 참고치와 역량 보완 가이드를 생성하고 있어요' },
];

const STATUS_BADGE = {
  matched: {
    label: '충족',
    style: { backgroundColor: '#d1fae5', color: '#065f46', borderColor: '#6ee7b7' },
  },
  partial: {
    label: '일부 충족',
    style: { backgroundColor: '#e2ffeb', color: '#4b6356', borderColor: '#93e4ac' },
  },
  missing: {
    label: '보완 필요',
    style: { backgroundColor: '#fff1f2', color: '#be123c', borderColor: '#fecdd3' },
  },
  review: {
    label: '확인 필요',
    style: { backgroundColor: '#fefce8', color: '#a16207', borderColor: '#fef08a' },
  },
};

export default function AnalyzePage() {
  const [openSections, setOpenSections] = useState({
    official: false,
    strategy: false,
  });

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const navigate = useNavigate();
  const workspaceRef = useRef(null);

  // [좌측 패널] 이력서 상태
  const [inputTab, setInputTab] = useState('text');
  const [fileName, setFileName] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [skills, setSkills] = useState([]);
  const [summary, setSummary] = useState('');
  const [resumeStrengths, setResumeStrengths] = useState([]);
  const [resumeWeaknesses, setResumeWeaknesses] = useState([]);
  const [pdfFileId, setPdfFileId] = useState('');
  const [pdfAnchors, setPdfAnchors] = useState([]);
  const [isExtractingResume, setIsExtractingResume] = useState(false);
  const [newSkill, setNewSkill] = useState('');

  // [우측 패널] 1. 실제 채용 공고 원문 기준 상태
  const [jobUrl, setJobUrl] = useState('');
  const [extractedJobUrl, setExtractedJobUrl] = useState('');
  const [savedJobId, setSavedJobId] = useState(null);
  const [sourceCheckedAt, setSourceCheckedAt] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [requiredExperience, setRequiredExperience] = useState('');
  const [jobField, setJobField] = useState('');
  const [jobLocation, setJobLocation] = useState('');
  const [requiredCertifications, setRequiredCertifications] = useState([]);
  const [jobSummary, setJobSummary] = useState('');
  const [officialBenefits, setOfficialBenefits] = useState('');
  const [requiredSkills, setRequiredSkills] = useState([]);
  const [requiredQualifications, setRequiredQualifications] = useState([]);
  const [preferredQualifications, setPreferredQualifications] = useState([]);

  // [우측 패널] 2. 외부 사이트 기반 기업 정보 상태
  const [companyInfoCheckedAt, setCompanyInfoCheckedAt] = useState('');
  const [companyInfoSources, setCompanyInfoSources] = useState([]);
  const [companyInfoStatus, setCompanyInfoStatus] = useState('unknown');
  const [dataDiscrepancyNote, setDataDiscrepancyNote] = useState('');
  const [companyDetails, setCompanyDetails] = useState(null);

  // [우측 패널] 3. 요구 조건별 충족도 & 보완 전략 상태
  const [jobStrategy, setJobStrategy] = useState('');
  const [previewMatch, setPreviewMatch] = useState(null);

  const [isFetchingJob, setIsFetchingJob] = useState(false);
  const [isExtractingJob, setIsExtractingJob] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const addSkill = (e) => {
    if (e.key === 'Enter' && newSkill.trim()) {
      e.preventDefault();
      if (!skills.includes(newSkill.trim())) {
        setSkills([...skills, newSkill.trim()]);
      }
      setNewSkill('');
    }
  };

  // PDF·Word·Excel·한글 파일 또는 텍스트에서 기술 스택·강점·보완점 자동 추출
  const extractResumeFromSource = async ({ file = null, text = '' }) => {
    setIsExtractingResume(true);
    setErrorMsg('');

    try {
      const formData = new FormData();
      if (file) {
        formData.append('file', file);
      } else {
        formData.append('text', text);
      }

      const data = await apiUpload('/resumes/extract', formData);
      if (file && data.extracted_text) {
        setResumeText(data.extracted_text);
      }
      setSummary(data.summary || '');
      setSkills(data.skills || []);
      setResumeStrengths(data.strengths || []);
      setResumeWeaknesses(data.weaknesses || []);
      if (file) {
        setPdfFileId(data.pdf_file_id || '');
        setPdfAnchors(data.pdf_anchors || []);
      } else {
        setPdfFileId('');
        setPdfAnchors([]);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsExtractingResume(false);
    }
  };

  const handlePdfUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('이력서 파일은 10MB 이하로 첨부해 주세요.');
      e.target.value = '';
      return;
    }
    setFileName(file.name);
    extractResumeFromSource({ file });
  };

  // 직접 입력 탭에서 입력 후 1.2초 멈추면 자동으로 기술 스택 추출
  useEffect(() => {
    if (inputTab !== 'text' || resumeText.trim().length < 20) return;
    const timer = setTimeout(() => {
      extractResumeFromSource({ text: resumeText.trim() });
    }, 1200);
    return () => clearTimeout(timer);
  }, [resumeText, inputTab]);

  // [연동 1] 공고 URL AI 분석 + 요구 조건별 즉시 매칭 미리보기
  const handleExtractJobUrl = async () => {
    if (!jobUrl.trim()) {
      setErrorMsg('공고 내용을 가져올 URL을 입력해 주세요.');
      return;
    }
    setIsExtractingJob(true);
    setErrorMsg('');
    try {
      const requestedUrl = jobUrl.trim();
      const extracted = await apiRequest('/jobs/extract-url', { method: 'POST', body: { url: requestedUrl } });
      const resolvedUrl = extracted.source_url || requestedUrl;
      setJobUrl(resolvedUrl);
      setExtractedJobUrl(resolvedUrl);
      setCompanyName(extracted.company || '');
      setJobTitle(extracted.title || '');
      setJobSummary((extracted.description || '').slice(0, 5_000));
      setSavedJobId(null);
      setRequiredSkills([]);
      setRequiredQualifications([]);
      setPreferredQualifications([]);
      setOfficialBenefits('공고 원문에서 별도로 확인해 주세요.');
      setErrorMsg('공고 본문을 가져왔습니다. 회사명과 직무명을 확인한 뒤 필요하면 [공고 분석]을 눌러 요건을 정리하세요.');
    } catch (err) {
      setErrorMsg(err.message || '공고 URL에서 내용을 가져오지 못했습니다.');
    } finally {
      setIsExtractingJob(false);
    }
  };

  const handleAnalyzeJobUrl = async () => {
    if (!jobUrl.trim()) {
      setErrorMsg('분석할 채용 공고 URL을 입력해 주세요.');
      return;
    }
    setIsFetchingJob(true);
    setErrorMsg('');

    try {
      const effectiveContent = resumeText.trim() || summary.trim();
      const data = await apiRequest('/jobs/parse-url', {
        method: 'POST',
        body: {
          url: jobUrl.trim(),
          resume_skills: skills,
          resume_summary: effectiveContent,
          posting_text: extractedJobUrl === jobUrl.trim() ? jobSummary.trim() : '',
        },
      });

      const { job, analysis, source_checked_at, company_info_checked_at } = data;
      setSavedJobId(job.id);
      setSourceCheckedAt(source_checked_at || '');
      setCompanyInfoCheckedAt(company_info_checked_at || '');

      // 1. 실제 공고 원문 기준
      setCompanyName(analysis.company || '');
      setJobTitle(analysis.title || '');
      setRequiredExperience(analysis.required_experience || '공고 미기재');
      setJobField(analysis.job_field || '공고 미기재');
      setJobLocation(analysis.location || '공고 미기재');
      setRequiredCertifications(analysis.required_certifications || []);
      setJobSummary(analysis.description || '');
      setOfficialBenefits(analysis.official_benefits || '공고 원문 미기재');
      setRequiredSkills(analysis.required_skills || []);
      setRequiredQualifications(analysis.required_qualifications || []);
      setPreferredQualifications(analysis.preferred_qualifications || []);

      // 2. 외부 기업 정보 & 출처/차이 안내
      setCompanyInfoSources(analysis.company_info_sources || []);
      setCompanyInfoStatus(analysis.company_info_status || 'unknown');
      setDataDiscrepancyNote(analysis.data_discrepancy_note || '');
      setCompanyDetails({
        salary_and_bonus: analysis.salary_and_bonus || '자료 없음',
        external_benefits: analysis.external_benefits || '자료 없음',
        financials: analysis.financials || '자료 없음',
        employee_growth_and_tenure: analysis.employee_growth_and_tenure || '자료 없음',
        work_life_balance: analysis.work_life_balance || '자료 없음',
        hiring_frequency: analysis.hiring_frequency || '자료 없음',
        recent_news: analysis.recent_news || [],
      });
      setJobStrategy(analysis.ai_strategy || '');

      // 3. 이력서 기술/내용이 입력된 경우에만 조건별 충족 현황 즉시 계산
      if (skills.length > 0 || effectiveContent) {
        const tempResume = await apiRequest('/resumes', {
          method: 'POST',
          body: {
            name: fileName ? fileName.replace(/\.(pdf|docx|xlsx|xls|hwp|hwpx)$/i, '') : '지원자',
            summary: summary.trim(),
            content: effectiveContent,
            skills,
          },
        });
        const matchResult = await apiRequest('/analyses', {
          method: 'POST',
          body: { resume_id: tempResume.id, job_id: job.id },
        });
        setPreviewMatch(matchResult);
      } else {
        setPreviewMatch(null);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsFetchingJob(false);
    }
  };

  // [연동 2] 최종 리포트 페이지로 이동
  const startAnalysis = async () => {
    const effectiveContent = resumeText.trim() || summary.trim();
    if (!effectiveContent && skills.length === 0) {
      setErrorMsg('먼저 이력서 내용이나 보유 기술 스택을 입력해 주세요.');
      return;
    }
    if (!savedJobId && !companyName.trim()) {
      setErrorMsg('먼저 채용 공고 URL을 입력하고 [공고 분석]을 실행해 주세요.');
      return;
    }

    setLoadingStep(1);
    setErrorMsg('');

    try {
      const resume = await apiRequest('/resumes', {
        method: 'POST',
        body: {
          name: fileName ? fileName.replace(/\.(pdf|docx|xlsx|xls|hwp|hwpx)$/i, '') : '지원자',
          summary: summary.trim(),
          content: effectiveContent,
          skills,
        },
      });

      setLoadingStep(2);
      let activeJobId = savedJobId;
      if (!activeJobId) {
        const createdJob = await apiRequest('/jobs', {
          method: 'POST',
          body: {
            company: companyName,
            title: jobTitle,
            description: jobSummary,
            content: jobSummary,
            required_skills: requiredSkills,
            required_qualifications: requiredQualifications,
            preferred_qualifications: preferredQualifications,
            source_url: jobUrl.startsWith('http') ? jobUrl : null,
          },
        });
        activeJobId = createdJob.id;
        setSavedJobId(activeJobId);
      }

      setLoadingStep(3);
      const analysis = await apiRequest('/analyses', {
        method: 'POST',
        body: {
          resume_id: resume.id,
          job_id: activeJobId,
        },
      });

      setLoadingStep(0);
      navigate(`/report/${analysis.id}`, {
        state: { analysis, resume, pdfFileId, pdfAnchors },
      });
    } catch (err) {
      setLoadingStep(0);
      setErrorMsg(err.message);
    }
  };

    return (
    <div className="space-y-10 pb-16">
      {/* 1. 웰컴 히어로 배너 */}
      <section className="relative overflow-hidden rounded-[28px] border border-emerald-100 bg-gradient-to-br from-[#f1fbf5] via-white to-[#f7f4ff] p-6 sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full bg-emerald-100/70 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-none">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-emerald-800 shadow-sm">
              <HeartHandshake className="w-4 h-4 text-emerald-700" />
              <span>당신만의 1:1 AI 커리어 파트너</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              내 이력서의 <span className="text-emerald-700">강점과 보완점</span>을 먼저 살피고,{' '}
              기업 맞춤형 합격 전략을 세워보세요
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600 lg:whitespace-nowrap">
              이력서 내용과 채용 공고 링크를 입력하면 공고 요구 조건별 충족 현황과 역량 보완 방법을 정리해 드립니다.
            </p>
          </div>
        </div>
      </section>

      {/* 에러 알림 배너 */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between">
          <span>⚠️ {errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="text-rose-500 hover:text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. 2단 분할 핵심 분석 워크스페이스 */}
      <div ref={workspaceRef} className="w-full">
        {/* [좌측 패널] 내 이력서 등록 + 기술 스택 자동 추출 */}
        {/*
        <section className="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden flex flex-col">
          <div className="p-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/60">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs font-bold flex items-center justify-center">
                1
              </span>
              <h2 className="font-bold text-stone-800">내 이력서 진단 (강점 · 보완점)</h2>
            </div>
            <div className="flex bg-stone-200/70 p-0.5 rounded-lg text-xs font-semibold">
              <button
                type="button"
                onClick={() => setInputTab('text')}
                className={`px-3 py-1 rounded-md transition cursor-pointer ${inputTab === 'text' ? 'bg-white text-amber-700 shadow-2xs' : 'text-stone-600'}`}
              >
                직접 입력
              </button>
              <button
                type="button"
                onClick={() => setInputTab('file')}
                className={`px-3 py-1 rounded-md transition cursor-pointer ${inputTab === 'file' ? 'bg-white text-amber-700 shadow-2xs' : 'text-stone-600'}`}
              >
                PDF 업로드
              </button>
            </div>
          </div>

          <div className="p-6 space-y-5 flex-1">
            {inputTab === 'file' ? (
              <div className="space-y-2.5">
                <label className="border-2 border-dashed border-amber-200 hover:border-amber-400 bg-amber-50/30 rounded-2xl p-4 flex items-center gap-4 cursor-pointer transition">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                    {isExtractingResume ? <Loader2 className="w-5 h-5 animate-spin" /> : <UploadCloud className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-stone-800 truncate">
                      {fileName || '이력서 파일을 선택하세요'}
                    </p>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {isExtractingResume ? '파일에서 텍스트와 기술 정보를 읽고 있어요...' : 'PDF · Word · Excel · 한글 파일에서 기술과 강점·보완점을 추출합니다'}
                    </p>
                  </div>
                  <input
                    type="file"
                    accept=".pdf,.docx,.xlsx,.xls,.hwp,.hwpx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                    className="hidden"
                    onChange={handlePdfUpload}
                  />
                </label>
                {summary && (
                  <div className="p-3 bg-stone-50 border border-stone-200/80 rounded-xl text-xs text-stone-600 leading-relaxed">
                    <span className="font-bold text-stone-700 block mb-1">추출된 핵심 경력 요약</span>
                    {summary}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <textarea
                  rows={5}
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  className="w-full p-3 border border-stone-200 rounded-xl text-xs outline-none focus:border-amber-500"
                  placeholder="이력서 본문(경력, 프로젝트, 사용 기술 등)을 입력하면 보유 기술 스택이 자동으로 채워집니다..."
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={isExtractingResume || !resumeText.trim()}
                    onClick={() => extractResumeFromSource({ text: resumeText.trim() })}
                    className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 disabled:opacity-50 text-[11px] font-bold text-stone-700 transition cursor-pointer"
                  >
                    {isExtractingResume ? '기술 스택 추출 중...' : '지금 바로 기술 스택 추출'}
                  </button>
                </div>
              </div>
            )}

            // 보유 기술 스택 (자동 채움 + Enter로 추가/삭제) 
            <div className="p-4 bg-[#FAF8F5] rounded-xl border border-stone-200/80 space-y-2.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-stone-700">보유 기술 스택 (Enter로 추가)</label>
                {isExtractingResume ? (
                  <span className="text-[11px] text-amber-600 font-semibold flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" /> 추출 중...
                  </span>
                ) : skills.length > 0 ? (
                  <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> {skills.length}개 추출 완료
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {skills.map((skill, idx) => (
                  <div key={idx} className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-stone-200 rounded-lg text-xs font-semibold text-stone-700">
                    {skill}
                    <button type="button" onClick={() => setSkills(skills.filter((_, i) => i !== idx))} className="text-stone-400 hover:text-rose-500 cursor-pointer">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                <input
                  type="text"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyDown={addSkill}
                  placeholder="+ 추가"
                  className="px-2 py-1 text-xs bg-transparent border-b border-stone-300 focus:border-amber-500 outline-none w-24"
                />
              </div>
            </div>

            // AI 이력서 자체 진단: 강점 & 보완점
            {(resumeStrengths.length > 0 || resumeWeaknesses.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200/80 space-y-2">
                  <div className="flex items-center gap-1.5 text-emerald-800 font-bold text-xs">
                    <ThumbsUp className="w-3.5 h-3.5 text-emerald-600" />
                    <span>이력서 핵심 강점</span>
                  </div>
                  <ul className="text-xs text-emerald-950/80 space-y-1.5 leading-relaxed">
                    {resumeStrengths.map((s, idx) => (
                      <li key={idx}>• {s}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200/80 space-y-2">
                  <div className="flex items-center gap-1.5 text-amber-800 font-bold text-xs">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                    <span>보완하면 좋을 점</span>
                  </div>
                  <ul className="text-xs text-amber-950/80 space-y-1.5 leading-relaxed">
                    {resumeWeaknesses.map((w, idx) => (
                      <li key={idx}>• {w}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </section>
        */}

        {/* [우측 패널] 채용 공고 링크 분석 + 요구 조건 충족도 & 기업 분석 */}
        <section className="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden flex flex-col w-full">
          <div className="p-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/60">
            <div className="flex items-center gap-2.5">
              {/* <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs font-bold flex items-center justify-center">
                2
              </span> */}
              <h2 className="font-bold text-stone-800">채용 공고 분석 & 조건 일치 진단</h2>
            </div>
          </div>

          <div className="p-6 space-y-4 flex-1 flex flex-col">
            {/* 채용 공고 링크 입력창 */}
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={jobUrl}
                  onChange={(e) => setJobUrl(e.target.value)}
                  placeholder="채용 공고 링크(URL)를 붙여넣으세요 (예: https://saramin.co.kr...)"
                  className="w-full pl-9 pr-3 py-3.5 bg-[#FAF8F5] border border-stone-200 rounded-xl text-xs text-stone-700 outline-none focus:bg-white focus:border-amber-500"
                />
              </div>
              <button
                type="button"
                disabled={isExtractingJob || isFetchingJob}
                onClick={handleExtractJobUrl}
                className="px-3 py-3.5 bg-white hover:bg-emerald-50 disabled:bg-stone-100 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl transition shrink-0 cursor-pointer flex items-center gap-1.5"
              >
                {isExtractingJob && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isExtractingJob ? '내용 추출 중...' : 'URL 내용 추출'}</span>
              </button>
              <button
                type="button"
                disabled={isFetchingJob}
                onClick={handleAnalyzeJobUrl}
                className="px-4 py-3.5 bg-stone-800 hover:bg-stone-900 disabled:bg-stone-400 text-white text-xs font-bold rounded-xl transition shrink-0 cursor-pointer flex items-center gap-1.5"
              >
                {isFetchingJob && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isFetchingJob ? 'AI 분석 중...' : '공고 분석'}</span>
              </button>
            </div>

            {!companyName && !companyDetails ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 rounded-2xl bg-[#FAF8F5] border border-dashed border-stone-200 text-xs text-stone-500 space-y-2">
                <Target className="w-6 h-6 text-stone-400" />
                <p className="font-bold text-stone-700">분석된 채용 공고가 아직 없습니다</p>
                <p className="leading-relaxed">
                  상단에 채용 공고 URL을 입력하고 <strong>[공고 분석]</strong>을 누르면<br />
                  실제 공고 요구사항, 외부 기업 정보(출처·확인일 포함), 요구 조건별 충족 현황이 표시됩니다.
                </p>
              </div>
            ) : (
              <>
                {/* [구분 1] 실제 채용 공고 원문 기준 요약 */}
                <div className="bg-[#FAF8F5] rounded-xl border border-stone-200/80 overflow-hidden">
                  <div className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-800 text-white text-[11px] font-bold">
                        <FileText className="w-3 h-3" /> 실제 채용 공고 원문 기준
                      </span>
                      {sourceCheckedAt && (
                        <span className="text-xs text-stone-500">공고 확인일: {sourceCheckedAt}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-base font-extrabold text-stone-900">
                      <Target className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>{companyName} · {jobTitle}</span>
                    </div>

                    {/* 접힌 상태에서도 항상 보이는 4가지 핵심 요약 박스 */}
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="bg-white px-2.5 py-1.5 rounded-lg border border-stone-200/70">
                        <span className="font-bold text-stone-500 block text-xs">모집 분야</span>
                        <span className="font-semibold text-stone-800">{jobField || '공고 미기재'}</span>
                      </div>
                      <div className="bg-white px-2.5 py-1.5 rounded-lg border border-stone-200/70">
                        <span className="font-bold text-stone-500 block text-xs">지역</span>
                        <span className="font-semibold text-stone-800">{jobLocation || '공고 미기재'}</span>
                      </div>
                      <div className="bg-white px-2.5 py-1.5 rounded-lg border border-stone-200/70">
                        <span className="font-bold text-stone-500 block text-xs">필요 경력</span>
                        <span className="font-semibold text-stone-800">{requiredExperience || '공고 미기재'}</span>
                      </div>
                      <div className="bg-white px-2.5 py-1.5 rounded-lg border border-stone-200/70">
                        <span className="font-bold text-stone-500 block text-xs">필요 자격증</span>
                        <span className="font-semibold text-stone-800">
                          {requiredCertifications.length > 0 ? requiredCertifications.join(', ') : '필수 자격증 없음'}
                        </span>
                      </div>
                    </div>

                    {/* 펼쳤을 때 보이는 나머지 세부 정보 */}
                    {openSections.official && (
                      <div className="pt-2.5 border-t border-stone-200/70 space-y-2.5">
                        {requiredSkills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {requiredSkills.map((skill, idx) => (
                              <span key={`req-${idx}`} className="px-2 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200/70 text-sm font-semibold">
                                필수 · {skill}
                              </span>
                            ))}
                          </div>
                        )}

                        <p className="text-sm text-stone-600 leading-relaxed">{jobSummary}</p>

                        {preferredQualifications.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {preferredQualifications.map((pref, idx) => (
                              <span key={`pref-${idx}`} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-sm font-semibold">
                                우대 · {pref}
                              </span>
                            ))}
                          </div>
                        )}

                        {requiredQualifications.length > 0 && (
                          <div className="text-sm text-stone-600">
                            <span className="font-bold text-stone-700">기타 자격요건: </span>
                            {requiredQualifications.join(' · ')}
                          </div>
                        )}
                        {officialBenefits && (
                          <div className="text-sm text-stone-600">
                            <span className="font-bold text-stone-700">공고 내 명시 복지: </span>
                            {officialBenefits}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleSection('official')}
                    className="w-full py-2 px-4 border-t border-stone-200 !bg-stone-200/80 hover:!bg-stone-300/90 text-xs font-bold text-stone-700 flex items-center justify-center gap-1 transition cursor-pointer"
                  >
                    <span>{openSections.official ? '접기' : '펼치기'}</span>
                    {openSections.official ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* [구분 2] 외부 기업 정보 요약 */}
                {companyDetails && (
                  <section className="overflow-hidden rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/80 via-white to-slate-50">
                    <div className="p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm"><Globe className="h-4 w-4" /></span>
                          <div>
                            <h3 className="text-sm font-extrabold text-slate-900">기업 정보 요약</h3>
                            <p className="mt-1 text-[11px] leading-5 text-slate-500">채용 공고 원문과 구분한 외부 참고 자료입니다.</p>
                          </div>
                        </div>
                        {(() => {
                          const statusStyle = companyInfoStatus === 'verified'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : companyInfoStatus === 'mismatch'
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : 'border-slate-200 bg-slate-100 text-slate-600';
                          const statusLabel = companyInfoStatus === 'verified' ? '자료 확인됨' : companyInfoStatus === 'mismatch' ? '자료 간 차이 있음' : '일부 자료 미확인';
                          return <span className={`rounded-full border px-3 py-1 text-[10px] font-bold ${statusStyle}`}>{statusLabel}</span>;
                        })()}
                      </div>

                      {(companyInfoStatus !== 'verified' || dataDiscrepancyNote) && (
                        <div className={`mt-4 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-5 ${companyInfoStatus === 'mismatch' ? 'border-amber-200 bg-amber-50 text-amber-950' : 'border-slate-200 bg-white/80 text-slate-600'}`}>
                          <AlertTriangle className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${companyInfoStatus === 'mismatch' ? 'text-amber-600' : 'text-slate-400'}`} />
                          <span>{dataDiscrepancyNote || (companyInfoStatus === 'mismatch' ? '공고 원문과 외부 자료의 일부 수치가 다릅니다. 각 항목의 출처와 기준을 확인해 주세요.' : '외부 공개 자료가 부족한 항목은 자료 없음으로 표시했습니다.')}</span>
                        </div>
                      )}

                      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {[
                          ['연봉 · 성과급', companyDetails.salary_and_bonus],
                          ['워라밸 · 평점', companyDetails.work_life_balance],
                          ['복지', companyDetails.external_benefits],
                          ['매출 · 영업이익', companyDetails.financials],
                          ['인원 · 평균 근속', companyDetails.employee_growth_and_tenure],
                          ['채용 공고 빈도', companyDetails.hiring_frequency],
                        ].map(([label, rawValue]) => {
                          const value = String(rawValue || '').trim();
                          const unavailable = !value || /^(자료 없음|미확인|공고 미기재)$/i.test(value);
                          return (
                            <div key={label} className={`min-h-[88px] rounded-xl border p-3 ${unavailable ? 'border-dashed border-slate-200 bg-white/60' : 'border-slate-100 bg-white shadow-sm'}`}>
                              <p className="text-[10px] font-bold tracking-wide text-slate-500">{label}</p>
                              <p className={`mt-2 text-xs leading-5 ${unavailable ? 'font-medium text-slate-400' : 'font-semibold text-slate-800'}`}>{unavailable ? '확인 가능한 자료 없음' : value}</p>
                            </div>
                          );
                        })}
                      </div>

                      {companyDetails.recent_news?.length > 0 && (
                        <div className="mt-3 rounded-xl border border-slate-100 bg-white p-3">
                          <h4 className="text-xs font-extrabold text-slate-800">관련 소식</h4>
                          <ul className="mt-2 space-y-1.5 text-xs leading-5 text-slate-600">
                            {companyDetails.recent_news.map((news, idx) => <li key={`news-${idx}`} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-emerald-600" /><span>{news}</span></li>)}
                          </ul>
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-emerald-100 pt-3 text-[10px] text-slate-500">
                        <span className="font-bold text-slate-600">출처</span>
                        {companyInfoSources.length > 0
                          ? companyInfoSources.map((source, idx) => {
                              let sourceUrl = '';
                              let sourceLabel = source;
                              try {
                                const parsedUrl = new URL(source);
                                if (parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:') {
                                  sourceUrl = parsedUrl.href;
                                  sourceLabel = parsedUrl.hostname.replace(/^www\./, '');
                                }
                              } catch {
                                // Keep previously saved site labels as plain text.
                              }
                              const sourceClass = 'rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200';
                              return sourceUrl
                                ? <a key={`source-${idx}`} href={sourceUrl} target="_blank" rel="noopener noreferrer" className={`${sourceClass} text-emerald-800 underline decoration-emerald-300 underline-offset-2 hover:text-emerald-950`} aria-label={`${sourceLabel} 출처 링크, 새 탭에서 열기`}>{sourceLabel}</a>
                                : <span key={`source-${idx}`} className={sourceClass}>{source}</span>;
                            })
                          : <span>확인된 출처 없음</span>}
                        {companyInfoCheckedAt && <span className="ml-auto">확인일 {companyInfoCheckedAt}</span>}
                      </div>
                    </div>
                  </section>
                )}

                {/* [구분 3] 요구 조건별 매칭 & 보완 전략 (접힘 상태: 본문 숨김) */}
                <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 overflow-hidden flex flex-col">
                  <div className="p-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-base font-extrabold text-amber-900">
                      <Compass className="w-4 h-4 text-amber-600" />
                      <span>요구 조건별 매칭 & 보완 전략</span>
                    </div>
                    {previewMatch && (
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-amber-300 text-sm font-bold text-amber-800">
                        조건 일치도 (참고치): {previewMatch.match_score}%
                      </span>
                    )}
                  </div>

                  {openSections.strategy && (
                    <div className="px-4 pb-4 pt-2 border-t border-amber-200/70 space-y-3">
                      {previewMatch?.requirement_matches?.length > 0 && (
                        <div className="space-y-1.5 bg-white/80 p-3 rounded-lg border border-amber-200/60">
                          <div className="flex items-center gap-1 text-sm font-bold text-stone-700 mb-1">
                            <CheckSquare className="w-3.5 h-3.5 text-amber-600" />
                            <span>요구 조건별 충족 현황</span>
                          </div>
                          {previewMatch.requirement_matches.map((item, idx) => {
                            const badge = STATUS_BADGE[item.status] || STATUS_BADGE.review;
                            return (
                              <div key={idx} className="flex items-center justify-between gap-2 text-sm py-1 border-b border-stone-100 last:border-b-0">
                                <span className="text-stone-700 font-medium truncate">{item.criterion}</span>
                                <span 
                                  style={badge.style}
                                  className="px-2.5 py-0.5 rounded-lg border text-sm font-bold shrink-0"
                                >
                                  {badge.label}
                                </span>
                              </div>
                            );
                          })}
                          <p className="text-[11px] text-stone-500 pt-1">
                            * 위 일치도는 이력서와 공고 조건 대조 결과로, 실제 서류 합격 확률을 보장하지 않는 참고 지표입니다.
                          </p>
                        </div>
                      )}

                      {jobStrategy && (
                        <p className="text-sm text-stone-700 leading-relaxed">{jobStrategy}</p>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleSection('strategy')}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#fde68a')}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#fef3c7')}
                    style={{ backgroundColor: '#fef3c7', borderColor: '#fde68a' }}
                    className="w-full py-2 px-4 border-t text-xs font-bold text-amber-950 flex items-center justify-center gap-1 transition cursor-pointer mt-auto"
                  >
                    <span>{openSections.strategy ? '접기' : '펼치기'}</span>
                    {openSections.strategy ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      {/* 3. 최종 매칭 리포트 생성 바 */}
      {/* <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm text-stone-600">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <p>
            이력서와 공고 조건 분석이 완료되면 <strong className="text-stone-900">1:1 상세 매칭 리포트</strong>를 확인할 수 있어요.
          </p>
        </div>
        <button
          type="button"
          onClick={startAnalysis}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-bold px-8 py-3.5 rounded-xl transition-all cursor-pointer"
        >
          <span>최종 매칭 & 갭 리포트 보기</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div> */}

      {/* 로딩 모달 */}
      {isFetchingJob && (
        <div role="status" aria-live="polite" className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-[#fbfdfb] w-full max-w-sm rounded-3xl border border-[#b5d9be] p-7 text-center shadow-2xl space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#e3f0e5] text-[#2f6f44] flex items-center justify-center mx-auto">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-black text-[#162419]">채용 공고를 분석하고 있습니다</h3>
              <p className="text-xs text-[#546657] leading-relaxed">
                공고 내용과 기업 정보를 확인하고 있습니다.
              </p>
            </div>
            <div className="w-full bg-[#e3f0e5] h-1.5 rounded-full overflow-hidden">
              <div className="bg-[#2f6f44] h-full w-2/3 animate-pulse rounded-full" />
            </div>
          </div>
        </div>
      )}

      {Boolean(loadingStep) && (
        <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-7 shadow-xl space-y-6 border border-stone-100">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <div>
                <h3 className="font-extrabold text-lg text-stone-900">정밀 매칭 리포트를 만들고 있어요</h3>
                <p className="text-xs text-stone-500">잠시만 기다려 주세요</p>
              </div>
            </div>
            <div className="space-y-3 text-sm bg-[#FAF8F5] p-4 rounded-2xl border border-stone-100">
              {STEPS.map((item) => (
                <div key={item.step} className="flex items-center gap-3">
                  <span className="font-bold text-amber-500 w-4 text-center">
                    {loadingStep > item.step ? '✓' : loadingStep === item.step ? '●' : '○'}
                  </span>
                  <p className={loadingStep >= item.step ? 'text-stone-900 font-semibold' : 'text-stone-400'}>
                    {item.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
