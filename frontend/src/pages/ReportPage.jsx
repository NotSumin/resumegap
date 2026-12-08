import { useState, useEffect } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import {
  Printer, Sparkles, AlertTriangle, CheckCircle2, Copy, Check,
  FileEdit, MessageSquareHeart, ArrowLeft, Layers, Target, Loader2,
  CheckSquare, FileText, Globe, ExternalLink
} from 'lucide-react';

const API_BASE = 'http://127.0.0.1:8000/api';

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

const CATEGORY_LABEL = {
  required_skill: '필수 기술',
  required_qualification: '필수 자격요건',
  preferred_qualification: '우대 사항',
};

function formatDate(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

async function apiGet(path) {
  const res = await fetch(`${API_BASE}${path}`, { credentials: 'include' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `데이터를 불러오지 못했습니다. (${res.status})`);
  }
  return res.json();
}

export default function ReportPage() {
  const { id } = useParams();
  const location = useLocation();

  const [analysis, setAnalysis] = useState(location.state?.analysis || null);
  const [resume, setResume] = useState(location.state?.resume || null);
  const [job, setJob] = useState(location.state?.job || null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedIdx, setCopiedIdx] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function loadReportData() {
      setLoading(true);
      setErrorMsg('');
      try {
        let currentAnalysis = location.state?.analysis;
        if (!currentAnalysis && id) {
          currentAnalysis = await apiGet(`/analyses/${id}`);
        }
        if (!currentAnalysis) {
          throw new Error('분석 리포트 ID가 올바르지 않습니다.');
        }

        const [fetchedJob, fetchedResume] = await Promise.all([
          job ? Promise.resolve(job) : apiGet(`/jobs/${currentAnalysis.job_id}`).catch(() => null),
          resume ? Promise.resolve(resume) : apiGet(`/resumes/${currentAnalysis.resume_id}`).catch(() => null),
        ]);

        if (!isMounted) return;
        setAnalysis(currentAnalysis);
        if (fetchedJob) setJob(fetchedJob);
        if (fetchedResume) setResume(fetchedResume);
      } catch (err) {
        if (isMounted) setErrorMsg(err.message);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadReportData();
    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleCopy = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 text-stone-500">
        <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
        <p className="text-sm font-semibold">분석 리포트를 불러오고 있어요...</p>
      </div>
    );
  }

  if (errorMsg || !analysis) {
    return (
      <div className="max-w-xl mx-auto my-16 bg-white rounded-3xl border border-rose-200 p-8 text-center space-y-4">
        <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
        <h2 className="text-lg font-extrabold text-stone-900">리포트를 불러올 수 없습니다</h2>
        <p className="text-xs text-stone-600">{errorMsg || '요청하신 분석 결과가 존재하지 않습니다.'}</p>
        <Link
          to="/analyze"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 text-white text-xs font-bold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>새로 분석하러 가기</span>
        </Link>
      </div>
    );
  }

  const reqMatches = analysis.requirement_matches || [];
  const matchedCount = reqMatches.filter((r) => r.status === 'matched').length;
  const partialCount = reqMatches.filter((r) => r.status === 'partial').length;
  const reviewCount = reqMatches.filter((r) => r.status === 'review' || r.status === 'missing').length;

  return (
    <div className="space-y-8 pb-16">
      {/* 상단 네비게이션 및 액션 헤더 */}
      <div className="bg-white rounded-3xl border border-stone-200/90 p-6 md:p-8 shadow-xs space-y-6">
        <div className="flex flex-wrap justify-between items-start gap-4 border-b border-stone-100 pb-5">
          <div className="space-y-1.5">
            <Link to="/analyze" className="inline-flex items-center gap-1 text-xs font-bold text-stone-400 hover:text-amber-600 mb-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>분석 조건 다시 설정하기</span>
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-xs font-extrabold">
                {job?.company || '기업 정보'}
              </span>
              {job?.source_url && (
                <a
                  href={job.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-amber-600"
                >
                  <span>채용 공고 원문</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-stone-900">
              {job?.title || '채용 공고 매칭 분석 리포트'}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2.5 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-stone-700 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>리포트 PDF 저장</span>
            </button>
            <Link
              to="/resume-builder"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-stone-800 hover:bg-stone-900 text-white rounded-xl text-xs font-bold"
            >
              <FileEdit className="w-3.5 h-3.5 text-amber-400" />
              <span>한글 이력서 바로 수정</span>
            </Link>
            <Link
              to="/interview"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold"
            >
              <MessageSquareHeart className="w-3.5 h-3.5" />
              <span>이 공고로 실전 모의면접</span>
            </Link>
          </div>
        </div>

        {/* 조건 일치도 참고치 + 요구 조건 충족 요약 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-4 bg-[#FAF8F5] rounded-2xl p-6 border border-stone-200/80 flex flex-col items-center text-center space-y-2">
            <span className="text-xs font-bold text-stone-600">공고·이력서 조건 일치도 (참고치)</span>
            <div className="text-6xl font-black text-amber-500 tracking-tight">
              {analysis.match_score}
              <span className="text-2xl font-bold text-stone-400 ml-1">%</span>
            </div>
            <p className="text-[11px] text-stone-500 leading-relaxed pt-2 border-t border-stone-200/70">
              실제 합격 가능성을 단정하는 수치가 아니며, 공고 요구 조건과 이력서 내용의 일치 정도를 나타낸 참고 지표입니다.
            </p>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
                <Target className="w-4 h-4 text-amber-500" />
                <span>요구 조건별 충족 현황 요약</span>
              </h2>
              <div className="flex gap-2 text-[11px] font-bold">
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                  충족 {matchedCount}건
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                  일부 충족 {partialCount}건
                </span>
                <span className="px-2 py-0.5 rounded bg-stone-100 text-stone-700 border border-stone-200">
                  보완·확인 필요 {reviewCount}건
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/70 space-y-1">
                <span className="text-[11px] font-bold text-emerald-800">충족된 요구 기술</span>
                <p className="text-xl font-extrabold text-emerald-700">{analysis.matched_skills?.length || 0}개</p>
                <p className="text-[11px] text-emerald-900/70 truncate">
                  {analysis.matched_skills?.join(', ') || '해당 항목 없음'}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200/70 space-y-1">
                <span className="text-[11px] font-bold text-rose-800">미반영·부족 역량</span>
                <p className="text-xl font-extrabold text-rose-700">{analysis.missing_skills?.length || 0}개</p>
                <p className="text-[11px] text-rose-900/70 truncate">
                  {analysis.missing_skills?.join(', ') || '누락된 필수 기술 없음'}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200/80 space-y-1">
                <span className="text-[11px] font-bold text-stone-700">이력서 근거 매칭</span>
                <p className="text-xl font-extrabold text-stone-900">{analysis.evidence?.length || 0}건</p>
                <p className="text-[11px] text-stone-500">이력서 본문에서 확인된 근거</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. 요구 조건별 상세 충족 현황 (장점 / 단점 2열 분할) */}
      <section className="bg-white rounded-3xl border border-stone-200/90 p-6 md:p-8 shadow-xs space-y-5">
        <div>
          <h2 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-amber-500" />
            <span>공고 요구 조건별 상세 대조 결과</span>
          </h2>
          <p className="text-xs text-stone-500 mt-1">
            단순 총점 대신 요구 조건별로 충족된 강점(장점)과 확인·보완이 필요한 항목(단점)을 나누어 확인하세요.
          </p>
        </div>

        {reqMatches.length === 0 ? (
          <p className="text-xs text-stone-500 bg-[#FAF8F5] p-4 rounded-2xl border border-stone-200/70">
            등록된 세부 자격요건 항목이 없어 아래 기술 역량 기준으로 분석되었습니다.
          </p>
        ) : (() => {
          const pros = [
            ...reqMatches.filter((item) => item.status === 'matched'),
            ...reqMatches.filter((item) => item.status === 'partial'),
          ];
          const cons = [
            ...reqMatches.filter((item) => item.status === 'missing'),
            ...reqMatches.filter((item) => item.status === 'review'),
          ];

          const renderItem = (item, idx) => {
            const badge = STATUS_BADGE[item.status] || STATUS_BADGE.review;
            return (
              <div
                key={idx}
                className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-stone-200/80 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <span className="px-2 py-0.5 rounded bg-white border border-stone-200 text-[10px] font-bold text-stone-600 shrink-0 mt-0.5">
                    {CATEGORY_LABEL[item.category] || '요구 조건'}
                  </span>
                  <span className="text-xs font-extrabold text-stone-900 leading-relaxed break-keep">
                    {item.criterion}
                  </span>
                </div>
                <span
                  style={badge.style}
                  className="px-2.5 py-0.5 rounded-lg border text-[11px] font-bold shrink-0"
                >
                  {badge.label}
                </span>
              </div>
            );
          };

          return (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* 좌측 컬럼: 장점 (충족 -> 일부 충족) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-sm font-extrabold text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>장점 (충족 · 일부 충족)</span>
                  </h3>
                  <span className="text-[11px] font-bold text-emerald-700">{pros.length}건</span>
                </div>
                {pros.length > 0 ? (
                  pros.map((item, idx) => renderItem(item, idx))
                ) : (
                  <p className="text-xs text-stone-500 bg-[#FAF8F5] p-4 rounded-2xl border border-stone-200/70">
                    충족 또는 일부 충족으로 분류된 항목이 아직 없습니다.
                  </p>
                )}
              </div>

              {/* 우측 컬럼: 단점 (보완 필요 -> 확인 필요) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-sm font-extrabold text-rose-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-500" />
                    <span>단점 (보완 필요 · 확인 필요)</span>
                  </h3>
                  <span className="text-[11px] font-bold text-rose-700">{cons.length}건</span>
                </div>
                {cons.length > 0 ? (
                  cons.map((item, idx) => renderItem(item, idx))
                ) : (
                  <p className="text-xs text-stone-500 bg-[#FAF8F5] p-4 rounded-2xl border border-stone-200/70">
                    확인 또는 보완이 필요한 항목이 없습니다.
                  </p>
                )}
              </div>
            </div>
          );
        })()}
      </section>

      {/* 3. 부족한 경험·역량 보완 방법 & 이력서 근거 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-3xl border border-stone-200/90 p-6 md:p-8 shadow-xs space-y-4">
          <h2 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <span>부족한 경험 및 역량 보완 가이드</span>
          </h2>
          <p className="text-xs text-stone-500">
            공고 요구 조건 대비 현재 이력서에서 보완하거나 구체화해야 할 실행 항목입니다.
          </p>

          {analysis.recommendations?.length > 0 ? (
            <div className="space-y-3">
              {analysis.recommendations.map((rec, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80 flex items-start justify-between gap-3">
                  <p className="text-xs text-stone-800 leading-relaxed flex-1">• {rec}</p>
                  <button
                    type="button"
                    onClick={() => handleCopy(rec, idx)}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-stone-100 border border-stone-200 rounded-lg text-[11px] font-bold text-stone-600 cursor-pointer"
                  >
                    {copiedIdx === idx ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedIdx === idx ? '복사됨' : '복사'}</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-stone-500 bg-[#FAF8F5] p-4 rounded-2xl">
              모든 필수 요구 기술이 이력서에 반영되어 있습니다. 프로젝트의 정량적 성과 수치를 더해 경쟁력을 높여보세요.
            </p>
          )}
        </section>

        <section className="bg-white rounded-3xl border border-stone-200/90 p-6 md:p-8 shadow-xs space-y-4">
          <h2 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
            <Layers className="w-5 h-5 text-emerald-600" />
            <span>이력서에서 확인된 역량 근거</span>
          </h2>
          <p className="text-xs text-stone-500">
            채용 공고의 요구 역량과 일치하는 이력서 내 실제 기술 및 경험 근거입니다.
          </p>

          {analysis.evidence?.length > 0 ? (
            <div className="space-y-3">
              {analysis.evidence.map((ev, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200/80 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                      {ev.skill}
                    </span>
                    <span className="text-[11px] text-stone-400">출처 섹션: {ev.source_section}</span>
                  </div>
                  <p className="text-xs text-stone-700 leading-relaxed">{ev.resume_evidence}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-stone-500 bg-[#FAF8F5] p-4 rounded-2xl">
              이력서 본문과 직접 매칭된 상세 문장 근거가 아직 없습니다. 보유 기술 스택과 프로젝트 설명을 보강해 보세요.
            </p>
          )}
        </section>
      </div>

      {/* 4. 실제 공고 내용 vs 외부 기업 정보 구분 요약 */}
      {job && (
        <section className="bg-white rounded-3xl border border-stone-200/90 p-6 md:p-8 shadow-xs space-y-4">
          <h2 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-stone-700" />
            <span>분석 기준 정보 (공고 원문 · 외부 기업 정보 구분)</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200/80 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-800 text-white font-bold">
                  <FileText className="w-3 h-3" /> 실제 채용 공고 원문 기준
                </span>
                {job.source_checked_at && (
                  <span className="text-stone-500">확인일: {formatDate(job.source_checked_at)}</span>
                )}
              </div>
              <p className="text-xs text-stone-700 leading-relaxed">{job.description || '공고 설명 미기재'}</p>
            </div>

            <div className="p-4 rounded-2xl bg-blue-50/40 border border-blue-200/70 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-600 text-white font-bold">
                  <Globe className="w-3 h-3" /> 외부 사이트 기업 정보 (참고용)
                </span>
                {job.company_info_checked_at && (
                  <span className="text-stone-500">확인일: {formatDate(job.company_info_checked_at)}</span>
                )}
              </div>
              <p className="text-xs text-stone-700 leading-relaxed">
                {job.company_info || '외부 기업 정보가 등록되지 않았습니다.'}
              </p>
              {job.company_info_status !== 'verified' && (
                <p className="text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200">
                  {job.company_info_status === 'mismatch'
                    ? '※ 공고 원문과 외부 사이트 간 일부 정보 차이가 확인되어 주의가 필요합니다.'
                    : '※ 일부 외부 기업 정보는 공개 자료가 부족하여 미확인 항목이 포함되어 있습니다.'}
                </p>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
