import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function AnalyzePage() {
  const navigate = useNavigate();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [resumeText, setResumeText] = useState("FastAPI로 REST API 서버를 구축하고 OpenAI API를 연동해 챗봇을 개발함.");
  const [jobText, setJobText] = useState("[필수] Python/FastAPI 경험, LLM API 활용 경험 [우대] AWS 배포 경험");

  const handleAnalyze = () => {
    setIsAnalyzing(true);
    // 실제 연동 시 FastAPI POST 요청 위치
    setTimeout(() => {
      setIsAnalyzing(false);
      navigate('/report/1');
    }, 1500);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">새 채용 공고 · 이력서 매칭 분석</h1>

      {/* 2단 분할 입력 영역 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 좌측: 이력서 입력 및 파싱 수정 */}
        <section className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">1. 내 이력서 등록</h2>
            <label className="text-xs bg-indigo-50 text-indigo-600 px-3 py-1.5 rounded-lg cursor-pointer font-medium">
              PDF 업로드
              <input type="file" accept=".pdf" className="hidden" />
            </label>
          </div>
          <textarea
            rows={10}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            className="w-full p-3 border border-slate-300 rounded-lg text-sm focus:outline-indigo-500"
            placeholder="이력서 내용을 입력하거나 PDF를 업로드하면 추출된 텍스트가 표시됩니다."
          />
        </section>

        {/* 우측: 채용 공고 입력 */}
        <section className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold">2. 채용 공고(JD) 입력</h2>
          <input
            type="text"
            placeholder="채용 공고 URL 붙여넣기 (선택)"
            className="w-full p-2.5 border border-slate-300 rounded-lg text-sm"
          />
          <textarea
            rows={8}
            value={jobText}
            onChange={(e) => setJobText(e.target.value)}
            className="w-full p-3 border border-slate-300 rounded-lg text-sm focus:outline-indigo-500"
            placeholder="채용 공고의 담당 업무, 필수 요건, 우대 사항을 붙여넣어 주세요."
          />
        </section>
      </div>

      {/* 하단 실행 CTA 버튼 */}
      <div className="flex justify-end">
        <button
          onClick={handleAnalyze}
          disabled={isAnalyzing}
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-8 py-3 rounded-xl shadow transition disabled:bg-slate-400"
        >
          {isAnalyzing ? "AI 정밀 분석 진행 중..." : "AI 정밀 매칭 분석 시작하기 →"}
        </button>
      </div>
    </div>
  );
}
