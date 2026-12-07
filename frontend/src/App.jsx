import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import AnalyzePage from './pages/AnalyzePage';
import ReportPage from './pages/ReportPage';
import CoachingPage from './pages/CoachingPage';

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        {/* 상단 내비게이션 */}
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center">
          <Link to="/analyze/new" className="text-xl font-bold text-indigo-600">
            AI Career Gap Coach
          </Link>
          <nav className="flex gap-6 text-sm font-medium text-slate-600">
            <Link to="/analyze/new" className="hover:text-indigo-600">새 매칭 분석</Link>
            <Link to="/report/1" className="hover:text-indigo-600">분석 리포트</Link>
            <Link to="/report/1/coaching" className="hover:text-indigo-600">AI 코칭</Link>
          </nav>
        </header>

        {/* 메인 컨텐츠 영역 */}
        <main className="max-w-6xl mx-auto p-6">
          <Routes>
            <Route path="/" element={<Navigate to="/analyze/new" replace />} />
            <Route path="/analyze/new" element={<AnalyzePage />} />
            <Route path="/report/:id" element={<ReportPage />} />
            <Route path="/report/:id/coaching" element={<CoachingPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
