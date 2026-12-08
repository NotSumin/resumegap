import { createContext, useContext, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import { FileText, PenTool, MessageSquareHeart, Hand, CheckCircle2 } from 'lucide-react';
import './App.css';
import AuthPage from './AuthPage.jsx';
import MyPage from './MyPage.jsx';
import { apiRequest, clearSession, getAccessToken, saveSession } from './api.js';
import ResumeBuilderPage from './pages/ResumeBuilderPage';
import CoverLetterPage from './pages/CoverLetterPage';
import InterviewPage from './pages/InterviewPage';

const CareerContext = createContext();
export const useCareer = () => useContext(CareerContext);

function NavLayout({ children, toast, user, onLogout }) {
  const location = useLocation();
  // 채용공고 메뉴 제거 및 3단계 핵심 메뉴로 구성
  const menus = [
    { path: '/resume-builder', label: '1. 한글 이력서 작성', icon: FileText },
    { path: '/cover-letter', label: '2. 자소서 · 맞춤법 코칭', icon: PenTool },
    { path: '/interview', label: '3. AI 실전 모의면접', icon: MessageSquareHeart },
  ];

  return (
    <div className="min-h-screen bg-[#EEF2EE] text-[#162419] relative">
      <header className="sticky top-0 z-40 bg-[#FBFDFB]/95 backdrop-blur-md border-b border-[#D7E2D8] print:hidden">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex justify-between items-center gap-4">
          <Link to="/resume-builder" className="flex items-center gap-2.5 font-extrabold text-xl text-[#162419] shrink-0">
            <span className="p-2 bg-[#2F6F44] text-white rounded-xl shadow-xs">
              <Hand className="w-4 h-4 -rotate-12" />
            </span>
            <span className="tracking-tight">
              good <span className="text-[#2F6F44]">vibe</span>
              <span className="hidden sm:inline text-[#546657] text-xs font-bold ml-1.5">AI 커리어 코치</span>
            </span>
          </Link>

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
            <span className="mx-1 h-6 w-px shrink-0 bg-[#C7D6C9]" />
            {user ? (
              <>
                <Link to="/mypage" className="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold text-[#2F6F44] hover:bg-[#FBFDFB]">{user.name} · 마이페이지</Link>
                <button type="button" onClick={onLogout} className="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold text-[#546657] hover:bg-[#FBFDFB]">로그아웃</button>
              </>
            ) : (
              <>
                <Link to="/login" className="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold text-[#546657] hover:bg-[#FBFDFB]">로그인</Link>
                <Link to="/signup" className="whitespace-nowrap rounded-lg bg-[#2F6F44] px-3 py-2 text-xs font-bold text-white hover:bg-[#245735]">회원가입</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 md:px-6 py-8 print:p-0">{children}</main>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 bg-[#162419] text-white px-5 py-3.5 rounded-2xl shadow-xl border border-[#2F6F44] text-xs font-bold animate-bounce print:hidden">
          <CheckCircle2 className="w-4 h-4 text-[#86C297] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

function CareerApp() {
  const navigate = useNavigate();
  const [toast, setToast] = useState('');
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(() => Boolean(getAccessToken()));
  const [authIssue, setAuthIssue] = useState('');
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

  useEffect(() => {
    let active = true;
    if (!getAccessToken()) return () => { active = false; };
    apiRequest('/auth/me')
      .then((profile) => { if (active) setUser(profile); })
      .catch((error) => {
        if (!active) return;
        clearSession();
        setAuthIssue(error.message || '로그인 정보를 확인하지 못했습니다.');
      })
      .finally(() => { if (active) setAuthLoading(false); });
    return () => { active = false; };
  }, []);

  const handleAuthenticated = (session, remember = false) => {
    saveSession(session, remember);
    setAuthIssue('');
    setUser(session.user);
    navigate('/mypage');
  };

  const handleLogout = async () => {
    try { await apiRequest('/auth/logout', { method: 'POST' }); } catch { /* Clear local state when the API is unavailable. */ }
    clearSession();
    setUser(null);
    setAuthIssue('');
    navigate('/login');
  };

  const handleReauth = () => {
    clearSession();
    setUser(null);
    setAuthIssue('로그인 정보가 만료되었습니다. 다시 로그인해 주세요.');
    navigate('/login');
  };

  const authPage = (mode) => <AuthPage mode={mode} onNavigate={navigate} onAuthenticated={handleAuthenticated} initialMessage={authIssue} />;

  return (
    <CareerContext.Provider value={{ sharedData, setSharedData, showToast }}>
        <NavLayout toast={toast} user={user} onLogout={handleLogout}>
          <Routes>
            {/* 기본 접속 시 바로 이력서 직접 입력 화면으로 이동 */}
            <Route path="/" element={<Navigate to="/resume-builder" replace />} />
            <Route path="/signup" element={user ? <Navigate to="/mypage" replace /> : authPage('signup')} />
            <Route path="/login" element={user ? <Navigate to="/mypage" replace /> : authPage('login')} />
            <Route path="/mypage" element={authLoading ? <div className="account-loading">계정 정보를 확인하고 있어요…</div> : user ? <MyPage user={user} onUserUpdate={setUser} onLogout={handleLogout} onReauth={handleReauth} /> : authPage('login')} />
            <Route path="/resume-builder" element={<ResumeBuilderPage />} />
            <Route path="/cover-letter" element={<CoverLetterPage />} />
            <Route path="/interview" element={<InterviewPage />} />
          </Routes>
        </NavLayout>
    </CareerContext.Provider>
  );
}

export default function App() {
  return <BrowserRouter><CareerApp /></BrowserRouter>;
}
