import { useState } from 'react';
import { mockReportData } from '../mocks/mockReportData';

export default function CoachingPage() {
  const { coaching } = mockReportData;
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(coaching.after);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">AI 맞춤형 보완 코칭 & 면접 대비</h1>

      {/* 이력서 리라이팅 Before & After */}
      <section className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-semibold">1. 이력서 핵심 문장 리라이팅 추천</h2>
          <button
            onClick={handleCopy}
            className="text-xs bg-slate-800 text-white px-3 py-1.5 rounded-lg"
          >
            {copied ? "복사 완료!" : "추천 문장 복사"}
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
            <span className="text-xs font-bold text-slate-500">BEFORE (기존 문장)</span>
            <p className="text-sm text-slate-700 mt-2">{coaching.before}</p>
          </div>
          <div className="p-4 bg-indigo-50 rounded-lg border border-indigo-200">
            <span className="text-xs font-bold text-indigo-600">AFTER (AI 추천 개선 문장)</span>
            <p className="text-sm text-slate-900 font-medium mt-2">{coaching.after}</p>
          </div>
        </div>
      </section>

      {/* 역량 갭 기반 예상 면접 질문 */}
      <section className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
        <h2 className="text-lg font-semibold">2. 역량 갭 기반 예상 압박 면접 질문</h2>
        {coaching.questions.map((item, idx) => (
          <details key={idx} className="p-4 border border-slate-200 rounded-lg group">
            <summary className="font-semibold text-sm cursor-pointer list-none flex justify-between">
              <span>Q. {item.q}</span>
              <span className="text-indigo-600 text-xs">답변 가이드 보기 ▼</span>
            </summary>
            <p className="mt-3 pt-3 border-t border-slate-100 text-sm text-slate-600">
              💡 <strong>코칭 팁:</strong> {item.tip}
            </p>
          </details>
        ))}
      </section>
    </div>
  );
}
