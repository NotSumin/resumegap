import { PenTool, CheckCircle2, Wand2, Check } from 'lucide-react';

export default function CoverLetterCoachSidebar({
  activeItem,
  coachResult,
  onLocateEdit,
  onApplySingleEdit,
  onApplyAllEdits,
}) {
  return (
    <aside className="lg:col-span-4 space-y-4 sticky top-24 print:hidden">
      {/* 코칭 결과 영역 */}
      {!coachResult ? (
        <div className="bg-[#fbfdfb] p-6 rounded-2xl border border-dashed border-[#b5d9be] text-center space-y-2.5">
          <div className="w-10 h-10 bg-[#e3f0e5] text-[#2f6f44] rounded-full flex items-center justify-center mx-auto">
            <PenTool className="w-5 h-5" />
          </div>
          <h3 className="text-xs font-extrabold text-[#162419]">문항을 선택하고 위 AI 코치를 실행하세요</h3>
          <p className="text-[11px] font-bold text-[#2f6f44] bg-[#f2f8f3] px-3 py-1 rounded-full inline-block max-w-full whitespace-normal break-words">
            선택된 문항: {activeItem?.question}
          </p>
          <p className="text-[11px] text-[#546657] leading-relaxed">
            맞춤법, 띄어쓰기, 문장 표현 등 고칠 부분을 항목별로 나누어<br />
            <strong>원하는 항목만 골라서</strong> 본문에 반영할 수 있습니다.
          </p>
        </div>
      ) : (
        <div className="bg-[#fbfdfb] p-5 rounded-2xl border border-[#d7e2d8] space-y-4">
          <div className="space-y-2.5">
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
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={edit.applied}
                        onClick={() => onLocateEdit(coachResult.targetId, edit)}
                        className="inline-flex items-center px-2.5 py-1 rounded-lg border border-[#b5d9be] bg-white hover:bg-[#f2f8f3] disabled:opacity-50 text-[#2f6f44] text-[11px] font-bold transition cursor-pointer"
                      >
                        위치 표시
                      </button>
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
