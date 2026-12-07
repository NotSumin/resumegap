import { createContext, useContext, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { FileText, PenTool, Compass, MessageSquareHeart, Sparkles, CheckCircle2 } from 'lucide-react';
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
    <div className="min-h-screen bg-[#FAF8F5] text-stone-800 relative">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/80 print:hidden">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex justify-between items-center gap-4">
          <Link to="/analyze/new" className="flex items-center gap-2.5 font-extrabold text-lg text-stone-900 shrink-0">
            <span className="p-2 bg-amber-500 text-white rounded-xl shadow-xs">
              <Sparkles className="w-4 h-4" />
            </span>
            <span>
              BridgeFit <span className="hidden sm:inline text-amber-600 text-xs font-bold ml-1">AI 커리어 코치</span>
            </span>
          </Link>

          <nav className="flex items-center gap-1 bg-stone-100/90 p-1 rounded-xl overflow-x-auto max-w-full">
            {menus.map((m) => {
              const Icon = m.icon;
              const active = location.pathname.startsWith(m.path);
              return (
                <Link
                  key={m.path}
                  to={m.path}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-white text-amber-700 shadow-2xs'
                      : 'text-stone-500 hover:text-stone-800'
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
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 bg-stone-900 text-white px-5 py-3.5 rounded-2xl shadow-xl border border-stone-700 text-xs font-bold animate-bounce print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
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
