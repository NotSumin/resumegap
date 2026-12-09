import { lazy, Suspense, createContext, useContext, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  FileText, PenTool, Target, MessageSquareHeart, Hand,
  CheckCircle2, Compass, LogIn, LogOut, User
} from 'lucide-react';
import './App.css';
import { CareerContext, useCareer } from './CareerContext.js';
export { useCareer };
import { apiRequest, clearSession, getAccessToken, saveSession } from './api.js';
const MyPage = lazy(() => import('./MyPage.jsx'));
import LoginModal from './components/LoginModal.jsx';
import HomePage from './pages/HomePage';
import ResumeBuilderPage from './pages/ResumeBuilderPage';
import CoverLetterPage from './pages/CoverLetterPage';
import AnalyzePage from './pages/AnalyzePage';
import ReportPage from './pages/ReportPage';
import InterviewPage from './pages/InterviewPage';
import InterviewQuestionsPage from './pages/InterviewQuestionsPage';


function NavLayout({ children, toast, user, onOpenLogin, onLogout }) {
  const location = useLocation();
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

  const handleConfirmLogout = () => {
    if (window.confirm('로그아웃 하시겠습니까?')) {
      onLogout();
    }
  };

  return (
    <div className="min-h-screen bg-[#EEF2EE] text-[#162419] relative">
      {/* 메인 페이지 최상단에서는 우측 하단 챗봇 위젯을 숨기고, 스크롤 시 등장시킴 */}
      {!showHeader && (
        <style>{`
          button.fixed.bottom-6.right-6,
          div.fixed.bottom-6.right-6,
          a.fixed.bottom-6.right-6,
          button.fixed.bottom-5.right-5,
          div.fixed.bottom-5.right-5,
          [class*="chat" i][class*="fixed" i],
          [id*="chat" i] {
            opacity: 0 !important;
            pointer-events: none !important;
            transform: translateY(20px) scale(0.8) !important;
            transition: all 0.3s ease !important;
          }
        `}</style>
      )}

      {/* 상단 고정 헤더 */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 bg-[#FBFDFB]/95 backdrop-blur-md border-b border-[#D7E2D8] transition-all duration-300 print:hidden ${
          showHeader ? 'translate-y-0 opacity-100 shadow-xs' : '-translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className={`max-w-7xl mx-auto px-4 md:px-6 ${user ? 'pt-2.5 pb-3.5' : 'py-4'}`}>
          {/* 로그인 상태일 때만 우측 상단에 회원 이름 표시 */}
          {user && (
            <div className="flex justify-end items-center h-5 mb-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#162419] select-none">
                <User className="w-3.5 h-3.5 text-[#2F6F44]" />
                <span>{user.name}님</span>
              </span>
            </div>
          )}

          {/* 메인 줄: 좌측 로고 + 중앙 4대 네비게이션 + 우측(비로그인: 로그인 버튼 / 로그인: 마이페이지|로그아웃) */}
          <div className="flex justify-between items-center gap-4">
            <Link to="/" className="flex items-center gap-2.5 font-extrabold text-2xl text-[#162419] shrink-0">
              <span className="p-2 bg-[#2F6F44] text-white rounded-xl shadow-xs">
                <Hand className="w-5 h-5 -rotate-12" />
              </span>
              <span className="tracking-tight">
                good <span className="text-[#2F6F44]">vibe</span>
              </span>
            </Link>

            <nav className="flex items-center gap-5 xl:gap-8">
              {menus.map((m) => {
                const Icon = m.icon;
                const active = location.pathname.startsWith(m.path);
                return (
                  <Link
                    key={m.path}
                    to={m.path}
                    className={`flex items-center gap-1.5 text-[15px] whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 ${
                      active
                        ? 'text-[#2F6F44] font-black'
                        : 'text-[#546657] font-bold hover:text-[#162419] hover:font-extrabold'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{m.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="shrink-0 flex justify-end">
              {user ? (
                <div className="flex items-center gap-2.5 text-xs font-bold text-[#546657]">
                  <Link
                    to="/mypage"
                    className="hover:text-[#2F6F44] hover:font-extrabold transition"
                  >
                    마이페이지
                  </Link>
                  <span className="text-[#d7e2d8]">|</span>
                  <button
                    type="button"
                    onClick={handleConfirmLogout}
                    className="hover:text-rose-600 hover:font-extrabold transition cursor-pointer"
                  >
                    로그아웃
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#2F6F44] hover:bg-[#162419] text-white rounded-xl text-xs font-extrabold shadow-xs transition cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>로그인</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className={`${isHome ? 'w-full' : 'max-w-7xl mx-auto px-4 md:px-6 pt-28 pb-8'} print:p-0`}>
        {children}
      </main>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 bg-[#162419] text-white px-5 py-3.5 rounded-2xl shadow-xl border border-[#2F6F44] text-xs font-bold print:hidden">
          <CheckCircle2 className="w-4 h-4 text-[#86C297] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [toast, setToast] = useState('');
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);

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
      .then((profile) => {
        if (!active) return;
        setUser(profile);
        setSharedData((prev) => ({ ...prev, candidateName: profile.name }));
      })
      .catch((error) => {
        if (!active) return;
        clearSession();
        showToast(error.message || '로그인 정보를 확인하지 못했습니다.');
      })
      .finally(() => { if (active) setAuthLoading(false); });
    return () => { active = false; };
  }, []);

  const handleAuthenticated = (session, remember = false) => {
    saveSession(session, remember);
    setUser(session.user);
    setSharedData((prev) => ({ ...prev, candidateName: session.user.name }));
    navigate('/mypage');
  };

  const handleLogout = async () => {
    try { await apiRequest('/auth/logout', { method: 'POST' }); } catch { /* Clear local state when the API is unavailable. */ }
    clearSession();
    setUser(null);
    navigate('/', { replace: true });
  };

  const handleReauth = () => {
    clearSession();
    setUser(null);
    setIsLoginOpen(true);
    navigate('/', { replace: true });
  };

  return (
    <CareerContext.Provider value={{ sharedData, setSharedData, showToast, user }}>
      <BrowserRouter>
        <NavLayout
          toast={toast}
          user={user}
          onOpenLogin={() => setIsLoginOpen(true)}
          onLogout={() => {
            setUser(null);
            showToast('로그아웃 되었습니다.');
          }}
        >
          <Suspense fallback={<div className="account-loading">화면을 불러오는 중…</div>}>
          <Routes>
            <Route path="/" element={<HomePage onOpenLogin={() => setIsLoginOpen(true)} />} />
            <Route path="/mypage" element={authLoading ? <div className="account-loading">계정 정보를 확인하고 있어요…</div> : user ? <MyPage user={user} onUserUpdate={setUser} onReauth={handleReauth} /> : <Navigate to="/" replace />} />
            <Route path="/resume-builder" element={<ResumeBuilderPage />} />
            <Route path="/cover-letter" element={<CoverLetterPage />} />
            <Route path="/analyze" element={<AnalyzePage />} />
            <Route path="/report/:id" element={<ReportPage />} />
            <Route path="/interview" element={<InterviewPage user={user} onLogin={() => setIsLoginOpen(true)} />} />
            <Route path="/interview/questions" element={<InterviewQuestionsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </NavLayout>

        <LoginModal
          isOpen={isLoginOpen}
          onClose={() => setIsLoginOpen(false)}
          onAuthenticated={(userData) => {
            const rawName =
              typeof userData === 'string'
                ? userData
                : userData?.name || userData?.username || userData?.userId || userData?.id || userData?.email?.split('@')[0] || '회원';
            setUser({ ...(typeof userData === 'object' ? userData : {}), name: rawName });
            setSharedData((prev) => ({ ...prev, candidateName: rawName }));
            showToast(`${rawName}님 환영합니다!`);
          }}
        />
      </BrowserRouter>
    </CareerContext.Provider>
  );
}
