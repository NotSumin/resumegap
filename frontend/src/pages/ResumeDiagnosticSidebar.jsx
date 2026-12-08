import { useState } from 'react';
import { Sparkles, Target, CheckCircle2, AlertTriangle, Wand2, FileSearch, FileCheck2, RotateCcw } from 'lucide-react';
import { apiRequest } from '../api.js';

export default function ResumeDiagnosticSidebar({
  profile,
  educations,
  careers,
  certificates,
  skills,
  isFormal,
  onToggleFormalStyle,
  onApplySuggestion,
}) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [report, setReport] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const hasResumeContent = Boolean(
    profile.name.trim() ||
    profile.position.trim() ||
    profile.summary.trim() ||
    careers.length > 0 ||
    certificates.length > 0 ||
    skills.length > 0
  );

  const handleRunDiagnosis = async () => {
    if (!hasResumeContent) {
      setErrorMsg('왼쪽에 이력서 내용을 작성하거나 기존 이력서 파일을 먼저 업로드해 주세요.');
      return;
    }

    setErrorMsg('');
    setIsAnalyzing(true);
    try {
      const usableCareers = careers.filter((item) => item.company.trim() && item.role.trim());
      const usableEducation = educations.filter((item) => item.school.trim());
      const usableCertificates = certificates.filter((item) => item.name.trim());
      const result = await apiRequest('/resumes/diagnose', {
        method: 'POST',
        body: {
          name: profile.name.trim() || '지원자',
          headline: profile.position.trim() || profile.resumeTitle,
          summary: profile.summary,
          content: [...usableCareers.map((item) => `${item.company} ${item.role} ${item.task} ${item.metric}`), ...skills.map((item) => item.name)].join('\n'),
          skills: skills.map((item) => item.name).filter(Boolean),
          sections: {
            education: usableEducation.map((item) => ({ school: item.school })),
            experience: usableCareers.map((item) => ({ company: item.company })),
            projects: [],
            certifications: usableCertificates.map((item) => ({ name: item.name })),
          },
        },
      });
      setReport(result);
    } catch (error) {
      setErrorMsg(error.message || '이력서 진단에 실패했습니다.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <aside className="space-y-4 sticky top-24 print:hidden">
      <div className="bg-[#fbfdfb] p-5 rounded-2xl border border-[#b5d9be] shadow-xs space-y-3.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-extrabold text-[#162419] flex items-center gap-1.5">
            <Target className="w-4 h-4 text-[#2f6f44]" /> AI 이력서 일반 진단
          </span>
          <span className="text-[11px] font-bold text-[#2f6f44] bg-[#e3f0e5] px-2.5 py-0.5 rounded-full">
            일반 종합 모드
          </span>
        </div>

        <p className="text-[11px] text-[#546657] leading-relaxed">
          작성된 이력서의 구성 완성도, 직무 역량 표현, 문체를 점검하고 보완 제안을 제공합니다.
        </p>

        {errorMsg && (
          <p className="text-[11px] font-bold text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
            {errorMsg}
          </p>
        )}

        <button
          type="button"
          onClick={handleRunDiagnosis}
          disabled={isAnalyzing}
          className="w-full py-2.5 bg-[#2f6f44] hover:bg-[#245735] text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isAnalyzing ? '이력서 일반 진단 중...' : '작성된 이력서 일반 진단 실행'}</span>
        </button>
      </div>
      {!report ? (
        <div className="bg-[#fbfdfb] p-6 rounded-2xl border border-dashed border-[#b5d9be] text-center space-y-2">
          <div className="w-10 h-10 bg-[#e3f0e5] text-[#2f6f44] rounded-full flex items-center justify-center mx-auto">
            <FileSearch className="w-5 h-5" />
          </div>
          <h3 className="text-xs font-extrabold text-[#162419]">이력서 일반 진단을 실행해 보세요</h3>
          <p className="text-[11px] text-[#546657] leading-relaxed">
            왼쪽에서 이력서를 작성하거나 파일을 불러온 뒤<br />
            진단을 실행하면 보완 제안과 개조식 문체 변환을 이용할 수 있습니다.
          </p>
        </div>
      ) : (
        <div className="bg-[#fbfdfb] p-5 rounded-2xl border border-[#d7e2d8] space-y-4">
          <div className="flex items-center justify-between border-b border-[#e3f0e5] pb-3">
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#2f6f44] bg-[#e3f0e5] px-2 py-0.5 rounded mb-1">
                <FileCheck2 className="w-3 h-3" /> 일반 이력서 종합 분석
              </span>
              <h3 className="text-xs font-extrabold text-[#162419]">이력서 완성도 · 서류 경쟁력</h3>
            </div>
            <div className="px-3.5 py-1.5 bg-[#e3f0e5] rounded-xl text-center shrink-0">
              <span className="text-lg font-black text-[#2f6f44]">{report.score}점</span>
            </div>
          </div>

          <div className="p-3.5 bg-[#f2f8f3] rounded-xl border border-[#b5d9be] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#162419]">문체 스타일 선택</span>
              <span className="text-[10px] font-bold text-[#2f6f44]">
                {isFormal ? '개조식 적용 중' : '서술형 작성 중'}
              </span>
            </div>
            <p className="text-[11px] text-[#546657] leading-relaxed">
              핵심 역량 요약을 간결한 이력서 표준 개조식(~함/구축) 문체로 변환할 수 있습니다.
            </p>
            <button
              type="button"
              onClick={onToggleFormalStyle}
              className={`w-full py-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                isFormal
                  ? 'bg-[#2f6f44] text-white border-[#2f6f44]'
                  : 'bg-white hover:bg-[#e3f0e5] text-[#2f6f44] border-[#2f6f44]'
              }`}
            >
              {isFormal ? <RotateCcw className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{isFormal ? '원래 문체로 되돌리기' : '개조식(~함/구축) 문체 변환 적용'}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-extrabold text-[#2f6f44] flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> 강점 포인트
            </span>
            <ul className="space-y-1.5 text-[11px] text-[#162419] bg-[#f2f8f3] p-3 rounded-xl border border-[#d7e2d8] leading-relaxed">
              {report.strengths.map((s, i) => (
                <li key={i}>• {s}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-extrabold text-amber-800 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> AI 보완 제안 (클릭 시 즉시 반영)
            </span>
            <div className="space-y-2.5">
              {report.improvements.map((item, idx) => (
                <div key={idx} className="p-3 bg-amber-50/70 rounded-xl border border-amber-200 space-y-2 text-[11px]">
                  <p className="font-extrabold text-amber-950">{item.title}</p>
                  <p className="text-amber-900 leading-relaxed">{item.desc}</p>
                  <button
                    type="button"
                    onClick={() => onApplySuggestion(item.patchText)}
                    className="w-full py-2 bg-white hover:bg-[#e3f0e5] text-[#2f6f44] border border-[#b5d9be] rounded-lg font-extrabold flex items-center justify-center gap-1 transition cursor-pointer"
                  >
                    <Wand2 className="w-3 h-3" />
                    <span>핵심 역량 요약에 자동 반영하기</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
