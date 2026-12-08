import { lazy, Suspense, createContext, useContext, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import { FileText, PenTool, MessageSquareHeart, Hand, CheckCircle2, Compass, LogIn, UserCheck } from 'lucide-react';
import './App.css';
import { CareerContext } from './CareerContext.js';
import { apiRequest, clearSession, getAccessToken, saveSession } from './api.js';
const AuthPage = lazy(() => import('./AuthPage.jsx'));
const AccountRecoveryPage = lazy(() => import('./AccountRecoveryPage.jsx'));
const MyPage = lazy(() => import('./MyPage.jsx'));
import HomePage from './pages/HomePage';
import ResumeBuilderPage from './pages/ResumeBuilderPage';
import CoverLetterPage from './pages/CoverLetterPage';
import AnalyzePage from './pages/AnalyzePage';
import ReportPage from './pages/ReportPage';
import InterviewPage from './pages/InterviewPage';
import LoginModal from './components/LoginModal';

const CareerContext = createContext();
export const useCareer = () => useContext(CareerContext);

function NavLayout({ children, toast, user, onOpenLogin, onLogout }) {
  const location = useLocation();
  const isAuthRoute = ['/login', '/signup', '/recover-account', '/reset-password'].includes(location.pathname);
  // 채용공고 메뉴 제거 및 3단계 핵심 메뉴로 구성
  const isHome = location.pathname === '/';
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 60);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  const showHeader = !isHome || scrolled;

  const menus = [
    { path: '/resume-builder', label: '1. 한글 이력서 작성', icon: FileText },
    { path: '/cover-letter', label: '2. 자소서 · 맞춤법 코칭', icon: PenTool },
    { path: '/analyze', label: '3. 공고 매칭 · 갭 진단', icon: Compass },
    { path: '/interview', label: '4. AI 실전 모의면접', icon: MessageSquareHeart },
  ];

  return (
    <div className="min-h-screen bg-[#EEF2EE] text-[#162419] relative">
      {/* 스크롤 감지 상단 네비게이션 */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 bg-[#FBFDFB]/95 backdrop-blur-md border-b border-[#D7E2D8] transition-all duration-300 print:hidden ${
          showHeader ? 'translate-y-0 opacity-100 shadow-xs' : '-translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex justify-between items-center gap-4">
          <Link to="/" className="flex items-center shrink-0" aria-label="goodvibe 이력서 작성">
            <img className="header-brand-logo" src="/goodvibe-logo.png" alt="goodvibe" />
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
            {user ? (
              <>
                <span className="mx-1 h-6 w-px shrink-0 bg-[#C7D6C9]" />
                <Link to="/mypage" className="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold text-[#2F6F44] hover:bg-[#FBFDFB]">{user.name} · 마이페이지</Link>
                <button type="button" onClick={onLogout} className="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold text-[#546657] hover:bg-[#FBFDFB]">로그아웃</button>
              </>
            ) : null}
          </nav>
            {user ? (
              <button
                type="button"
                onClick={onLogout}
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#e3f0e5] text-[#2f6f44] rounded-xl text-xs font-extrabold cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>{user.name}님</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 bg-[#162419] hover:bg-[#2f6f44] text-white rounded-xl text-xs font-extrabold transition cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>로그인</span>
              </button>
            )}
        </div>
      </header>

          {/*<div className={isAuthRoute ? 'w-full' : 'max-w-7xl mx-auto px-4 md:px-6 py-8 print:p-0'}>{children}</div>*/}
      {/* 메인 영역 (홈 화면에서는 상단 여백 없이 풀스크린 영상 꽉 채움) */}
      <main className={`${isHome ? 'w-full' : 'max-w-7xl mx-auto px-4 md:px-6 pt-24 pb-8'} print:p-0`}>
        {children}
      </main>

      {/* 우측 하단 플로팅 로그인 버튼 (스크롤 시 등장) */}
      <div
        className={`fixed bottom-6 right-6 z-40 transition-all duration-300 print:hidden ${
          showHeader ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0 pointer-events-none'
        }`}
      >
        {user ? (
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-2.5 bg-[#162419] text-white px-5 py-3.5 rounded-full shadow-xl border border-[#2f6f44] text-xs font-extrabold hover:bg-[#2f6f44] transition cursor-pointer"
          >
            <UserCheck className="w-4 h-4 text-[#86c297]" />
            <span>{user.name}님 (로그아웃)</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenLogin}
            className="flex items-center gap-2.5 bg-[#2f6f44] hover:bg-[#162419] text-white px-6 py-4 rounded-full shadow-xl text-xs font-extrabold transition cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>로그인 / 내 서류 연동</span>
          </button>
        )}
      </div>

      {toast && (
        <div className="fixed bottom-20 right-6 z-50 flex items-center gap-2.5 bg-[#162419] text-white px-5 py-3.5 rounded-2xl shadow-xl border border-[#2F6F44] text-xs font-bold print:hidden">
          <CheckCircle2 className="w-4 h-4 text-[#86C297] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const navigate = useNavigate();
  const [toast, setToast] = useState('');
  const [user, setUser] = useState(null);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(() => Boolean(getAccessToken()));
  const [authIssue, setAuthIssue] = useState('');
  const [sharedData, setSharedData] = useState({
    candidateName: '',
    targetPosition: '',
    targetCompany: '',
    projectDesc: '',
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
    <CareerContext.Provider value={{ sharedData, setSharedData, showToast, user }}>
      <BrowserRouter>
        <NavLayout
          toast={toast}
          user={user}
          onOpenLogin={() => setIsLoginOpen(true)}
          onLogout={handleLogout}
        >
          <Suspense fallback={<div className="account-loading">화면을 불러오는 중…</div>}>
          <Routes>
            <Route path="/" element={<HomePage onOpenLogin={() => setIsLoginOpen(true)} user={user} />} />
            <Route path="/signup" element={user ? <Navigate to="/mypage" replace /> : authPage('signup')} />
            <Route path="/login" element={user ? <Navigate to="/mypage" replace /> : authPage('login')} />
            <Route path="/recover-account" element={<AccountRecoveryPage onNavigate={navigate} />} />
            <Route path="/reset-password" element={<AccountRecoveryPage onNavigate={navigate} resetMode />} />
            <Route path="/mypage" element={authLoading ? <div className="account-loading">계정 정보를 확인하고 있어요…</div> : user ? <MyPage user={user} onUserUpdate={setUser} onLogout={handleLogout} onReauth={handleReauth} /> : authPage('login')} />
            <Route path="/resume-builder" element={<ResumeBuilderPage />} />
            <Route path="/cover-letter" element={<CoverLetterPage />} />
            <Route path="/analyze" element={<AnalyzePage />} />
            <Route path="/report/:id" element={<ReportPage />} />
            <Route path="/interview" element={<InterviewPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </NavLayout>

        <LoginModal
          isOpen={isLoginOpen}
          onClose={() => setIsLoginOpen(false)}
          onLoginSuccess={(userData) => {
            setUser(userData);
            setSharedData((prev) => ({ ...prev, candidateName: userData.name }));
            showToast(`${userData.name}님 환영합니다!`);
          }}
        />
      </BrowserRouter>
    </CareerContext.Provider>
  );
}
