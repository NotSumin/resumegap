import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText, PenTool,Target, MessageSquareHeart, ArrowRight, MessageCircle, Send, X,
  CheckCircle2, ChevronDown, ChevronUp, Award, Users, TrendingUp
} from 'lucide-react';
import HeroMotionStage from '../components/HeroMotionStage';
import { apiRequest } from '../api.js';

const SERVICES = [
  {
    step: 'STEP 01',
    title: '맞춤형 한글 이력서 빌더',
    desc: '기존 엑셀·워드 파일을 자동 인식하고, 보유한 기업 양식(.docx)에 데이터를 그대로 삽입해 즉시 출력합니다.',
    cta: '이력서 작성 시작하기',
    path: '/resume-builder',
    icon: FileText,
    image: '/images/step1.jpg',
  },
  {
    step: 'STEP 02',
    title: '자소서 · 맞춤법 코칭',
    desc: '필수 3대 항목 작성 힌트와 함께 맞춤법·문장 교정 제안을 확인하고, 원하는 항목만 골라 본문에 적용합니다.',
    cta: '자소서 코칭 받기',
    path: '/cover-letter',
    icon: PenTool,
    image: '/images/step2.jpg',
  },
  {
    step: 'STEP 03',
    title: '공고 매칭 · 갭 진단',
    desc: '지원할 기업 채용공고의 자격요건·우대사항과 내 이력서를 정밀 대조해 부족한 역량(Gap)과 보완 전략을 분석합니다.',
    cta: '공고 매칭 진단하기',
    path: '/analyze',
    icon: Target,
    image: '/images/step3.jpg',
  },
  {
    step: 'STEP 04',
    title: 'AI 실전 모의면접',
    desc: '작성한 이력서와 자기소개서를 기반으로 예상 압박 질문을 생성하고 실시간 답변 피드백을 제공합니다.',
    cta: '모의면접 시작하기',
    path: '/interview',
    icon: MessageSquareHeart,
    image: '/images/step4.jpg',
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
    a: '네. 백엔드가 찾은 맞춤법·띄어쓰기 항목을 고친 이유와 함께 보여주고, 원하는 교정만 선택해 본문에 반영할 수 있습니다. 실제 경력과 문맥은 적용 전에 확인해 주세요.',
  },
];

function RevealOnScroll({ children, delay = 0, className = '' }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
        }
      },
      { threshold: 0.14 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12'
      } ${className}`}
    >
      {children}
    </div>
  );
}
export default function HomePage({ onOpenLogin, onLogin }) {
  const [openFaq, setOpenFaq] = useState(0);
  const [stats, setStats] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', content: '안녕하세요! 이력서, 자기소개서, 공고 분석, 면접 준비 중 무엇이 궁금하신가요?', mode: 'rules' },
  ]);
  const [isDarkSection, setIsDarkSection] = useState(false);
  const contentRef = useRef(null);
  const servicesSectionRef = useRef(null);

  useEffect(() => {
    const target = servicesSectionRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsDarkSection(entry.isIntersecting);
      },
      {
        rootMargin: '-25% 0px -25% 0px',
        threshold: 0.05,
      }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest('/stats')
      .then((result) => {
        if (active) setStats(result);
      })
      .catch(() => {
        if (active) setStats({});
      });
    return () => {
      active = false;
    };
  }, []);

  const sendChatMessage = async (event) => {
    event.preventDefault();
    const message = chatInput.trim();
    if (!message || chatLoading) return;
    const history = chatMessages.slice(-8).map(({ role, content }) => ({ role, content }));
    setChatMessages((current) => [...current, { role: 'user', content: message }]);
    setChatInput('');
    setChatLoading(true);
    try {
      const result = await apiRequest('/chat', { method: 'POST', body: { message, history } });
      setChatMessages((current) => [...current, { role: 'assistant', content: result.reply, mode: result.mode }]);
    } catch (error) {
      setChatMessages((current) => [
        ...current,
        { role: 'assistant', content: error.message || '챗봇에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.', mode: 'rules' },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleHeroClick = () => {
    contentRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div
      className={`pb-20 transition-colors duration-700 ease-in-out ${
        isDarkSection ? 'bg-[#111c14]' : 'bg-transparent'
      }`}
    >
      <HeroMotionStage />

      <div ref={contentRef} className="max-w-7xl mx-auto px-4 md:px-6 space-y-24 pt-20 scroll-mt-16">
      <div className="max-w-7xl mx-auto px-4 md:px-6 space-y-24 pt-20">
        {/* 핵심 성과 지표 배너 */}
        <RevealOnScroll>
          <section className="max-w-6xl mx-auto">
            <div className="bg-[#fbfdfb] rounded-3xl border border-[#d7e2d8] p-8 md:p-10 shadow-xs">
              <div className="text-center mb-8">
                <span className="text-xs font-extrabold text-[#2f6f44] tracking-widest uppercase">PROVEN PERFORMANCE</span>
                <h2 className="text-xl md:text-2xl font-black text-[#162419] mt-1">
                  굿바이브에 저장된 준비 기록
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center divide-y md:divide-y-0 md:divide-x divide-[#e3f0e5]">
                <div className="pt-4 md:pt-0 space-y-1">
                  <div className="inline-flex p-2.5 bg-[#e3f0e5] text-[#2f6f44] rounded-xl mb-1">
                    <Users className="w-5 h-5" />
                  </div>
                  <p className="text-3xl md:text-4xl font-black text-[#162419]">{stats?.analyses == null ? '—' : `${stats.analyses.toLocaleString()}건`}</p>
                  <p className="text-xs font-bold text-[#546657]">저장된 이력서 · 공고 분석</p>
                </div>
                <div className="pt-4 md:pt-0 space-y-1">
                  <div className="inline-flex p-2.5 bg-[#e3f0e5] text-[#2f6f44] rounded-xl mb-1">
                    <Award className="w-5 h-5" />
                  </div>
                  <p className="text-3xl md:text-4xl font-black text-[#2f6f44]">{stats?.companies == null ? '—' : `${stats.companies.toLocaleString()}곳`}</p>
                  <p className="text-xs font-bold text-[#546657]">등록된 채용 기업</p>
                </div>
                <div className="pt-4 md:pt-0 space-y-1">
                  <div className="inline-flex p-2.5 bg-[#e3f0e5] text-[#2f6f44] rounded-xl mb-1">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <p className="text-3xl md:text-4xl font-black text-[#162419]">{stats?.interviews == null ? '—' : `${stats.interviews.toLocaleString()}회`}</p>
                  <p className="text-xs font-bold text-[#546657]">저장된 면접 연습</p>
                </div>
              </div>
            </div>
          </section>

        </RevealOnScroll>
        {/* WHAT WE DO: 진입 시 배경 다크 전환 + 카드 순차 리빌 */}
        <section ref={servicesSectionRef} className="max-w-6xl mx-auto space-y-8 py-6">
          <RevealOnScroll>
            <div className="text-center space-y-2">
              <span
                className={`text-xs font-extrabold tracking-widest uppercase transition-colors duration-700 ${
                  isDarkSection ? 'text-[#86c297]' : 'text-[#2f6f44]'
                }`}
              >
                WHAT WE DO
              </span>
              <h2
                className={`text-2xl md:text-3xl font-black transition-colors duration-700 ${
                  isDarkSection ? 'text-white' : 'text-[#162419]'
                }`}
              >
                굿바이브에서 어떤 서비스를 받을 수 있나요?
              </h2>
              <p
                className={`text-xs md:text-sm transition-colors duration-700 ${
                  isDarkSection ? 'text-stone-300' : 'text-[#546657]'
                }`}
              >
                서류 작성부터 문장 교정, 공고 진단, 실전 모의면접까지 단계별 AI 코칭 솔루션을 제공합니다.
              </p>
            </div>
          </RevealOnScroll>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Link
              to="/resume-builder"
              className="group bg-[#fbfdfb] p-7 rounded-3xl border border-[#d7e2d8] hover:border-[#2f6f44] shadow-xs hover:shadow-md transition flex flex-col justify-between space-y-6"
            >
              <div className="space-y-3">
                <div className="w-12 h-12 bg-[#e3f0e5] group-hover:bg-[#2f6f44] text-[#2f6f44] group-hover:text-white rounded-2xl flex items-center justify-center transition">
                  <FileText className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-extrabold text-[#2f6f44] block">STEP 01</span>
                <h3 className="text-lg font-black text-[#162419]">맞춤형 한글 이력서 빌더</h3>
                <p className="text-xs text-[#546657] leading-relaxed">
                  기존 엑셀·워드 파일을 자동 인식하고, 보유한 기업 양식(.docx)에 데이터를 그대로 삽입해 즉시 출력합니다.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#2f6f44]">
                이력서 작성 시작하기 <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>

            <Link
              to="/cover-letter"
              className="group bg-[#fbfdfb] p-7 rounded-3xl border border-[#d7e2d8] hover:border-[#2f6f44] shadow-xs hover:shadow-md transition flex flex-col justify-between space-y-6"
            >
              <div className="space-y-3">
                <div className="w-12 h-12 bg-[#e3f0e5] group-hover:bg-[#2f6f44] text-[#2f6f44] group-hover:text-white rounded-2xl flex items-center justify-center transition">
                  <PenTool className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-extrabold text-[#2f6f44] block">STEP 02</span>
                <h3 className="text-lg font-black text-[#162419]">자소서 · 맞춤법 부분 코칭</h3>
                <p className="text-xs text-[#546657] leading-relaxed">
                  필수 3대 항목 작성 힌트와 함께 맞춤법·문장 교정 제안을 확인하고, 원하는 항목만 골라 본문에 적용합니다.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#2f6f44]">
                자소서 코칭 받기 <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>

            <Link
              to="/interview"
              className="group bg-[#fbfdfb] p-7 rounded-3xl border border-[#d7e2d8] hover:border-[#2f6f44] shadow-xs hover:shadow-md transition flex flex-col justify-between space-y-6"
            >
              <div className="space-y-3">
                <div className="w-12 h-12 bg-[#e3f0e5] group-hover:bg-[#2f6f44] text-[#2f6f44] group-hover:text-white rounded-2xl flex items-center justify-center transition">
                  <MessageSquareHeart className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-extrabold text-[#2f6f44] block">STEP 03</span>
                <h3 className="text-lg font-black text-[#162419]">AI 실전 모의면접</h3>
                <p className="text-xs text-[#546657] leading-relaxed">
                  작성한 이력서와 자기소개서를 기반으로 예상 압박 질문을 생성하고 실시간 답변 피드백을 제공합니다.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#2f6f44]">
                모의면접 시작하기 <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          </div>
          <div className="space-y-4">
            {SERVICES.map((srv, idx) => {
              const Icon = srv.icon;
              return (
                <RevealOnScroll key={srv.path} delay={idx * 90}>
                  <Link
                    to={srv.path}
                    className={`group block rounded-2xl border p-2.5 shadow-xs hover:shadow-xl transition-all duration-500 ${
                      isDarkSection
                        ? 'bg-[#1a2b1f] hover:bg-[#223829] border-[#2f6f44]/50 hover:border-[#86c297]'
                        : 'bg-[#f4f7f4] hover:bg-[#eaf2eb] border-[#d7e2d8] hover:border-[#2f6f44]'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row items-stretch rounded-xl overflow-hidden bg-white border border-[#e3f0e5] md:h-44">
                      {/* 좌측 흰색 설명 카드 영역 */}
                      <div className="md:w-5/12 p-4 sm:px-6 sm:py-4 flex flex-col justify-between bg-white">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-[#2f6f44] text-white rounded-lg flex items-center justify-center shrink-0">
                              <Icon className="w-4 h-4" />
                            </div>
                            <span className="text-[11px] font-extrabold text-[#2f6f44]">
                              {srv.step}
                            </span>
                          </div>
                          <h3 className="text-base sm:text-lg font-black text-[#162419]">
                            {srv.title}
                          </h3>
                          <p className="text-xs text-[#546657] leading-relaxed line-clamp-2">
                            {srv.desc}
                          </p>
                        </div>

                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#2f6f44] group-hover:translate-x-1 transition-transform pt-1">
                          <span>{srv.cta}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>

                      {/* 우측 와이드 썸네일 사진 영역 */}
                      <div className="md:w-7/12 h-36 md:h-44 overflow-hidden bg-[#e3f0e5]">
                        <img
                          src={srv.image}
                          alt={srv.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                    </div>
                  </Link>
                </RevealOnScroll>
              );
            })}
          </div>
        </section>
        {/* 굿바이브 4단계 사용 가이드 */}
        <RevealOnScroll>
          <section className="max-w-6xl mx-auto space-y-10">
            <div className="text-center space-y-2">
              <span
                className={`text-xs font-extrabold tracking-widest uppercase transition-colors duration-700 ${
                  isDarkSection ? 'text-[#86c297]' : 'text-[#2f6f44]'
                }`}
              >
                HOW TO USE
              </span>
              <h2
                className={`text-2xl md:text-3xl font-black transition-colors duration-700 ${
                  isDarkSection ? 'text-white' : 'text-[#162419]'
                }`}
              >
                굿바이브 4단계 사용 가이드
              </h2>
              <p
                className={`text-xs md:text-sm transition-colors duration-700 ${
                  isDarkSection ? 'text-stone-300' : 'text-[#546657]'
                }`}
              >
                이력서 작성 - 자소서 작성 - 기업진단 - AI 매칭 &amp; 면접 준비 순서대로 진행하면 합격을 완성할 수 있습니다.
              </p>
            </div>

            <div className="bg-[#fbfdfb] rounded-3xl border border-[#d7e2d8] p-8 md:p-12 shadow-xs">
              <div className="relative grid grid-cols-1 md:grid-cols-4 gap-8">
                <div
                  aria-hidden="true"
                  className="hidden md:block absolute top-7 left-[12.5%] right-[12.5%] h-1 bg-[#2f6f44] rounded-full"
                />

                {USAGE_STEPS.map((st, idx) => (
                  <RevealOnScroll key={st.num} delay={idx * 120}>
                    <div className="relative z-10 flex flex-col items-center text-center space-y-3">
                      <div className="w-14 h-14 rounded-full bg-white border-4 border-[#2f6f44] text-[#2f6f44] font-black text-lg flex items-center justify-center shadow-sm">
                        {st.num}
                      </div>
                      <h3 className="text-base font-black text-[#162419] pt-1">{st.title}</h3>
                      <p className="text-xs text-[#546657] leading-relaxed max-w-xs">{st.desc}</p>
                    </div>
                  </RevealOnScroll>
                ))}
              </div>
            </div>
          </section>
        </RevealOnScroll>

        {/* FAQ */}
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

        {/* 하단 CTA 배너 */}
          <section className="max-w-6xl mx-auto bg-[#162419] text-white rounded-3xl p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center md:text-left">
              <h2 className="text-xl md:text-2xl font-black">고민하지 말고, 굿바이브와 함께 지금 시작하세요.</h2>
              <p className="text-xs text-[#b5d9be]">로그인하시면 작성 중인 이력서와 자기소개서를 언제든 이어서 관리할 수 있습니다.</p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenLogin || onLogin}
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

      {/* 우측 하단 챗봇 */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
        {chatOpen && (
          <div className="w-[340px] sm:w-[380px] bg-[#fbfdfb] rounded-3xl border border-[#d7e2d8] shadow-2xl overflow-hidden flex flex-col">
            <div className="bg-[#162419] px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="p-2 bg-[#2f6f44] rounded-xl">
                  <MessageCircle className="w-4 h-4 text-white" />
                </span>
                <div>
                  <h3 className="text-sm font-black">굿바이브 AI 챗봇</h3>
                  <p className="text-[11px] text-[#86c297]">이력서 · 자소서 · 공고 분석 · 면접 질문</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="p-1.5 text-stone-300 hover:text-white rounded-lg transition cursor-pointer"
                aria-label="챗봇 닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 h-80 overflow-y-auto space-y-3 bg-[#f2f6f2] text-xs">
              {chatMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-[#2f6f44] text-white font-medium rounded-br-sm'
                        : 'bg-white text-[#162419] border border-[#d7e2d8] rounded-bl-sm shadow-2xs'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-start">
                  <div className="px-3.5 py-2.5 rounded-2xl bg-white text-[#546657] border border-[#d7e2d8] text-xs">
                    답변을 작성하고 있습니다...
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={sendChatMessage}
              className="p-3 bg-white border-t border-[#d7e2d8] flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="질문을 입력하세요..."
                className="flex-1 px-3.5 py-2 text-xs bg-[#f2f6f2] rounded-xl focus:outline-none"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="p-2.5 bg-[#2f6f44] hover:bg-[#245735] disabled:bg-stone-300 text-white rounded-xl transition cursor-pointer"
                aria-label="전송"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        <button
          type="button"
          onClick={() => setChatOpen((prev) => !prev)}
          aria-label={chatOpen ? '챗봇 닫기' : 'AI 챗봇 열기'}
          className="group relative inline-flex items-center justify-center !p-0 !bg-transparent !border-0 !shadow-none hover:scale-110 transition-transform duration-300 cursor-pointer"
        >
          {chatOpen ? (
            <div className="w-14 h-14 rounded-full bg-[#2f6f44] flex items-center justify-center shadow-lg">
              <X strokeWidth={2.5} className="w-7 h-7 text-white" />
            </div>
          ) : (
            <div className="relative w-16 h-16 flex items-center justify-center drop-shadow-md">
              <svg
                viewBox="0 0 64 64"
                className="w-16 h-16 text-[#2f6f44] group-hover:text-[#162419] fill-current transition-colors"
                aria-hidden="true"
              >
                <path d="M32 6C17.088 6 5 16.745 5 30c0 13.255 12.088 24 27 24 4.86 0 9.42-1.14 13.36-3.14L59 58l-4.62-13.86C57.33 40.06 59 35.22 59 30 59 16.745 46.912 6 32 6z" />
              </svg>
            </div>
          )}
        </button>




      </div>
    </div>
  );
}
