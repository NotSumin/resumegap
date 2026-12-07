import { useState } from 'react';
import { Sparkles, Target, CheckCircle2, AlertTriangle, Wand2, Link2, FileSearch, Globe, FileCheck2 } from 'lucide-react';

export default function ResumeDiagnosticSidebar({ profile, careers, certificates, skills, onApplySuggestion }) {
  const [jobUrl, setJobUrl] = useState('');
  const [manualText, setManualText] = useState('');
  const [showManual, setShowManual] = useState(false);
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

  const detectPlatform = (url) => {
    if (url.includes('saramin.co.kr')) return '사람인(Saramin) 채용공고';
    if (url.includes('jobkorea.co.kr')) return '잡코리아(JobKorea) 채용공고';
    if (url.includes('wanted.co.kr')) return '원티드(Wanted) 채용공고';
    if (url.includes('incruit.com')) return '인크루트(Incruit) 채용공고';
    return '기업 공식 채용공고';
  };

  const handleRunDiagnosis = async () => {
    if (!hasResumeContent) {
      setErrorMsg('왼쪽에 이력서 내용을 작성하거나 기존 이력서 파일을 먼저 업로드해 주세요.');
      return;
    }

    setErrorMsg('');
    setIsAnalyzing(true);

    const hasJobTarget = Boolean(jobUrl.trim() || manualText.trim());

    setTimeout(() => {
      const hasMetrics = careers.some((c) => c.metric && c.metric.trim().length > 0);
      const certCount = certificates.filter((c) => c.name.trim()).length;
      const skillCount = skills.filter((s) => s.name.trim()).length;

      const calcScore = Math.min(
        98,
        68 +
          (profile.summary.trim() ? 8 : 0) +
          (careers.length > 0 ? 10 : 0) +
          (hasMetrics ? 5 : 0) +
          Math.min(certCount * 2, 4) +
          Math.min(skillCount * 2, 3)
      );

      if (hasJobTarget) {
        // 1. 채용공고 URL/텍스트가 있는 경우 -> 기업 공고 맞춤 진단
        const platformName = jobUrl.trim() ? detectPlatform(jobUrl.trim()) : '입력된 채용공고';
        setReport({
          mode: 'targeted',
          badge: platformName,
          title: '공고 매칭률 · 이력서 적합도',
          score: calcScore,
          strengths: [
            `${platformName}의 직무 요구사항과 지원자의 [${profile.position || '지원 직무'}] 경력 방향성이 부합함`,
            certCount > 0
              ? `보유 중인 ${certCount}개의 전문 자격증이 해당 공고의 우대 조건을 충족함`
              : '실무 중심의 경력 기술로 직무 이해도가 잘 드러남',
          ],
          improvements: [
            {
              title: '채용공고 핵심 직무 키워드 상단 강조',
              desc: '공고의 자격요건에 명시된 핵심 역량 키워드를 이력서 상단 [핵심 역량 요약] 첫 문장에 배치하면 서류 합격률이 높아집니다.',
              patchText: `[${profile.position || '지원 직무'}] 채용공고의 핵심 직무 역량과 검증된 실무 경험·자격을 바탕으로 입사 후 즉각적인 성과를 창출하겠습니다.`,
            },
          ],
        });
      } else {
        // 2. 채용공고 URL이 없는 경우 -> 일반적인 이력서 종합 진단
        setReport({
          mode: 'general',
          badge: '일반 이력서 종합 분석',
          title: '이력서 완성도 · 서류 경쟁력',
          score: calcScore,
          strengths: [
            `${profile.position || '지원 직무'} 분야와 연계된 학력 및 실무 경력이 일관성 있게 정리됨`,
            certCount > 0
              ? `총 ${certCount}건의 전문 자격증 보유로 직무 기초 역량이 객관적으로 검증됨`
              : '기본 인적사항 및 경력 기간이 표준 양식에 맞게 깔끔히 작성됨',
          ],
          improvements: [
            {
              title: '핵심 성과 수치화(KPI) 보강 권장',
              desc: '담당 업무 아래 [핵심 성과] 칸에 구체적인 개선율(%), 단축 시간, 프로젝트 규모 등 정량적 지표를 추가하면 서류 설득력이 크게 올라갑니다.',
              patchText: `[${profile.position || '지원 직무'}] 다년간의 현장 실무 경험과 검증된 전문 자격을 바탕으로 조직의 생산성 향상과 문제 해결을 이끄는 준비된 인재입니다.`,
            },
            {
              title: '지원 직무 중심의 두괄식 요약 정리',
              desc: '채용공고 URL을 추가로 입력하시면 특정 기업에 맞춘 키워드 정밀 진단도 받아보실 수 있습니다.',
              patchText: `실무 프로젝트 수행 및 프로세스 최적화를 통해 업무 효율을 극대화한 ${profile.position || '전문'} 인재입니다.`,
            },
          ],
        });
      }

      setIsAnalyzing(false);
    }, 500);
  };

  return (
    <aside className="space-y-4 sticky top-24 print:hidden">
      {/* 상단 AI 진단 실행 카드 */}
      <div className="bg-[#fbfdfb] p-5 rounded-2xl border border-[#b5d9be] shadow-xs space-y-3.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-extrabold text-[#162419] flex items-center gap-1.5">
            <Target className="w-4 h-4 text-[#2f6f44]" /> AI 이력서 진단 · 보완
          </span>
          <span className="text-[11px] font-bold text-[#2f6f44] bg-[#e3f0e5] px-2.5 py-0.5 rounded-full">
            {jobUrl.trim() || manualText.trim() ? '공고 맞춤 모드' : '일반 종합 모드'}
          </span>
        </div>

        <div className="space-y-2.5 text-xs">
          <div>
            <label className="block font-bold text-[#3d4f40] mb-1">
              채용공고 URL <span className="font-normal text-[#546657]">(선택 · 미입력 시 일반 분석)</span>
            </label>
            <div className="relative">
              <Link2 className="w-3.5 h-3.5 text-[#2f6f44] absolute left-3 top-3" />
              <input
                type="url"
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                placeholder="https://saramin.co.kr... (비워두면 일반 진단)"
                className="w-full pl-8 pr-3 py-2.5"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowManual(!showManual)}
              className="text-[11px] text-[#546657] hover:text-[#2f6f44] underline cursor-pointer"
            >
              {showManual ? '텍스트 직접 입력 닫기' : '비공개 공고 텍스트 직접 붙여넣기'}
            </button>
          </div>

          {showManual && (
            <textarea
              rows={3}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="URL 접근이 제한된 공고는 주요업무·자격요건을 여기에 붙여넣으세요."
              className="w-full p-2.5 leading-relaxed"
            />
          )}

          {errorMsg && (
            <p className="text-[11px] font-bold text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
              {errorMsg}
            </p>
          )}

          <button
            type="button"
            onClick={handleRunDiagnosis}
            disabled={isAnalyzing}
            className="w-full py-2.5 bg-[#2f6f44] hover:bg-[#245735] text-white rounded-xl font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {isAnalyzing
                ? '이력서 분석 중...'
                : jobUrl.trim() || manualText.trim()
                ? '공고 URL 기반 맞춤 진단 실행'
                : '작성된 이력서 일반 진단 실행'}
            </span>
          </button>
        </div>
      </div>

      {/* 진단 실행 전 안내 상태 vs 실행 후 결과 */}
      {!report ? (
        <div className="bg-[#fbfdfb] p-6 rounded-2xl border border-dashed border-[#b5d9be] text-center space-y-2">
          <div className="w-10 h-10 bg-[#e3f0e5] text-[#2f6f44] rounded-full flex items-center justify-center mx-auto">
            <FileSearch className="w-5 h-5" />
          </div>
          <h3 className="text-xs font-extrabold text-[#162419]">이력서 진단을 실행해 보세요</h3>
          <p className="text-[11px] text-[#546657] leading-relaxed">
            공고 URL 없이 누르면 <strong>일반 종합 진단</strong>이 진행되며,<br />
            공고 URL을 넣으면 <strong>기업 맞춤 진단</strong>으로 자동 전환됩니다.
          </p>
        </div>
      ) : (
        <div className="bg-[#fbfdfb] p-5 rounded-2xl border border-[#d7e2d8] space-y-4">
          <div className="flex items-center justify-between border-b border-[#e3f0e5] pb-3">
            <div className="min-w-0 pr-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#2f6f44] bg-[#e3f0e5] px-2 py-0.5 rounded mb-1">
                {report.mode === 'targeted' ? <Globe className="w-3 h-3" /> : <FileCheck2 className="w-3 h-3" />}
                {report.badge}
              </span>
              <h3 className="text-xs font-extrabold text-[#162419]">{report.title}</h3>
            </div>
            <div className="px-3.5 py-1.5 bg-[#e3f0e5] rounded-xl text-center shrink-0">
              <span className="text-lg font-black text-[#2f6f44]">{report.score}점</span>
            </div>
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
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> AI 보완 제안 (원클릭 반영)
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
