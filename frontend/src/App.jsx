import { createContext, useContext, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { FileText, PenTool, Compass, MessageSquareHeart, Hand, CheckCircle2 } from 'lucide-react';
import './App.css'; // 보태니컬 세이지 & 포레스트 테마 연결
import ResumeBuilderPage from './pages/ResumeBuilderPage';
import CoverLetterPage from './pages/CoverLetterPage';
import AnalyzePage from './pages/AnalyzePage';
import ReportPage from './pages/ReportPage';
import InterviewPage from './pages/InterviewPage';

const CareerContext = createContext();
export const useCareer = () => useContext(CareerContext);

function NavLayout({ children, toast }) {
  const location = useLocation();
  const menus = [
    { path: '/resume-builder', label: '1. 한글 이력서 작성', icon: FileText },
    { path: '/cover-letter', label: '2. 자소서 · 맞춤법 코칭', icon: PenTool },
    { path: '/analyze/new', label: '3. 공고 매칭 · 갭 진단', icon: Compass },
    { path: '/interview', label: '4. AI 실전 모의면접', icon: MessageSquareHeart },
  ];

  return (
    <div className="min-h-screen bg-[#EEF2EE] text-[#162419] relative">
      <header className="sticky top-0 z-40 bg-[#FBFDFB]/95 backdrop-blur-md border-b border-[#D7E2D8] print:hidden">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex justify-between items-center gap-4">
          {/* good vibe 로고 (굿바이 웨이빙 핸드 모티프 + 포레스트 그린) */}
          <Link to="/analyze/new" className="flex items-center gap-2.5 font-extrabold text-xl text-[#162419] shrink-0">
            <span className="p-2 bg-[#2F6F44] text-white rounded-xl shadow-xs">
              <Hand className="w-4 h-4 -rotate-12" />
            </span>
            <span className="tracking-tight">
              good <span className="text-[#2F6F44]">vibe</span>
              <span className="hidden sm:inline text-[#546657] text-xs font-bold ml-1.5">AI 커리어 코치</span>
            </span>
          </Link>

          {/* 상단 탭 메뉴 */}
          <nav className="flex items-center gap-1 bg-[#E2EBE3] p-1 rounded-xl overflow-x-auto max-w-full">
            {menus.map((m) => {
              const Icon = m.icon;
              const active = location.pathname.startsWith(m.path);
              return (
                <Link
                  key={m.path}
                  to={m.path}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-[#FBFDFB] text-[#2F6F44] shadow-2xs'
                      : 'text-[#546657] hover:text-[#162419]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 md:px-6 py-8 print:p-0">{children}</main>

      {/* 우측 하단 토스트 알림 */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 bg-[#162419] text-white px-5 py-3.5 rounded-2xl shadow-xl border border-[#2F6F44] text-xs font-bold animate-bounce print:hidden">
          <CheckCircle2 className="w-4 h-4 text-[#86C297] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [toast, setToast] = useState('');
  const [sharedData, setSharedData] = useState({
    candidateName: '김민수',
    targetPosition: 'AI 서비스 백엔드 개발자',
    targetCompany: '(주)테크비전',
    projectDesc: 'FastAPI 비동기 REST API 서버 구축 및 OpenAI API 연동. 문서 청크 최적화를 통해 평균 검색 응답 속도를 42% 단축함.',
  });

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  return (
    <CareerContext.Provider value={{ sharedData, setSharedData, showToast }}>
      <BrowserRouter>
        <NavLayout toast={toast}>
          <Routes>
            <Route path="/" element={<Navigate to="/analyze/new" replace />} />
            <Route path="/resume-builder" element={<ResumeBuilderPage />} />
            <Route path="/cover-letter" element={<CoverLetterPage />} />
            <Route path="/analyze/new" element={<AnalyzePage />} />
            <Route path="/report/:id" element={<ReportPage />} />
            <Route path="/interview" element={<InterviewPage />} />
          </Routes>
        </NavLayout>
      </BrowserRouter>
    </CareerContext.Provider>
  );
}
