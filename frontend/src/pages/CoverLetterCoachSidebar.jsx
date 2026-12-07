import { Sparkles, PenTool, CheckCircle2, Wand2, SpellCheck, Link2, Globe, Compass, Check } from 'lucide-react';

export default function CoverLetterCoachSidebar({
  activeItem,
  jobUrl,
  setJobUrl,
  isCoaching,
  coachResult,
  onRunCoaching,
  onApplySingleEdit,
  onApplyAllEdits,
}) {
  return (
    <aside className="lg:col-span-4 space-y-4 sticky top-24 print:hidden">
      {/* 상단 분석 실행 카드 */}
      <div className="bg-[#fbfdfb] p-5 rounded-2xl border border-[#b5d9be] shadow-xs space-y-3.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-extrabold text-[#162419] flex items-center gap-1.5">
            <SpellCheck className="w-4 h-4 text-[#2f6f44]" /> AI 직무 맞춤 · 부분 교정 코치
          </span>
          <span className="text-[11px] font-bold text-[#2f6f44] bg-[#e3f0e5] px-2.5 py-0.5 rounded-full">
            {jobUrl.trim() ? '공고 맞춤 모드' : '일반 코칭 모드'}
          </span>
        </div>

        <div className="text-xs">
          <label className="block font-bold text-[#3d4f40] mb-1">
            채용공고 URL <span className="font-normal text-[#546657]">(선택 · 입력 시 직무 역량 연결)</span>
          </label>
          <div className="relative">
            <Link2 className="w-3.5 h-3.5 text-[#2f6f44] absolute left-3 top-3" />
            <input
              type="url"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              placeholder="https://saramin.co.kr... (미입력 시 일반 코칭)"
              className="w-full pl-8 pr-3 py-2.5"
            />
          </div>
        </div>

        <div className="p-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8] text-xs space-y-1">
          <span className="text-[11px] font-bold text-[#546657] block">선택된 분석 문항</span>
          <p className="font-extrabold text-[#162419] truncate">{activeItem?.question}</p>
        </div>

        <button
          type="button"
          onClick={onRunCoaching}
          disabled={isCoaching || !activeItem?.content.trim()}
          className="w-full py-2.5 bg-[#2f6f44] hover:bg-[#245735] disabled:bg-stone-300 text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isCoaching ? '문장별 교정 포인트 분석 중...' : '직무 연결 · 부분 교정 분석 실행'}</span>
        </button>
      </div>

      {/* 코칭 결과 영역 */}
      {!coachResult ? (
        <div className="bg-[#fbfdfb] p-6 rounded-2xl border border-dashed border-[#b5d9be] text-center space-y-2">
          <div className="w-10 h-10 bg-[#e3f0e5] text-[#2f6f44] rounded-full flex items-center justify-center mx-auto">
            <PenTool className="w-5 h-5" />
          </div>
          <h3 className="text-xs font-extrabold text-[#162419]">문항을 선택하고 분석을 실행하세요</h3>
          <p className="text-[11px] text-[#546657] leading-relaxed">
            맞춤법, 직무 키워드, 결론 문장 등 고칠 부분을 항목별로 나누어<br />
            <strong>원하는 항목만 골라서</strong> 본문에 반영할 수 있습니다.
          </p>
        </div>
      ) : (
        <div className="bg-[#fbfdfb] p-5 rounded-2xl border border-[#d7e2d8] space-y-4">
          {coachResult.platform && (
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#2f6f44] bg-[#e3f0e5] px-3 py-1.5 rounded-xl">
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>{coachResult.platform} 요구 역량 연결 완료</span>
            </div>
          )}

          {/* 공고 요구 역량 & 강조할 항목 추천 */}
          <div className="space-y-1.5">
            <span className="text-xs font-extrabold text-[#162419] flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[#2f6f44]" /> 공고 역량 연결 · 강조 추천 항목
            </span>
            <div className="p-3 bg-[#f2f8f3] rounded-xl border border-[#b5d9be] space-y-1 text-[11px]">
              <p className="font-extrabold text-[#2f6f44]">{coachResult.recommendedFocus.badge}</p>
              <p className="text-[#162419] leading-relaxed">{coachResult.recommendedFocus.reason}</p>
            </div>
          </div>

          {/* 항목별 선택 교정 리스트 (원하는 것만 골라서 반영) */}
          <div className="space-y-2.5 pt-2 border-t border-[#e3f0e5]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#162419] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2f6f44]" /> 선택 교정 목록 ({coachResult.edits.length}건)
              </span>
              <span className="text-[10px] text-[#546657]">원하는 항목만 클릭해 반영</span>
            </div>

            <div className="space-y-2.5">
              {coachResult.edits.map((edit) => (
                <div
                  key={edit.id}
                  className={`p-3 rounded-xl border space-y-2 text-[11px] transition ${
                    edit.applied
                      ? 'bg-[#f2f8f3] border-[#2f6f44]'
                      : 'bg-white border-[#d7e2d8] hover:border-[#86c297]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#2f6f44]">{edit.category}</span>
                    <button
                      type="button"
                      disabled={edit.applied}
                      onClick={() => onApplySingleEdit(coachResult.targetId, edit)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${
                        edit.applied
                          ? 'bg-[#2f6f44] text-white cursor-default'
                          : 'bg-[#e3f0e5] hover:bg-[#2f6f44] text-[#2f6f44] hover:text-white'
                      }`}
                    >
                      {edit.applied ? <Check className="w-3 h-3" /> : <Wand2 className="w-3 h-3" />}
                      <span>{edit.applied ? '적용 완료' : '이 부분만 적용'}</span>
                    </button>
                  </div>

                  {/* 원본 vs 수정본 구간 비교 */}
                  <div className="space-y-1 bg-[#f8faf8] p-2.5 rounded-lg border border-[#e3f0e5]">
                    {edit.before && (
                      <p className="text-rose-600 line-through leading-relaxed">{edit.before}</p>
                    )}
                    <p className="text-[#162419] font-bold leading-relaxed">→ {edit.after}</p>
                  </div>

                  {/* AI가 고친 이유 설명 */}
                  <p className="text-[#546657] leading-relaxed">
                    <strong className="text-[#3d4f40]">수정 이유:</strong> {edit.reason}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onApplyAllEdits(coachResult.targetId)}
            className="w-full py-2.5 bg-[#162419] hover:bg-black text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>남은 제안 모두 한 번에 적용하기</span>
          </button>
        </div>
      )}
    </aside>
  );
}
