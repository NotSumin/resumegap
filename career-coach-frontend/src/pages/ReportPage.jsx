import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Printer, Sparkles, AlertTriangle, CheckCircle2, Copy, Check,
  FileEdit, MessageSquareHeart, ArrowLeft, Layers, Target
} from 'lucide-react';

const REPORT_DATA = {
  company: '(주)테크비전',
  position: '생성형 AI 플랫폼 백엔드 엔지니어 (신입/주니어)',
  totalScore: 78,
  verdict: '서류 합격 유력권 (상위 22% 수준)',
  summaryComment:
    'Python과 FastAPI 기반의 LLM API 연동 경험이 공고의 핵심 직무와 정확히 맞닿아 있습니다. 다만, 실제 운영 환경 배포 경험과 성능 개선의 정량적 수치를 보완한다면 90점 이상의 최상위권 지원자로 도약할 수 있습니다.',
  metrics: [
    { label: '직무 기술 스택 일치도', score: 88, note: 'Python, FastAPI, OpenAI API 완벽 부합' },
    { label: '실전 프로젝트 연관성', score: 82, note: 'RAG 챗봇 파이프라인 구축 경험 우수' },
    { label: '성과 정량화 및 구체성', score: 62, note: '응답 속도 개선율(%) 등 수치 보완 필요' },
    { label: '우대 사항(인프라/DB) 충족도', score: 65, note: 'AWS 배포 및 Vector DB 명시 누락' },
  ],
  redFlags: [
    {
      severity: '높음',
      title: '성과 개선의 정량적 지표(Metrics) 부재',
      reason: '채용 담당자는 "속도를 개선함"이라는 추상적 표현보다 "평균 4.5초에서 2.6초로 42% 단축" 같은 객관적 수치를 통해 문제 해결 역량을 검증합니다.',
      action: '프로젝트 설명란에 테스트 데이터 건수, 응답 시간 단축률, 처리량(TPS) 중 최소 1가지 수치를 반드시 추가하세요.',
    },
    {
      severity: '중간',
      title: '우대 역량(Vector DB·클라우드) 키워드 누락',
      reason: 'RAG 시스템을 구축했음에도 사용한 벡터 저장소(Chroma, FAISS 등)와 배포 환경이 기술 스택에 빠져 있어 서류 키워드 필터링에서 손해를 볼 수 있습니다.',
      action: '이력서 기술 스택 태그에 사용한 Vector DB명과 Docker 컨테이너 운영 경험을 명시하세요.',
    },
  ],
  keywords: [
    { word: 'Python', status: 'matched' },
    { word: 'FastAPI', status: 'matched' },
    { word: 'OpenAI API', status: 'matched' },
    { word: 'RDBMS (MySQL)', status: 'matched' },
    { word: 'Docker', status: 'matched' },
    { word: 'RAG 파이프라인', status: 'partial' },
    { word: '비동기 처리', status: 'partial' },
    { word: 'Vector DB', status: 'missing' },
    { word: 'AWS 클라우드 배포', status: 'missing' },
    { word: 'CI/CD 자동화', status: 'missing' },
  ],
  lineEdits: [
    {
      section: '핵심 프로젝트 · 트러블슈팅',
      before: '응답 속도가 느린 문제를 해결하기 위해 청크 사이즈를 조정함.',
      critique: '원인 분석 과정과 개선 후의 정량적 결과가 빠져 있어 기술적 깊이가 드러나지 않습니다.',
      after: '대용량 PDF 검색 시 평균 응답 지연(4.5초) 문제를 해결하기 위해 문서 청크 사이즈(1,000→500자) 최적화 및 FastAPI 비동기 파이프라인을 적용하여 검색 응답 속도를 42% 단축(2.6초)함.',
    },
    {
      section: '핵심 프로젝트 · 아키텍처 설계',
      before: 'FastAPI로 REST API 서버를 구축하고 OpenAI API와 LangChain을 연동해 챗봇을 개발함.',
      critique: '단순 나열식 문장입니다. 공고에서 요구하는 데이터 처리 안정성과 예외 처리 역량을 함께 녹여내면 좋습니다.',
      after: 'FastAPI 기반 비동기 REST API 서버를 설계하고 LangChain·OpenAI API를 연동한 사내 문서 RAG 챗봇을 구축함. 토큰 초과 예외 처리 및 스트리밍 응답을 적용해 사용자 이탈률을 최소화함.',
    },
  ],
};
export default function ReportPage() {
  const [copiedIdx, setCopiedIdx] = useState(null);

  const handleCopy = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  return (
    <div className="space-y-8 pb-16">
      {/* 상단 네비게이션 및 액션 헤더 */}
      <div className="bg-white rounded-3xl border border-stone-200/90 p-6 md:p-8 shadow-xs space-y-6">
        <div className="flex flex-wrap justify-between items-start gap-4 border-b border-stone-100 pb-5">
          <div className="space-y-1.5">
            <Link to="/analyze/new" className="inline-flex items-center gap-1 text-xs font-bold text-stone-400 hover:text-amber-600 mb-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>분석 조건 다시 설정하기</span>
            </Link>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-xs font-extrabold">
                {REPORT_DATA.company}
              </span>
              <span className="text-xs font-semibold text-emerald-600">{REPORT_DATA.verdict}</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-stone-900">{REPORT_DATA.position}</h1>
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
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-xs"
            >
              <MessageSquareHeart className="w-3.5 h-3.5" />
              <span>이 공고로 실전 모의면접</span>
            </Link>
          </div>
        </div>

        {/* 종합 점수 + 4대 핵심 지표 + 코치 총평 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-4 bg-[#FAF8F5] rounded-2xl p-6 border border-stone-200/80 flex flex-col items-center text-center space-y-2">
            <span className="text-xs font-bold text-stone-500">종합 직무 적합도 스코어</span>
            <div className="text-6xl font-black text-amber-500 tracking-tight">
              {REPORT_DATA.totalScore}
              <span className="text-2xl font-bold text-stone-400 ml-1">점</span>
            </div>
            <p className="text-xs text-stone-600 leading-relaxed pt-2 border-t border-stone-200/70">
              {REPORT_DATA.summaryComment}
            </p>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <h2 className="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
              <Target className="w-4 h-4 text-amber-500" />
              <span>영역별 정밀 평가 상세</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {REPORT_DATA.metrics.map((m, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200/70 space-y-2">
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span className="text-stone-800">{m.label}</span>
                    <span className="text-amber-600">{m.score}점</span>
                  </div>
                  <div className="w-full bg-stone-200/80 h-2 rounded-full overflow-hidden">
                    <div className="bg-amber-500 h-full rounded-full" style={{ width: `${m.score}%` }} />
                  </div>
                  <p className="text-[11px] text-stone-500">{m.note}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 2. 서류 탈락 위험 요인 (Red Flag 심층 진단) */}
      <section className="bg-white rounded-3xl border border-stone-200/90 p-6 md:p-8 shadow-xs space-y-5">
        <div>
          <h2 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-500" />
            <span>채용 담당자 관점의 서류 감점 위험 요인 (Red Flag)</span>
          </h2>
          <p className="text-xs text-stone-500 mt-1">
            단순히 부족한 점만 나열하지 않고, <strong>왜 감점이 되는지</strong>와 <strong>어떻게 고쳐야 하는지</strong> 구체적인 가이드를 드립니다.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {REPORT_DATA.redFlags.map((flag, idx) => (
            <div key={idx} className="p-5 rounded-2xl bg-rose-50/40 border border-rose-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-md bg-rose-100 text-rose-700 text-xs font-extrabold">
                  위험도 · {flag.severity}
                </span>
              </div>
              <h3 className="font-extrabold text-sm text-stone-900">{flag.title}</h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                <strong className="text-stone-800">감점 원인:</strong> {flag.reason}
              </p>
              <div className="p-3 bg-white rounded-xl border border-rose-100 text-xs text-emerald-800 leading-relaxed">
                <strong>💡 보완 액션:</strong> {flag.action}
              </div>
            </div>
          ))}
        </div>
      </section>
      {/* 3. 공고 핵심 키워드 갭(Gap) 매트릭스 */}
      <section className="bg-white rounded-3xl border border-stone-200/90 p-6 md:p-8 shadow-xs space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
              <Layers className="w-5 h-5 text-amber-500" />
              <span>채용 공고 핵심 키워드 반영 현황</span>
            </h2>
            <p className="text-xs text-stone-500 mt-1">공고에서 추출한 10대 핵심 역량이 내 이력서에 얼마나 드러나 있는지 한눈에 확인하세요.</p>
          </div>
          <div className="flex gap-3 text-[11px] font-bold">
            <span className="flex items-center gap-1 text-emerald-700">● 완벽 반영</span>
            <span className="flex items-center gap-1 text-amber-600">● 보완 필요</span>
            <span className="flex items-center gap-1 text-rose-600">● 이력서 누락</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          {REPORT_DATA.keywords.map((kw, idx) => {
            const style =
              kw.status === 'matched'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : kw.status === 'partial'
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-rose-50 text-rose-600 border-rose-200';
            return (
              <span key={idx} className={`px-3.5 py-2 rounded-xl border text-xs font-bold ${style}`}>
                {kw.word}
              </span>
            );
          })}
        </div>
      </section>

      {/* 4. 문장 단위 정밀 첨삭 (Before & After 리라이팅) */}
      <section className="bg-white rounded-3xl border border-stone-200/90 p-6 md:p-8 shadow-xs space-y-6">
        <div>
          <h2 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <span>이력서 문장별 정밀 첨삭 & 합격 리라이팅</span>
          </h2>
          <p className="text-xs text-stone-500 mt-1">
            아쉬운 문장을 클릭 한 번으로 복사해 <strong>[1. 한글 이력서 작성]</strong> 페이지에 바로 반영해 보세요.
          </p>
        </div>

        <div className="space-y-6">
          {REPORT_DATA.lineEdits.map((item, idx) => (
            <div key={idx} className="p-5 rounded-2xl bg-[#FAF8F5] border border-stone-200/80 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs font-extrabold text-amber-800 bg-amber-100 px-3 py-1 rounded-lg">
                  {item.section}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(item.after, idx)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-stone-100 border border-stone-200 rounded-lg text-xs font-bold text-stone-700 cursor-pointer"
                >
                  {copiedIdx === idx ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedIdx === idx ? '복사 완료!' : '개선 문장 복사'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 bg-white rounded-xl border border-stone-200/80 space-y-2">
                  <span className="text-[11px] font-bold text-stone-400">기존 이력서 문장</span>
                  <p className="text-xs text-stone-700 leading-relaxed">{item.before}</p>
                  <p className="text-[11px] text-rose-600 bg-rose-50/70 p-2 rounded-lg mt-2">
                    <strong>코치 진단:</strong> {item.critique}
                  </p>
                </div>

                <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-200/90 space-y-2">
                  <span className="text-[11px] font-bold text-amber-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> AI 코치 추천 합격 문장 (개조식)
                  </span>
                  <p className="text-xs text-stone-900 font-semibold leading-relaxed">{item.after}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
