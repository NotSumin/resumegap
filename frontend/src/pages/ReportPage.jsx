import { Link, useParams } from 'react-router-dom';
import { mockReportData } from '../mocks/mockReportData';

export default function ReportPage() {
  const { id } = useParams();
  const data = mockReportData;

  return (
    <div className="space-y-6">
      {/* 상단 헤더 */}
      <div className="flex flex-wrap justify-between items-center gap-4 bg-white p-6 rounded-xl border border-slate-200">
        <div>
          <span className="text-sm text-indigo-600 font-semibold">{data.companyName}</span>
          <h1 className="text-2xl font-bold">{data.position}</h1>
        </div>
        <div className="flex gap-3">
          <button onClick={() => window.print()} className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium hover:bg-slate-50">
            PDF 저장
          </button>
          <Link to={`/report/${id}/coaching`} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700">
            AI 보완 코칭 받기 →
          </Link>
        </div>
      </div>

      {/* 영역 A: 종합 점수 & 세부 항목 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 flex flex-col items-center justify-center">
          <span className="text-sm text-slate-500 mb-2">전체 직무 적합도</span>
          <div className="text-5xl font-extrabold text-indigo-600">{data.totalScore}점</div>
        </div>

        <div className="md:col-span-2 bg-white p-6 rounded-xl border border-slate-200 space-y-4">
          <h2 className="font-semibold text-lg">영역별 매칭 점수</h2>
          {data.categoryScores.map((item, idx) => (
            <div key={idx} className="space-y-1">
              <div className="flex justify-between text-sm font-medium">
                <span>{item.label}</span>
                <span>{item.score}점</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div className="bg-indigo-600 h-full rounded-full" style={{ width: `${item.score}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 영역 B: 역량 갭(Gap) 분석 리스트 */}
      <section className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
        <h2 className="font-semibold text-lg">도출된 역량 갭(Gap) 분석</h2>
        <div className="space-y-3">
          {data.gaps.map((gap, idx) => (
            <div key={idx} className="p-4 border border-slate-200 rounded-lg flex items-start gap-3">
              <span className={`px-2.5 py-0.5 rounded text-xs font-bold ${gap.type === '필수' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                {gap.type} · 중요도 {gap.priority}
              </span>
              <div>
                <h3 className="font-semibold text-sm">{gap.title}</h3>
                <p className="text-sm text-slate-600 mt-1">{gap.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
