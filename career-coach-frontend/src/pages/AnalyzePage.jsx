import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UploadCloud, CheckCircle2, Loader2, Sparkles, X, HeartHandshake,
  ArrowRight, ThumbsUp, AlertCircle, Link2, Target, Compass, ExternalLink, Building2
} from 'lucide-react';

const STEPS = [
  { step: 1, text: '이력서의 강점과 보완할 점을 꼼꼼히 분석하고 있어요' },
  { step: 2, text: '채용 공고의 기업 요구사항과 합격 전략을 도출하고 있어요' },
  { step: 3, text: '최종 역량 갭(Gap) 매칭 리포트를 생성하고 있어요' },
];

const SARAMIN_JOBS = [
  {
    id: 'sr-1',
    company: '(주)넥스트에이아이',
    title: '생성형 AI 서비스 백엔드 엔지니어 (신입/주니어)',
    career: '신입·경력',
    location: '서울 강남구',
    deadline: 'D-7',
    skills: ['Python', 'FastAPI', 'LLM', 'Docker'],
    url: 'https://saramin.co.kr',
    strategy: 'RAG 파이프라인 구축 경험과 API 응답 속도 개선 수치를 강조하면 서류 합격률이 매우 높습니다.',
  },
  {
    id: 'sr-2',
    company: '데이터브릿지랩(주)',
    title: 'Python 기반 AI 플랫폼 API 서버 개발자',
    career: '신입 가능',
    location: '경기 성남시 판교',
    deadline: 'D-12',
    skills: ['Python', 'MySQL', 'OpenAI API', 'AWS'],
    url: 'https://saramin.co.kr',
    strategy: 'RDBMS 데이터 설계 역량과 비동기 API 처리 경험을 포트폴리오 상단에 배치하는 것이 유리합니다.',
  },
  {
    id: 'sr-3',
    company: '(주)클라우드마인드',
    title: 'LLM 챗봇 및 검색 시스템 백엔드 개발',
    career: '무관',
    location: '서울 서초구',
    deadline: '상시채용',
    skills: ['FastAPI', 'LangChain', 'Vector DB', 'Git'],
    url: 'https://saramin.co.kr',
    strategy: 'LangChain 활용 경험이 정확히 부합하므로, 청크 최적화 및 검색 정확도 개선 사례를 구체화하세요.',
  },
];

export default function AnalyzePage() {
  const navigate = useNavigate();
  const workspaceRef = useRef(null);
  const [inputTab, setInputTab] = useState('file');
  const [fileName, setFileName] = useState('김민수_AI백엔드개발자_테스트이력서.pdf');
  const [skills, setSkills] = useState(['Python', 'FastAPI', 'OpenAI API', 'LangChain', 'MySQL', 'Docker']);
  const [summary, setSummary] = useState(
    'FastAPI로 REST API 서버를 구축하고 OpenAI API와 LangChain을 연동해 PDF 문서를 검색하는 RAG 챗봇을 개발함. 응답 속도를 개선하기 위해 청크 사이즈를 조정함.'
  );
  const [newSkill, setNewSkill] = useState('');

  // 채용 공고 URL 및 분석 결과 상태
  const [jobUrl, setJobUrl] = useState('https://saramin.co.kr');
  const [targetCompany, setTargetCompany] = useState('(주)테크비전 · 생성형 AI 플랫폼 백엔드 엔지니어');
  const [jobSummary, setJobSummary] = useState('LLM 기반 서비스 API 설계, 프롬프트·파인튜닝 파이프라인 구축 및 응답 성능 최적화');
  const [jobStrategy, setJobStrategy] = useState(
    '이 기업은 대규모 문서 검색의 응답 속도와 안정성을 가장 중시합니다. 단순 기능 구현 나열보다 트러블슈팅 과정과 성능 개선 수치를 강조하면 서류 통과 확률이 높아집니다.'
  );
  const [isFetchingJob, setIsFetchingJob] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);

  const addSkill = (e) => {
    if (e.key === 'Enter' && newSkill.trim()) {
      setSkills([...skills, newSkill.trim()]);
      setNewSkill('');
    }
  };
  const handleAnalyzeJobUrl = () => {
    setIsFetchingJob(true);
    setTimeout(() => {
      setIsFetchingJob(false);
    }, 600);
  };

  const applySaraminJob = (job) => {
    setJobUrl(job.url);
    setTargetCompany(`${job.company} · ${job.title}`);
    setJobSummary(`${job.skills.join(', ')} 기반의 AI 백엔드 아키텍처 설계 및 서비스 운영`);
    setJobStrategy(job.strategy);
    workspaceRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const startAnalysis = () => {
    setLoadingStep(1);
    setTimeout(() => setLoadingStep(2), 800);
    setTimeout(() => setLoadingStep(3), 1600);
    setTimeout(() => {
      setLoadingStep(0);
      navigate('/report/1');
    }, 2400);
  };

  return (
    <div className="space-y-10 pb-16">
      {/* 1. 웰컴 히어로 배너 */}
      <section className="rounded-3xl bg-gradient-to-br from-amber-50 via-orange-50/70 to-stone-100 border border-amber-200/70 p-8 md:p-10 shadow-xs">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-amber-200 text-amber-700 text-xs font-bold shadow-2xs">
            <HeartHandshake className="w-4 h-4 text-amber-500" />
            <span>당신만의 1:1 AI 커리어 파트너</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-stone-900 leading-snug">
            내 이력서의 <span className="text-amber-600">강점과 보완점</span>을 먼저 살피고,{' '}
            기업 맞춤형 합격 전략을 세워보세요
          </h1>
          <p className="text-stone-600 text-sm md:text-base leading-relaxed">
            이력서 분석부터 채용 공고 링크 진단, 그리고 사람인에서 찾은 같은 직무의 다른 기업 공고 비교까지 한 번에 도와드릴게요.
          </p>
        </div>
      </section>

      {/* 2. 2단 분할 핵심 분석 워크스페이스 */}
      <div ref={workspaceRef} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* [좌측 패널] 내 이력서 등록 + 강점 & 보완점 진단 */}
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
                onClick={() => setInputTab('file')}
                className={`px-3 py-1 rounded-md transition cursor-pointer ${inputTab === 'file' ? 'bg-white text-amber-700 shadow-2xs' : 'text-stone-600'}`}
              >
                PDF 업로드
              </button>
              <button
                type="button"
                onClick={() => setInputTab('text')}
                className={`px-3 py-1 rounded-md transition cursor-pointer ${inputTab === 'text' ? 'bg-white text-amber-700 shadow-2xs' : 'text-stone-600'}`}
              >
                직접 입력
              </button>
            </div>
          </div>

          <div className="p-6 space-y-5 flex-1">
            {inputTab === 'file' ? (
              <label className="border-2 border-dashed border-amber-200 hover:border-amber-400 bg-amber-50/30 rounded-2xl p-4 flex items-center gap-4 cursor-pointer transition">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-stone-800 truncate">{fileName}</p>
                  <p className="text-xs text-stone-500 mt-0.5">클릭하여 다른 PDF 이력서로 변경</p>
                </div>
                <input
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={(e) => e.target.files[0] && setFileName(e.target.files[0].name)}
                />
              </label>
            ) : (
              <textarea
                rows={3}
                className="w-full p-3 border border-stone-200 rounded-xl text-xs outline-none focus:border-amber-500"
                placeholder="이력서 본문을 붙여넣어 주세요..."
              />
            )}

            {/* 보유 기술 및 경험 수정 */}
            <div className="p-4 bg-[#FAF8F5] rounded-xl border border-stone-200/80 space-y-2.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-stone-700">추출된 기술 스택 (수정 가능)</label>
                <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> 파싱 완료
                </span>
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
                  className="px-2 py-1 text-xs bg-transparent border-b border-stone-300 focus:border-amber-500 outline-none w-20"
                />
              </div>
            </div>
            {/* AI 이력서 자체 진단: 강점(Strengths) & 보완점(Weaknesses) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200/80 space-y-2">
                <div className="flex items-center gap-1.5 text-emerald-800 font-bold text-xs">
                  <ThumbsUp className="w-3.5 h-3.5 text-emerald-600" />
                  <span>이력서 핵심 강점</span>
                </div>
                <ul className="text-xs text-emerald-950/80 space-y-1.5 leading-relaxed">
                  <li>• FastAPI와 OpenAI API를 결합한 <strong>실전 RAG 서비스 구현 경험</strong> 보유</li>
                  <li>• Docker 기반 컨테이너 환경 구성 및 RDBMS 설계 역량 갖춤</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200/80 space-y-2">
                <div className="flex items-center gap-1.5 text-amber-800 font-bold text-xs">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                  <span>보완하면 좋을 점</span>
                </div>
                <ul className="text-xs text-amber-950/80 space-y-1.5 leading-relaxed">
                  <li>• 성능 개선(청크 조정)의 <strong>정량적 수치(%, 초)</strong>가 빠져 있음</li>
                  <li>• 사용한 Vector DB(Chroma 등) 기술명이 명시되지 않음</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* [우측 패널] 채용 공고 링크 분석 + 기업 요구 조건 & 합격 전략 */}
        <section className="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden flex flex-col">
          <div className="p-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/60">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h2 className="font-bold text-stone-800">채용 공고 분석 & 합격 전략</h2>
            </div>
          </div>

          <div className="p-6 space-y-4 flex-1 flex flex-col">
            {/* 채용 공고 링크 입력창 */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={jobUrl}
                  onChange={(e) => setJobUrl(e.target.value)}
                  placeholder="채용 공고 링크(URL)를 붙여넣으세요"
                  className="w-full pl-9 pr-3 py-2.5 bg-[#FAF8F5] border border-stone-200 rounded-xl text-xs text-stone-700 outline-none focus:bg-white focus:border-amber-500"
                />
              </div>
              <button
                type="button"
                onClick={handleAnalyzeJobUrl}
                className="px-4 py-2.5 bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold rounded-xl transition shrink-0 cursor-pointer"
              >
                {isFetchingJob ? '분석 중...' : '공고 분석'}
              </button>
            </div>

            {/* 기업 · 직무 요약 박스 */}
            <div className="p-4 bg-[#FAF8F5] rounded-xl border border-stone-200/80 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-900">
                <Target className="w-3.5 h-3.5 text-amber-600" />
                <span>{targetCompany}</span>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">{jobSummary}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200/70 text-[11px] font-semibold">
                  필수 · Python / FastAPI
                </span>
                <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200/70 text-[11px] font-semibold">
                  필수 · LLM API 활용
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[11px] font-semibold">
                  우대 · AWS / Vector DB
                </span>
              </div>
            </div>

            {/* AI 채용 합격 전략 카드 */}
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-2 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                <Compass className="w-4 h-4 text-amber-600" />
                <span>이 기업에 채용되기 위한 AI 합격 전략</span>
              </div>
              <p className="text-xs text-stone-700 leading-relaxed">{jobStrategy}</p>
            </div>
          </div>
        </section>
      </div>
      {/* 3. 사람인(Saramin) 동일 직무 다른 업체 추천 공고 섹션 */}
      <section className="bg-white rounded-3xl border border-stone-200/90 p-6 md:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-600 border border-blue-200/70 text-xs font-extrabold">
                사람인(Saramin) 실시간 연동
              </span>
              <h2 className="text-lg font-extrabold text-stone-900">
                같은 직무의 다른 기업 채용 공고도 함께 확인해 보세요
              </h2>
            </div>
            <p className="text-xs text-stone-500 mt-1">
              내 이력서의 핵심 직무(<strong>AI · 백엔드 개발</strong>)와 일치하는 다른 기업의 채용 공고입니다. 클릭하면 바로 분석할 수 있어요.
            </p>
          </div>
          <a
            href="https://saramin.co.kr"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 shrink-0"
          >
            <span>사람인에서 더보기</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* 3열 추천 공고 카드 그리드 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SARAMIN_JOBS.map((job) => (
            <div
              key={job.id}
              className="p-5 rounded-2xl bg-[#FAF8F5] border border-stone-200/80 hover:border-amber-300 hover:shadow-sm transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-stone-600 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-stone-400" />
                    {job.company}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">
                    {job.deadline}
                  </span>
                </div>
                <h3 className="font-extrabold text-sm text-stone-900 leading-snug">{job.title}</h3>
                <p className="text-xs text-stone-500">
                  {job.career} · {job.location}
                </p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {job.skills.map((s, idx) => (
                    <span key={idx} className="px-2 py-0.5 bg-white border border-stone-200 rounded text-[11px] font-medium text-stone-600">
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-2 border-t border-stone-200/60">
                <a
                  href={job.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-2 text-center rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-xs font-bold text-stone-700 transition"
                >
                  사람인 원문
                </a>
                <button
                  type="button"
                  onClick={() => applySaraminJob(job)}
                  className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition cursor-pointer"
                >
                  이 공고로 진단
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. 최종 매칭 리포트 생성 바 */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm text-stone-600">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <p>
            이력서 강점과 기업 합격 전략이 정리되었어요. <strong className="text-stone-900">1:1 정밀 매칭 리포트</strong>를 확인해 볼까요?
          </p>
        </div>
        <button
          type="button"
          onClick={startAnalysis}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-bold px-8 py-3.5 rounded-xl shadow-md shadow-amber-200/70 transition-all cursor-pointer"
        >
          <span>최종 매칭 & 갭 리포트 보기</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* 로딩 모달 */}
      {Boolean(loadingStep) && (
        <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-7 shadow-xl space-y-6 border border-stone-100">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <div>
                <h3 className="font-extrabold text-lg text-stone-900">정밀 매칭 리포트를 만들고 있어요</h3>
                <p className="text-xs text-stone-500">잠시만 기다려 주세요 (약 2초 소요)</p>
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
