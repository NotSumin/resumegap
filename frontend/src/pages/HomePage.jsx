import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText, PenTool, MessageSquareHeart, ArrowRight, MessageCircle, Send, X,
  CheckCircle2, ChevronDown, ChevronUp, Award, Users, TrendingUp
} from 'lucide-react';
import HeroMotionStage from '../components/HeroMotionStage';
import { apiRequest } from '../api.js';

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

export default function HomePage({ onLogin }) {
  const [openFaq, setOpenFaq] = useState(0);
  const [stats, setStats] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', content: '안녕하세요! 이력서, 자기소개서, 공고 분석, 면접 준비 중 무엇이 궁금하신가요?', mode: 'rules' },
  ]);

  useEffect(() => {
    let active = true;
    apiRequest('/stats').then((result) => { if (active) setStats(result); }).catch(() => { if (active) setStats({}); });
    return () => { active = false; };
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
      setChatMessages((current) => [...current, { role: 'assistant', content: error.message || '챗봇에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.', mode: 'rules' }]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="pb-20">
      <HeroMotionStage />

      <div className="max-w-7xl mx-auto px-4 md:px-6 space-y-24 pt-20">
        {/* 핵심 성과 지표 배너 */}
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

        {/* WHAT WE DO */}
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
        </section>
        {/* REAL STORY */}
        <section className="max-w-6xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-extrabold text-[#2f6f44] tracking-widest uppercase">REAL STORY</span>
            <h2 className="text-2xl md:text-3xl font-black text-[#162419]">
              굿바이브 사용자들의 서류 · 면접 합격 스토리
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { company: '현대모비스 협력사', role: '기계·금형 설계 (경력 3년)', quote: '엑셀 이력서 내용을 한 번에 불러와 자사양식 docx로 바로 출력해서 시간을 크게 아꼈습니다.' },
              { company: 'IT 플랫폼 기업', role: '서비스 기획 · PM (신입)', quote: '자소서 작성 힌트 키워드 덕분에 막막했던 지원동기와 직무 역량을 구조화할 수 있었어요.' },
              { company: '글로벌 소비재 기업', role: '영업관리 · 마케팅 (이직)', quote: 'AI가 고친 이유를 하나씩 보면서 제가 원하는 문장만 골라 반영할 수 있어 정말 편했습니다.' },
              { company: '제조 · 엔지니어링', role: '품질관리 · 공정기술 (신입)', quote: '개조식 문체 변환과 핵심 성과 수치화 가이드 덕분에 서류 합격률이 눈에 띄게 올랐습니다.' },
            ].map((story, i) => (
              <div key={i} className="bg-[#fbfdfb] p-5 rounded-2xl border border-[#d7e2d8] space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#2f6f44] bg-[#e3f0e5] px-2.5 py-1 rounded-lg">
                    <CheckCircle2 className="w-3 h-3" /> {story.company}
                  </span>
                  <p className="text-xs font-extrabold text-[#162419]">{story.role}</p>
                  <p className="text-xs text-[#546657] leading-relaxed">"{story.quote}"</p>
                </div>
              </div>
            ))}
          </div>
        </section>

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
              onClick={onLogin}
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

      {chatOpen && <section className="fixed bottom-24 right-5 z-50 flex h-[min(520px,calc(100vh-8rem))] w-[min(370px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-[#d7e2d8] bg-white shadow-2xl" aria-label="굿바이브 커리어 챗봇">
        <header className="flex items-center justify-between bg-[#162419] px-5 py-4 text-white"><div><b className="text-sm">커리어 도우미</b><p className="mt-0.5 text-[11px] text-[#b5d9be]">굿바이브 서비스 안내</p></div><button type="button" aria-label="챗봇 닫기" onClick={() => setChatOpen(false)} className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button></header>
        <div className="flex-1 space-y-3 overflow-y-auto bg-[#f7faf7] p-4" aria-live="polite">{chatMessages.map((item, index) => <div key={`${item.role}-${index}`} className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${item.role === 'user' ? 'rounded-br-md bg-[#2f6f44] text-white' : 'rounded-bl-md border border-[#e3f0e5] bg-white text-[#26372b]'}`}>{item.content}{item.role === 'assistant' && <span className="mt-1 block text-[9px] font-bold text-[#77917d]">{item.mode === 'ai' ? 'AI 답변' : '기본 안내'}</span>}</div></div>)}{chatLoading && <p className="text-xs text-[#546657]">답변을 준비하고 있어요…</p>}</div>
        <form onSubmit={sendChatMessage} className="flex gap-2 border-t border-[#e3f0e5] bg-white p-3"><input value={chatInput} onChange={(event) => setChatInput(event.target.value)} maxLength={2000} aria-label="챗봇 질문" placeholder="궁금한 내용을 입력하세요" className="min-w-0 flex-1 rounded-xl border border-[#d7e2d8] px-3 py-2.5 text-xs outline-none focus:border-[#2f6f44]" /><button type="submit" disabled={!chatInput.trim() || chatLoading} aria-label="질문 보내기" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2f6f44] text-white hover:bg-[#245735] disabled:opacity-50"><Send className="h-4 w-4" /></button></form>
      </section>}
      <button type="button" onClick={() => setChatOpen((open) => !open)} aria-label={chatOpen ? '챗봇 닫기' : '커리어 챗봇 열기'} aria-expanded={chatOpen} className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#2f6f44] text-white shadow-xl ring-4 ring-white transition hover:scale-105 hover:bg-[#245735]">{chatOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}</button>
    </div>
  );
}
