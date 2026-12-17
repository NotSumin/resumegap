import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutGrid, FileText, PenTool, LineChart, Mic, User,
  ArrowRight, RotateCcw, Check, Sparkles
} from 'lucide-react';
import { useCareer } from '../App';

export default function MyPage() {
  const { user, sharedData } = useCareer();
  const [activeTab, setActiveTab] = useState('overview');

  const displayName = user?.name || sharedData?.candidateName || '회원';

  const sideMenus = [
    { id: 'overview', label: '한눈에 보기', icon: LayoutGrid },
    { id: 'resume', label: '내 이력서', icon: FileText },
    { id: 'cover-letter', label: '자소서·문서', icon: PenTool },
    { id: 'analysis', label: '분석 결과', icon: LineChart },
    { id: 'interview', label: '면접 연습', icon: Mic },
    { id: 'profile', label: '프로필 설정', icon: User },
  ];

  const careerSteps = [
    { step: 'STEP 01', title: '한글 이력서 작성', desc: '기본 인적사항과 경력을 정리해요', path: '/resume-builder' },
    { step: 'STEP 02', title: '자소서 · 맞춤법 코칭', desc: '문항별 초안을 다듬고 교정해요', path: '/cover-letter' },
    { step: 'STEP 03', title: '공고 매칭 · 갭 진단', desc: '기업 공고와 역량 적합도를 확인해요', path: '/analyze' },
  ];

  return (
    <div className="max-w-7xl mx-auto pb-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 좌측 워크스페이스 사이드바 */}
        <aside className="lg:col-span-3 bg-[#fbfdfb] rounded-3xl border border-[#d7e2d8] p-5 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-[#e3f0e5]">
            <div className="w-11 h-11 rounded-full bg-[#2f6f44] text-white font-black text-base flex items-center justify-center shrink-0">
              {displayName.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black text-[#162419] whitespace-normal break-words">{displayName}</p>
              <p className="text-[11px] text-[#546657] font-bold">회원 계정</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="px-3 text-[10px] font-extrabold text-[#546657] tracking-widest uppercase block mb-2">
              MY WORKSPACE
            </span>
            {sideMenus.map((menu) => {
              const Icon = menu.icon;
              const isActive = activeTab === menu.id;
              return (
                <button
                  key={menu.id}
                  type="button"
                  onClick={() => setActiveTab(menu.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                    isActive
                      ? 'bg-[#e3f0e5] text-[#2f6f44]'
                      : 'text-[#546657] hover:bg-[#f2f6f2] hover:text-[#162419]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{menu.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 bg-[#f2f6f2] rounded-2xl border border-[#d7e2d8] space-y-1.5 text-[11px]">
            <p className="font-extrabold text-[#162419] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#2f6f44]" /> 결과는 참고 자료예요
            </p>
            <p className="text-[#546657] leading-relaxed">
              분석과 피드백은 준비를 돕기 위한 정보이며, 채용 결과를 단정하지 않습니다.
            </p>
          </div>
        </aside>

        {/* 우측 메인 대시보드 */}
        <div className="lg:col-span-9 space-y-6">
          {/* 상단 브레드크럼 */}
          <div className="flex justify-between items-center text-xs text-[#546657] px-1">
            <span>
              Workspace &gt; <strong className="text-[#162419]">{sideMenus.find((m) => m.id === activeTab)?.label}</strong>
            </span>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#2f6f44]">
                <span className="w-2 h-2 rounded-full bg-[#2f6f44]" /> 저장 계정
              </span>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="p-1.5 bg-[#fbfdfb] border border-[#d7e2d8] rounded-lg hover:bg-[#e3f0e5] text-[#546657] cursor-pointer"
                title="새로고침"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 환영 배너 카드 */}
          <div className="bg-gradient-to-r from-[#e6f2e8] via-[#edf5ee] to-[#f6faf7] rounded-3xl border border-[#cde0d0] p-7 md:p-9 flex justify-between items-center gap-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#2f6f44] tracking-wider uppercase">
                MY GOODVIBE <span className="w-2 h-2 rounded-full bg-[#2f6f44]" />
              </span>
              <h1 className="text-2xl md:text-3xl font-black text-[#162419]">
                {displayName}님, 오늘의 준비를 이어가 볼까요?
              </h1>
              <p className="text-xs text-[#546657]">
                이력서부터 면접 연습까지, 나의 준비 기록을 한곳에서 관리해요.
              </p>
              <div className="pt-2">
                <Link
                  to="/resume-builder"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#fbfdfb] hover:bg-[#2f6f44] text-[#162419] hover:text-white border border-[#b5d9be] rounded-xl text-xs font-extrabold shadow-2xs transition"
                >
                  <span>내 이력서 보기</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            <div className="hidden sm:flex w-20 h-20 rounded-full bg-white/80 border border-[#cde0d0] items-center justify-center shrink-0">
              <div className="w-10 h-10 rounded-full bg-[#e3f0e5] text-[#2f6f44] flex items-center justify-center">
                <Check className="w-5 h-5 stroke-[2.5]" />
              </div>
            </div>
          </div>

          {/* 3대 현황 요약 카드 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#fbfdfb] rounded-2xl border border-[#d7e2d8] p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#546657]">
                <span className="p-2 bg-[#f5efe6] text-[#8a6d3b] rounded-xl">
                  <FileText className="w-4 h-4" />
                </span>
                <span>내 이력서</span>
              </div>
              <p className="text-2xl font-black text-[#162419]">
                0 <span className="text-xs font-bold text-[#546657]">건</span>
              </p>
              <Link to="/resume-builder" className="inline-block text-[11px] font-extrabold text-[#2f6f44] hover:underline">
                자세히 &gt;
              </Link>
            </div>

            <div className="bg-[#fbfdfb] rounded-2xl border border-[#d7e2d8] p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#546657]">
                <span className="p-2 bg-[#e3f0e5] text-[#2f6f44] rounded-xl">
                  <LineChart className="w-4 h-4" />
                </span>
                <span>분석 결과</span>
              </div>
              <p className="text-2xl font-black text-[#162419]">
                0 <span className="text-xs font-bold text-[#546657]">건</span>
              </p>
              <Link to="/analyze" className="inline-block text-[11px] font-extrabold text-[#2f6f44] hover:underline">
                자세히 &gt;
              </Link>
            </div>

            <div className="bg-[#fbfdfb] rounded-2xl border border-[#d7e2d8] p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#546657]">
                <span className="p-2 bg-[#e3f0e5] text-[#2f6f44] rounded-xl">
                  <Mic className="w-4 h-4" />
                </span>
                <span>면접 연습</span>
              </div>
              <p className="text-2xl font-black text-[#162419]">
                0 <span className="text-xs font-bold text-[#546657]">건</span>
              </p>
              <Link to="/interview" className="inline-block text-[11px] font-extrabold text-[#2f6f44] hover:underline">
                자세히 &gt;
              </Link>
            </div>
          </div>

          {/* 하단 취업 준비 흐름 섹션 */}
          <div className="bg-[#fbfdfb] rounded-3xl border border-[#d7e2d8] p-6 md:p-8 space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <span className="text-[10px] font-extrabold text-[#2f6f44] tracking-widest uppercase block">
                  YOUR CAREER PATH
                </span>
                <h2 className="text-lg font-black text-[#162419] mt-0.5">취업 준비 흐름</h2>
                <p className="text-xs text-[#546657]">필요한 단계를 하나씩 채워 보세요</p>
              </div>
              <span className="px-3 py-1 bg-[#f2f6f2] border border-[#d7e2d8] rounded-full text-xs font-extrabold text-[#546657]">
                0 / 3 완료
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {careerSteps.map((st) => (
                <Link
                  key={st.step}
                  to={st.path}
                  className="p-5 bg-[#f2f6f2] hover:bg-[#e3f0e5] rounded-2xl border border-[#d7e2d8] hover:border-[#2f6f44] transition space-y-2"
                >
                  <span className="text-[11px] font-extrabold text-[#2f6f44]">{st.step}</span>
                  <h3 className="text-sm font-black text-[#162419]">{st.title}</h3>
                  <p className="text-xs text-[#546657]">{st.desc}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
