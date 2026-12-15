import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText, PenTool, Target, MessageSquareHeart, ArrowRight,
  ChevronDown, ChevronUp, Users, Eye, Sparkles
} from 'lucide-react';
import HeroMotionStage from '../components/HeroMotionStage';

const SERVICE_TABS = [
  {
    id: 1,
    tabLabel: '1. 한글 이력서 작성',
    step: 'STEP 01',
    title: '맞춤형 한글 이력서 빌더',
    desc: '기존 엑셀·워드 파일을 자동 인식하고, 보유한 기업 양식(.docx)에 데이터를 그대로 삽입해 즉시 출력합니다. AI 일반 진단과 개조식 문체 변환으로 완성도를 높이세요.',
    cta: '이력서 작성 시작하기',
    path: '/resume-builder',
    icon: FileText,
    image: 'https://unsplash.com',
  },
  {
    id: 2,
    tabLabel: '2. 자소서 · 맞춤법 코칭',
    step: 'STEP 02',
    title: '자소서 · 맞춤법 부분 코칭',
    desc: '필수 3대 항목 작성 힌트와 함께 맞춤법·띄어쓰기·문장 교정 제안을 확인하고, AI가 고친 이유를 보며 원하는 항목만 골라 본문에 적용합니다.',
    cta: '자소서 코칭 받기',
    path: '/cover-letter',
    icon: PenTool,
    image: 'https://unsplash.com',
  },
  {
    id: 3,
    tabLabel: '3. 공고 매칭 · 갭 진단',
    step: 'STEP 03',
    title: '공고 매칭 · 역량 갭(Gap) 진단',
    desc: '지원할 기업 채용공고의 자격요건·우대사항과 내 이력서를 정밀 대조해 부족한 역량과 서류 보완 전략을 한눈에 분석합니다.',
    cta: '공고 매칭 진단하기',
    path: '/analyze',
    icon: Target,
    image: 'https://unsplash.com',
  },
  {
    id: 4,
    tabLabel: '4. AI 실전 모의면접',
    step: 'STEP 04',
    title: 'AI 실전 모의면접 & 피드백',
    desc: '작성한 이력서와 자기소개서, 공고 분석 결과를 기반으로 예상 압박 질문을 생성하고 실시간 답변 피드백을 제공합니다.',
    cta: '모의면접 시작하기',
    path: '/interview',
    icon: MessageSquareHeart,
    image: 'https://unsplash.com',
  },
];

const USAGE_STEPS = [
  {
    num: '1',
    title: '이력서 작성',
    desc: '기본 인적사항과 경력·자격증을 입력하거나 기존 파일을 불러와 표준 이력서를 완성합니다.',
  },
  {
    num: '2',
    title: '자소서 작성',
    desc: '문항별 작성 힌트와 AI 부분 교정으로 지원 동기와 직무 역량을 설득력 있게 다듬습니다.',
  },
  {
    num: '3',
    title: '기업진단',
    desc: '지원할 채용공고 URL이나 직무 요건을 입력해 기업이 요구하는 핵심 역량과 내 서류의 적합도를 진단합니다.',
  },
  {
    num: '4',
    title: 'AI 매칭 & 면접 준비',
    desc: '공고와의 역량 갭(Gap) 분석 리포트를 확인하고, 맞춤형 실전 모의면접으로 최종 합격을 준비합니다.',
  },
];

const FAQS = [
  {
    q: '기존에 작성해 둔 엑셀(.xlsx)이나 워드(.docx) 이력서도 바로 불러올 수 있나요?',
    a: '네, 가능합니다. 1단계 [한글 이력서 작성] 메뉴에서 기존 파일을 업로드하면 인적사항, 학력, 경력, 자격증 표 구조를 자동으로 인식해 입력란에 채워주며, 보유하신 자사양식(.docx)에 그대로 삽입해 다운로드할 수 있습니다.',
  },
  {
    q: '자기소개서 작성 시 어떤 항목부터 써야 할지 막막할 때는 어떻게 하나요?',
    a: '필수 3대 항목(지원 동기, 직무 경험 및 역량, 성장과정)마다 제공되는 [작성 힌트] 버튼을 누르면 핵심 키워드와 바로 활용할 수 있는 추천 도입 문구를 확인하고 클릭 한 번으로 본문에 추가할 수 있습니다.',
  },
  {
    q: 'AI가 고쳐준 자소서 문장을 제가 원하는 부분만 골라서 반영할 수 있나요?',
    a: '네! 우측 AI 코치에서 맞춤법 교정, 띄어쓰기, 결론부 실행력 보강 등 고친 이유와 함께 항목별 카드로 분리해 보여드리므로 원하는 항목만 [이 부분만 적용] 버튼으로 선택 반영할 수 있습니다.',
  },
];
function RandomRollNumber({ target, suffix, isLoaded }) {
  const [displayValue, setDisplayValue] = useState(0);
  const [started, setStarted] = useState(false);
  const spanRef = useRef(null);

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!started || !isLoaded) return;

    const finalNum = Math.max(0, Number(target) || 0);
    const digits = Math.max(2, String(finalNum).length);
    const minRand = digits <= 2 ? 10 : 10 ** (digits - 1);
    const maxRand = 10 ** digits - 1;

    const durationMs = 2000;
    const startTime = performance.now();

    const timer = setInterval(() => {
      const elapsed = performance.now() - startTime;
      if (elapsed >= durationMs) {
        setDisplayValue(finalNum);
        clearInterval(timer);
        return;
      }
      const nextRand = Math.floor(Math.random() * (maxRand - minRand + 1)) + minRand;
      setDisplayValue(nextRand);
    }, 40);

    return () => clearInterval(timer);
  }, [started, isLoaded, target]);

  return (
    <span ref={spanRef} className="tabular-nums">
      {displayValue.toLocaleString('ko-KR')}
      {suffix}
    </span>
  );
}

export default function HomePage({ onOpenLogin }) {
  const [activeTab, setActiveTab] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);
  const [coachingStats, setCoachingStats] = useState({
    memberCount: 0,
    todayVisitors: 0,
    totalAiCoaching: 0,
  });
  const [statsLoaded, setStatsLoaded] = useState(false);
  const contentRef = useRef(null);

  useEffect(() => {
    let active = true;
    const visitKey = 'goodvibe_main_visit_tracked';
    const track = sessionStorage.getItem(visitKey) ? 0 : 1;

    const loadOverview = async () => {
      try {
        let res = await fetch(`http://localhost:8000/api/stats/overview?track=${track}&path=/`);
        if (res.status === 404) {
          res = await fetch(`http://localhost:8000/stats/overview?track=${track}&path=/`);
        }
        if (!res.ok) throw new Error('코칭 내역 집계 조회 실패');
        if (track === 1) sessionStorage.setItem(visitKey, '1');
        const data = await res.json();
        if (active) {
          setCoachingStats({
            memberCount: data.member_count ?? 0,
            todayVisitors: data.today_visitors ?? 0,
            totalAiCoaching: data.total_ai_coaching ?? 0,
          });
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setStatsLoaded(true);
      }
    };

    loadOverview();
    return () => {
      active = false;
    };
  }, []);

  const handleHeroClick = () => {
    contentRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const currentService = SERVICE_TABS[activeTab];
  const CurrentIcon = currentService.icon;
  return (
    <div className="pb-20">
      <div onClick={handleHeroClick} title="클릭하면 아래 서비스 소개로 이동합니다" className="cursor-pointer">
        <HeroMotionStage />
      </div>

      <div ref={contentRef} className="max-w-7xl mx-auto px-4 md:px-6 space-y-24 pt-20 scroll-mt-16">
        <section className="max-w-6xl mx-auto">
          <div className="bg-[#fbfdfb] rounded-3xl border border-[#d7e2d8] p-8 md:p-10 shadow-xs">
            <div className="text-center mb-8">
              <span className="text-xs font-extrabold text-[#2f6f44] tracking-widest uppercase">PROVEN PERFORMANCE</span>
              <h2 className="text-xl md:text-2xl font-black text-[#162419] mt-1">
                굿바이브 코칭 내역
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center divide-y md:divide-y-0 md:divide-x divide-[#e3f0e5]">
              <div className="pt-4 md:pt-0 space-y-1">
                <div className="inline-flex p-2.5 bg-[#e3f0e5] text-[#2f6f44] rounded-xl mb-1">
                  <Users className="w-5 h-5" />
                </div>
                <p className="text-3xl md:text-4xl font-black text-[#162419]">
                  <RandomRollNumber target={coachingStats.memberCount} suffix="명" isLoaded={statsLoaded} />
                </p>
                <p className="text-xs font-bold text-[#546657]">회원수</p>
              </div>
              <div className="pt-4 md:pt-0 space-y-1">
                <div className="inline-flex p-2.5 bg-[#e3f0e5] text-[#2f6f44] rounded-xl mb-1">
                  <Eye className="w-5 h-5" />
                </div>
                <p className="text-3xl md:text-4xl font-black text-[#2f6f44]">
                  <RandomRollNumber target={coachingStats.todayVisitors} suffix="회" isLoaded={statsLoaded} />
                </p>
                <p className="text-xs font-bold text-[#546657]">오늘 접속자 수</p>
              </div>
              <div className="pt-4 md:pt-0 space-y-1">
                <div className="inline-flex p-2.5 bg-[#e3f0e5] text-[#2f6f44] rounded-xl mb-1">
                  <Sparkles className="w-5 h-5" />
                </div>
                <p className="text-3xl md:text-4xl font-black text-[#162419]">
                  <RandomRollNumber target={coachingStats.totalAiCoaching} suffix="회" isLoaded={statsLoaded} />
                </p>
                <p className="text-xs font-bold text-[#546657]">총 ai 코칭 횟수</p>
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-6xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-extrabold text-[#2f6f44] tracking-widest uppercase">WHAT WE DO</span>
            <h2 className="text-2xl md:text-3xl font-black text-[#162419]">
              굿바이브에서 어떤 서비스를 받을 수 있나요?
            </h2>
            <p className="text-xs md:text-sm text-[#546657]">
              서류 작성부터 문장 교정, 실전 모의면접까지 단계별 AI 코칭 솔루션을 제공합니다.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2.5">
            {SERVICE_TABS.map((tab, idx) => {
              const Icon = tab.icon;
              const isSelected = activeTab === idx;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(idx)}
                  className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-xs sm:text-sm font-extrabold border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#2f6f44] text-white border-[#2f6f44] shadow-md -translate-y-0.5'
                      : 'bg-[#fbfdfb] text-[#546657] border-[#d7e2d8] hover:border-[#2f6f44] hover:text-[#162419]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.tabLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="bg-[#fbfdfb] rounded-3xl border border-[#d7e2d8] p-4 sm:p-6 shadow-xs flex flex-col lg:flex-row items-stretch gap-6">
            <div className="lg:w-5/12 bg-white rounded-2xl border border-[#e3f0e5] p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <div className="w-12 h-12 bg-[#e3f0e5] text-[#2f6f44] rounded-2xl flex items-center justify-center">
                  <CurrentIcon className="w-6 h-6" />
                </div>
                <span className="text-xs font-extrabold text-[#2f6f44] block">{currentService.step}</span>
                <h3 className="text-xl sm:text-2xl font-black text-[#162419]">{currentService.title}</h3>
                <p className="text-xs sm:text-sm text-[#546657] leading-relaxed">{currentService.desc}</p>
              </div>

              <div>
                <Link
                  to={currentService.path}
                  className="inline-flex items-center gap-1.5 px-5 py-3 bg-[#2f6f44] hover:bg-[#245735] text-white rounded-xl text-xs font-extrabold transition"
                >
                  <span>{currentService.cta}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <Link
              to={currentService.path}
              className="lg:w-7/12 min-h-64 sm:min-h-80 rounded-2xl overflow-hidden bg-[#e3f0e5] relative group block"
            >
              <img
                src={currentService.image}
                alt={currentService.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            </Link>
          </div>
        </section>

        <section className="max-w-6xl mx-auto space-y-10">
          <div className="text-center space-y-2">
            <span className="text-xs font-extrabold text-[#2f6f44] tracking-widest uppercase">HOW TO USE</span>
            <h2 className="text-2xl md:text-3xl font-black text-[#162419]">
              굿바이브 4단계 사용 가이드
            </h2>
            <p className="text-xs md:text-sm text-[#546657]">
              이력서 작성 - 자소서 작성 - 기업진단 - AI 매칭 &amp; 면접 준비 순서대로 진행하면 합격을 완성할 수 있습니다.
            </p>
          </div>

          <div className="bg-[#fbfdfb] rounded-3xl border border-[#d7e2d8] p-8 md:p-12 shadow-xs">
            <div className="relative grid grid-cols-1 md:grid-cols-4 gap-8">
              <div
                aria-hidden="true"
                className="hidden md:block absolute top-7 left-[12.5%] right-[12.5%] h-1 bg-[#2f6f44] rounded-full"
              />

              {USAGE_STEPS.map((st) => (
                <div key={st.num} className="relative z-10 flex flex-col items-center text-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-white border-4 border-[#2f6f44] text-[#2f6f44] font-black text-lg flex items-center justify-center shadow-sm">
                    {st.num}
                  </div>
                  <h3 className="text-base font-black text-[#162419] pt-1">{st.title}</h3>
                  <p className="text-xs text-[#546657] leading-relaxed max-w-xs">{st.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="max-w-4xl mx-auto space-y-6">
          <div className="text-center space-y-1">
            <span className="text-xs font-extrabold text-[#2f6f44] tracking-widest uppercase">FAQ</span>
            <h2 className="text-2xl font-black text-[#162419]">자주 묻는 질문</h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, idx) => {
              const opened = openFaq === idx;
              return (
                <div key={idx} className="bg-[#fbfdfb] rounded-2xl border border-[#d7e2d8] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(opened ? -1 : idx)}
                    className="w-full p-5 flex justify-between items-center text-left font-extrabold text-sm text-[#162419] cursor-pointer"
                  >
                    <span>Q. {faq.q}</span>
                    {opened ? <ChevronUp className="w-4 h-4 text-[#2f6f44] shrink-0" /> : <ChevronDown className="w-4 h-4 text-[#546657] shrink-0" />}
                  </button>
                  {opened && (
                    <div className="px-5 pb-5 pt-2 text-xs text-[#546657] leading-relaxed border-t border-[#e3f0e5]">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="max-w-6xl mx-auto bg-[#162419] text-white rounded-3xl p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left">
            <h2 className="text-xl md:text-2xl font-black">고민하지 말고, 굿바이브와 함께 지금 시작하세요.</h2>
            <p className="text-xs text-[#b5d9be]">로그인하시면 작성 중인 이력서와 자기소개서를 언제든 이어서 관리할 수 있습니다.</p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenLogin}
              className="px-6 py-3.5 bg-white text-[#162419] hover:bg-[#e3f0e5] rounded-xl text-xs font-extrabold transition cursor-pointer"
            >
              로그인하고 시작하기
            </button>
            <Link
              to="/resume-builder"
              className="px-6 py-3.5 bg-[#2f6f44] hover:bg-[#3a8553] text-white rounded-xl text-xs font-extrabold transition"
            >
              이력서 바로 작성
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
