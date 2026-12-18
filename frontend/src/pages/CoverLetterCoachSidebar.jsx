import { useState } from 'react';
import {
  PenTool,
  CheckCircle2,
  Wand2,
  Check,
  Award,
  ListChecks,
  Lightbulb,
  AlertCircle,
} from 'lucide-react';

export default function CoverLetterCoachSidebar({
  activeItem,
  coachResult,
  onLocateEdit,
  onApplySingleEdit,
  onApplyAllEdits,
}) {
  const [isCompetencyOpen, setIsCompetencyOpen] = useState(true);
  const [isChecklistOpen, setIsChecklistOpen] = useState(true);

  // 백엔드(/api/cover-letter/proofread) 응답 필드 안전 추출
  const competency = coachResult?.competency_scores || coachResult?.competencyScores || null;
  const checklist = Array.isArray(coachResult?.checklist) ? coachResult.checklist : [];
  const writingTips = Array.isArray(coachResult?.writing_tips || coachResult?.writingTips)
    ? coachResult.writing_tips || coachResult.writingTips
    : [];
  const detectedType =
    coachResult?.detected_question_type || coachResult?.detectedQuestionType || '';
  const edits = Array.isArray(coachResult?.edits) ? coachResult.edits : [];

  const competencyBars = competency
    ? [
        {
          key: 'attitude',
          label: '태도역량',
          sub: '자세·책임',
          score: Number(competency.attitude ?? 0),
          keywords: competency.matched_keywords?.attitude || [],
        },
        {
          key: 'indirect',
          label: '간접역량',
          sub: '소통·문제해결',
          score: Number(competency.indirect ?? 0),
          keywords: competency.matched_keywords?.indirect || [],
        },
        {
          key: 'direct',
          label: '직접역량',
          sub: '직무·기술·성과',
          score: Number(competency.direct ?? 0),
          keywords: competency.matched_keywords?.direct || [],
        },
      ]
    : [];

  const passedCount = checklist.filter((item) => item.passed).length;

  return (
    <aside className="space-y-3 print:hidden">
      {/* 코칭 실행 전 초기 상태 */}
      {!coachResult ? (
        <div className="bg-[#fbfdfb] px-5 py-4 rounded-2xl border border-dashed border-[#b5d9be] text-center space-y-2">
          <div className="w-9 h-9 bg-[#e3f0e5] text-[#2f6f44] rounded-full flex items-center justify-center mx-auto">
            <PenTool className="w-4 h-4" />
          </div>
          <h3 className="text-xs font-extrabold text-[#162419]">
            문항을 선택하고 위 AI 코치를 실행하세요
          </h3>
          <p className="text-[11px] font-bold text-[#2f6f44] bg-[#f2f8f3] px-3 py-1 rounded-full inline-block max-w-full truncate">
            선택된 문항: {activeItem?.question}
          </p>
          <p className="text-[11px] text-[#546657] leading-relaxed">
            맞춤법, 띄어쓰기, 문장 표현 교정은 물론
            <br />
            <strong>3대 역량(태도·간접·직접)</strong>과 <strong>문항별 평가 기준</strong>을 진단합니다.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* 1. 3대 역량 분석 카드 (태도 / 간접 / 직접) */}
          {competency && (
            <div className="bg-[#fbfdfb] p-4 rounded-2xl border border-[#d7e2d8] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-[#162419] flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-[#2f6f44]" />
                    <span>자소서 3대 역량 진단</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsCompetencyOpen((prev) => !prev)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border transition cursor-pointer ${
                      isCompetencyOpen
                        ? 'bg-[#e3f0e5] text-[#2f6f44] border-[#b5d9be] hover:bg-[#d1e6d5]'
                        : 'bg-[#2f6f44] text-white border-[#2f6f44]'
                    }`}
                  >
                    {isCompetencyOpen ? '접기' : '펼치기'}
                  </button>
                </div>

                {detectedType && (
                  <span className="text-[10px] font-extrabold text-[#2f6f44] bg-[#e3f0e5] px-2.5 py-0.5 rounded-full">
                    {detectedType}
                  </span>
                )}
              </div>

              {isCompetencyOpen && (
                <div className="space-y-2.5">
                  {competencyBars.map((bar) => (
                    <div
                      key={bar.key}
                      className="bg-white p-2.5 rounded-xl border border-[#e3f0e5] space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <div>
                          <span className="font-extrabold text-[#162419]">{bar.label}</span>
                          <span className="text-[10px] text-[#546657] ml-1.5">({bar.sub})</span>
                        </div>
                        <span className="font-extrabold text-[#2f6f44]">{bar.score}점</span>
                      </div>
                      <div className="w-full h-1.5 bg-[#e8f0e9] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#2f6f44] rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(0, bar.score))}%` }}
                        />
                      </div>
                      {bar.keywords.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {bar.keywords.slice(0, 5).map((kw) => (
                            <span
                              key={kw}
                              className="text-[10px] font-bold text-[#2f6f44] bg-[#f2f8f3] px-1.5 py-0.5 rounded"
                            >
                              #{kw}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 2. 문항별 핵심 평가 체크리스트 */}
          {checklist.length > 0 && (
            <div className="bg-[#fbfdfb] p-4 rounded-2xl border border-[#d7e2d8] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-[#162419] flex items-center gap-1.5">
                    <ListChecks className="w-4 h-4 text-[#2f6f44]" />
                    <span>문항 평가 기준 체크</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsChecklistOpen((prev) => !prev)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border transition cursor-pointer ${
                      isChecklistOpen
                        ? 'bg-[#e3f0e5] text-[#2f6f44] border-[#b5d9be] hover:bg-[#d1e6d5]'
                        : 'bg-[#2f6f44] text-white border-[#2f6f44]'
                    }`}
                  >
                    {isChecklistOpen ? '접기' : '펼치기'}
                  </button>
                </div>

                <span className="text-[11px] font-extrabold text-[#2f6f44]">
                  {passedCount} / {checklist.length} 충족
                </span>
              </div>

              {isChecklistOpen && (
                <div className="space-y-2">
                  {checklist.map((item, idx) => (
                    <div
                      key={`${item.criterion}-${idx}`}
                      className={`p-2.5 rounded-xl border text-[11px] space-y-1 ${
                        item.passed
                          ? 'bg-[#f2f8f3]/70 border-[#c9e3cf]'
                          : 'bg-amber-50/60 border-amber-200'
                      }`}
                    >
                      <div className="flex items-start gap-1.5 font-bold text-[#162419]">
                        {item.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#2f6f44] shrink-0 mt-0.5" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        )}
                        <span className="leading-snug">{item.criterion}</span>
                      </div>
                      {!item.passed && (
                        <p className="text-[10px] text-amber-900 leading-relaxed pl-5">
                          {item.feedback}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. 선택 교정 목록 (기존 교정 기능 유지) */}
          <div className="bg-[#fbfdfb] p-5 rounded-2xl border border-[#d7e2d8] space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#162419] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2f6f44]" /> 선택 교정 목록 (
                  {edits.length}건)
                </span>
                <span className="text-[10px] text-[#546657]">원하는 항목만 클릭해 반영</span>
              </div>

              {edits.length === 0 ? (
                <p className="text-[11px] text-[#546657] bg-white p-3 rounded-xl border border-[#e3f0e5] text-center">
                  맞춤법 및 문장 표현에서 즉시 교정할 항목이 발견되지 않았습니다.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {edits.map((edit) => (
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
                            {edit.applied ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Wand2 className="w-3 h-3" />
                            )}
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
              )}
            </div>

            {edits.length > 0 && (
              <button
                type="button"
                onClick={() => onApplyAllEdits(coachResult.targetId)}
                className="w-full py-2.5 bg-[#162419] hover:bg-black text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>남은 제안 모두 한 번에 적용하기</span>
              </button>
            )}
          </div>

          {/* 4. 문항별 핵심 작성 전략 팁 */}
          {writingTips.length > 0 && (
            <div className="bg-[#f2f8f3] p-4 rounded-2xl border border-[#c9e3cf] space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#162419]">
                <Lightbulb className="w-4 h-4 text-[#2f6f44]" />
                <span>{detectedType || '문항'} 고득점 작성 전략</span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-[#3d4f40] leading-relaxed">
                {writingTips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-[#2f6f44] font-extrabold">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
