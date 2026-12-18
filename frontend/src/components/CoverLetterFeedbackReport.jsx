import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Check,
  ChevronDown,
  FileText,
  Lightbulb,
  Loader2,
  Pencil,
  RefreshCw,
  Sparkles,
  AlertTriangle,
  CircleX,
  X,
  Award,
  ListChecks,
  ShieldAlert,
} from 'lucide-react';

const PIN_STYLES = {
  add: {
    label: '역량 추가',
    description: '필요한 경험·역량 추가',
    className: 'border-red-300 bg-red-50 text-red-800',
    selectedRing: 'ring-2 ring-red-500 ring-offset-1',
    Icon: CircleX,
  },
  improve: {
    label: '보완 권장',
    description: '기존 문장의 구체성 보완',
    className: 'border-[#fde047] bg-[#fefce8] text-yellow-800',
    selectedRing: 'ring-2 ring-yellow-500 ring-offset-1',
    Icon: AlertTriangle,
  },
  good: {
    label: '강점',
    description: '공고에 부합하는 강점',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    selectedRing: 'ring-2 ring-emerald-500 ring-offset-1',
    Icon: CheckCircle2,
  },
};

function getAnchorForPin(pin, anchors) {
  const quote = pin.target_quote?.trim().toLocaleLowerCase();
  if (quote) {
    const byId = anchors.find((anchor) => anchor.anchor_id === pin.anchor_id);
    if (byId?.text.toLocaleLowerCase().includes(quote)) return byId;
    const quoteAnchor = anchors.find((anchor) => anchor.text.toLocaleLowerCase().includes(quote));
    return quoteAnchor || null;
  }
  return anchors.find((anchor) => anchor.anchor_id === pin.anchor_id) || null;
}

function getPinDocumentPosition(pin, anchors, anchorOffsets) {
  const quote = pin.target_quote?.trim().toLocaleLowerCase();
  const anchorById = anchors.find((anchor) => anchor.anchor_id === pin.anchor_id);
  const quoteAnchor = quote
    ? anchors.find(
        (anchor) =>
          anchor.anchor_id === pin.anchor_id &&
          anchor.text.toLocaleLowerCase().includes(quote),
      ) || anchors.find((anchor) => anchor.text.toLocaleLowerCase().includes(quote))
    : null;
  if (quote && !quoteAnchor) return Number.POSITIVE_INFINITY;
  const anchor = quoteAnchor || anchorById;
  if (!anchor) return Number.POSITIVE_INFINITY;

  const start = anchorOffsets.get(anchor.anchor_id) ?? Number.POSITIVE_INFINITY;
  if (!quote) return start;
  const anchorText = anchor.display_text ?? anchor.text;
  const quotePosition = anchorText.toLocaleLowerCase().indexOf(quote);
  return start + Math.max(quotePosition, 0);
}

function composeCoverLetterEdits(sourceText, pins, edits) {
  const leadingWhitespace = sourceText.length - sourceText.trimStart().length;
  const editsByRange = new Map();

  for (const pin of pins) {
    if (!Object.prototype.hasOwnProperty.call(edits, pin.displayIndex)) continue;

    const quote = (pin.sourceQuote ?? pin.target_quote)?.trim();
    const start = leadingWhitespace + pin.documentPosition;
    const end = start + (quote?.length || 0);
    if (
      !quote ||
      !Number.isFinite(pin.documentPosition) ||
      sourceText.slice(start, end).toLocaleLowerCase() !== quote.toLocaleLowerCase()
    ) {
      return { error: '피드백과 연결된 원문 문장을 찾을 수 없어 적용할 수 없습니다.' };
    }

    const rangeKey = `${start}:${end}`;
    const range = editsByRange.get(rangeKey) || { start, end, replacements: [] };
    range.replacements.push({
      displayIndex: pin.displayIndex,
      text: edits[pin.displayIndex],
    });
    editsByRange.set(rangeKey, range);
  }

  const ranges = [...editsByRange.values()].sort((left, right) => left.start - right.start);
  let content = '';
  let sourceOffset = 0;
  for (const range of ranges) {
    if (range.start < sourceOffset) {
      return { error: '겹치는 피드백 문장이 있어 함께 적용할 수 없습니다.' };
    }
    content += sourceText.slice(sourceOffset, range.start);
    content += range.replacements
      .sort((left, right) => left.displayIndex - right.displayIndex)
      .map((replacement) => replacement.text.trim())
      .filter(Boolean)
      .join(' ');
    sourceOffset = range.end;
  }
  content += sourceText.slice(sourceOffset);
  return { content };
}

function renderHighlightedText(text, quote, id) {
  const searchText = quote?.trim();
  const matchIndex = searchText
    ? text.toLocaleLowerCase().indexOf(searchText.toLocaleLowerCase())
    : -1;

  if (matchIndex < 0) {
    return (
      <mark id={id} className="rounded bg-amber-200 px-0.5 text-inherit">
        {text}
      </mark>
    );
  }

  return (
    <>
      {text.slice(0, matchIndex)}
      <mark id={id} className="rounded bg-amber-200 px-0.5 text-inherit">
        {text.slice(matchIndex, matchIndex + searchText.length)}
      </mark>
      {text.slice(matchIndex + searchText.length)}
    </>
  );
}

export default function CoverLetterFeedbackReport({
  report,
  job,
  coverLetter,
  anchors = [],
  onSaveCoverLetter,
  onReanalyze,
}) {
  const [activePin, setActivePin] = useState(null);
  const [documentHeight, setDocumentHeight] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [draftContent, setDraftContent] = useState(coverLetter?.content || '');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [editingPin, setEditingPin] = useState(null);
  const [pinEditDraft, setPinEditDraft] = useState('');
  const [pinEditError, setPinEditError] = useState('');
  const [applyingPin, setApplyingPin] = useState(null);
  const [appliedPinEdits, setAppliedPinEdits] = useState({});
  const [inlineEditBase, setInlineEditBase] = useState(null);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [reanalyzeError, setReanalyzeError] = useState('');
  const documentRef = useRef(null);
  const highlightIdPrefix = `cover-letter-highlight-${coverLetter?.id || 'document'}`;
  const noteIdPrefix = `cover-letter-note-${coverLetter?.id || 'document'}`;
  const documentAnchors = anchors.length
    ? anchors
    : coverLetter?.content?.trim()
      ? [{ anchor_id: 1, text: coverLetter.content.trim(), display_text: coverLetter.content.trim() }]
      : [];
  const pinSourceAnchors = inlineEditBase?.anchors || documentAnchors;
  const sourcePins = [
    ...(report.improvements || []).map((item) => ({
      ...item,
      sourceQuote: item.target_quote,
      note_type: item.note_type || 'improve',
    })),
    ...(report.strength_pins || []).map((item) => ({
      ...item,
      sourceQuote: item.target_quote,
      note_type: 'good',
      section_title: '강점',
      suggested_revision: '',
    })),
  ];
  const anchorOffsets = new Map();
  let textOffset = 0;
  pinSourceAnchors.forEach((anchor) => {
    anchorOffsets.set(anchor.anchor_id, textOffset);
    textOffset += (anchor.display_text ?? anchor.text).length;
  });
  const pins = sourcePins
    .map((pin, sourceIndex) => ({
      ...pin,
      sourceIndex,
      documentPosition: getPinDocumentPosition(pin, pinSourceAnchors, anchorOffsets),
      anchor: getAnchorForPin(pin, pinSourceAnchors),
    }))
    .sort(
      (left, right) =>
        left.documentPosition - right.documentPosition ||
        left.sourceIndex - right.sourceIndex,
    )
    .map((pin, displayIndex) => ({
      ...pin,
      displayIndex,
      target_quote: Object.prototype.hasOwnProperty.call(appliedPinEdits, displayIndex)
        ? appliedPinEdits[displayIndex]
        : pin.target_quote,
    }));
  const pinAnchors = new Map();
  const unanchoredNotes = [];

  pins.forEach((pin) => {
    if (!pin.anchor) unanchoredNotes.push(pin);
    else pinAnchors.set(pin.displayIndex, pin.anchor);
  });
  const selectedPin = pins.find((pin) => pin.displayIndex === activePin);
  const selectedAnchor = pinAnchors.get(activePin);
  const selectedTargetQuote = selectedPin?.target_quote?.trim();
  const selectedQuote = selectedTargetQuote?.toLocaleLowerCase();
  const selectedDisplayAnchor = selectedPin?.target_quote
    ? selectedQuote
      ? documentAnchors.find((anchor) =>
          (anchor.display_text ?? anchor.text).toLocaleLowerCase().includes(selectedQuote),
        )
      : null
    : documentAnchors.find((anchor) => anchor.anchor_id === selectedAnchor?.anchor_id);

  // 슬라이드 20장 기반 신규 분석 필드 추출
  const competency = report?.competency_scores || null;
  const questionChecklists = Array.isArray(report?.question_checklists)
    ? report.question_checklists
    : [];
  const principleNotes = Array.isArray(report?.writing_principle_notes)
    ? report.writing_principle_notes
    : [];

  const competencyCards = competency
    ? [
        {
          key: 'attitude',
          title: '태도역량',
          subtitle: '일하는 자세와 책임감',
          score: Number(competency.attitude ?? 0),
          keywords: competency.matched_keywords?.attitude || [],
        },
        {
          key: 'indirect',
          title: '간접역량',
          subtitle: '소통 · 일처리 · 창의 · 전략',
          score: Number(competency.indirect ?? 0),
          keywords: competency.matched_keywords?.indirect || [],
        },
        {
          key: 'direct',
          title: '직접역량',
          subtitle: '직무 지식 · 기술 · 성과',
          score: Number(competency.direct ?? 0),
          keywords: competency.matched_keywords?.direct || [],
        },
      ]
    : [];

  useEffect(() => {
    const node = documentRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(() => {
      setDocumentHeight(Math.ceil(node.getBoundingClientRect().height));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (activePin === null || isEditing) return;
    document.getElementById(`${highlightIdPrefix}-${activePin}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [activePin, highlightIdPrefix, isEditing]);

  const startEditing = () => {
    if (editingPin !== null || applyingPin !== null) return;
    setDraftContent(coverLetter?.content || '');
    setSaveError('');
    setActivePin(null);
    setEditingPin(null);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setDraftContent(coverLetter?.content || '');
    setSaveError('');
    setIsEditing(false);
  };

  const saveEditedCoverLetter = async () => {
    if (!draftContent.trim()) {
      setSaveError('자기소개서 내용을 입력해 주세요.');
      return;
    }

    setIsSaving(true);
    setSaveError('');
    try {
      const updatedDocument = await onSaveCoverLetter(draftContent);
      setDraftContent(updatedDocument.content);
      setActivePin(null);
      setAppliedPinEdits({});
      setInlineEditBase(null);
      setIsEditing(false);
      await reanalyzeCoverLetter(updatedDocument.content, true);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : '자기소개서를 저장하지 못했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  const startPinEditing = (pin) => {
    if (isEditing || applyingPin !== null) return;
    if (!inlineEditBase) {
      setInlineEditBase({ content: coverLetter?.content || '', anchors: documentAnchors });
    }
    setEditingPin(pin.displayIndex);
    setPinEditDraft(
      appliedPinEdits[pin.displayIndex] ??
        pin.suggested_revision ??
        pin.target_quote ??
        '',
    );
    setPinEditError('');
  };

  const cancelPinEditing = () => {
    setEditingPin(null);
    setPinEditError('');
  };

  const applyPinEdit = async (pin) => {
    const nextEdits = { ...appliedPinEdits, [pin.displayIndex]: pinEditDraft };
    const baseContent = inlineEditBase?.content ?? coverLetter?.content ?? '';
    const result = composeCoverLetterEdits(baseContent, pins, nextEdits);
    if (result.error) {
      setPinEditError(result.error);
      return;
    }
    if (result.content.length > 20_000) {
      setPinEditError('수정 후 자기소개서가 20,000자를 초과합니다.');
      return;
    }
    if (!result.content.trim()) {
      setPinEditError('자기소개서 내용은 비워 둘 수 없습니다.');
      return;
    }

    setApplyingPin(pin.displayIndex);
    setPinEditError('');
    try {
      await onSaveCoverLetter(result.content);
      setAppliedPinEdits(nextEdits);
      setEditingPin(null);
    } catch (error) {
      setPinEditError(error instanceof Error ? error.message : '수정 내용을 저장하지 못했습니다.');
    } finally {
      setApplyingPin(null);
    }
  };

  const reanalyzeCoverLetter = async (contentOverride, afterSave = false) => {
    if (!onReanalyze || isReanalyzing) return;

    setIsReanalyzing(true);
    setReanalyzeError('');
    try {
      await onReanalyze(contentOverride);
      setActivePin(null);
      setEditingPin(null);
      setAppliedPinEdits({});
      setInlineEditBase(null);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '자기소개서를 다시 분석하지 못했습니다.';
      setReanalyzeError(
        afterSave ? `자기소개서는 저장되었지만 재분석에 실패했습니다: ${message}` : message,
      );
    } finally {
      setIsReanalyzing(false);
    }
  };

  return (
    <section className="space-y-6 rounded-3xl border border-[#d7e2d8] bg-white p-6 shadow-xs md:p-8">
      <div className="space-y-2 border-b border-stone-100 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
            <Sparkles className="h-4 w-4" />
            AI 자소서 맞춤 피드백 · 3대 역량 정밀 진단
          </div>
          {onReanalyze && (
            <button
              type="button"
              onClick={() => reanalyzeCoverLetter()}
              disabled={
                isReanalyzing ||
                isEditing ||
                isSaving ||
                editingPin !== null ||
                applyingPin !== null
              }
              aria-busy={isReanalyzing}
              className="inline-flex items-center gap-2 rounded-lg border border-[#bccdc0] px-3 py-2 text-xs font-bold text-[#2f6f44] transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isReanalyzing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {isReanalyzing ? '재분석 중...' : '자소서 다시 분석'}
            </button>
          )}
        </div>
        <h2 className="text-xl font-extrabold text-[#162419]">
          {job?.company ? `${job.company} · ` : ''}
          {job?.title || '채용 공고 기준 자소서 분석'}
        </h2>
        {reanalyzeError && (
          <p role="alert" className="text-xs font-semibold text-red-700">
            {reanalyzeError}
          </p>
        )}
        {coverLetter?.title && (
          <p className="flex items-center gap-1.5 text-xs text-[#546657]">
            <FileText className="h-3.5 w-3.5" />
            {coverLetter.title.replace(/^(?:자소서|자기소개서)[:：]\s*/, '')}
          </p>
        )}
      </div>

      {/* 1. 자기소개서 3대 역량 분석 (태도 / 간접 / 직접) */}
      {competencyCards.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#162419]">
              <Award className="h-4 w-4 text-[#2f6f44]" />
              자기소개서 3대 역량 균형 진단
            </h3>
            <span className="text-xs text-[#718174]">
              경험 속 행동과 결과로 세 역량이 함께 증명되는지 분석했습니다.
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {competencyCards.map((card) => (
              <div
                key={card.key}
                className="space-y-2.5 rounded-2xl border border-[#d7e2d8] bg-[#fbfdfb] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold text-[#162419]">{card.title}</p>
                    <p className="text-[11px] text-[#546657]">{card.subtitle}</p>
                  </div>
                  <span className="rounded-lg bg-[#e3f0e5] px-2.5 py-1 text-xs font-black text-[#2f6f44]">
                    {card.score}점
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#e8f0e9]">
                  <div
                    className="h-full rounded-full bg-[#2f6f44] transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, card.score))}%` }}
                  />
                </div>
                {card.keywords.length > 0 ? (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {card.keywords.slice(0, 6).map((kw) => (
                      <span
                        key={kw}
                        className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-[#2f6f44] border border-[#d7e2d8]"
                      >
                        #{kw}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#718174]">
                    해당 역량을 증명하는 구체적 행동·키워드 보강을 권장합니다.
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. 자기소개서 본문 및 문장별 피드백 */}
      <div className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#162419]">
          <FileText className="h-4 w-4 text-[#2f6f44]" />
          자기소개서 본문 및 문장별 피드백
        </h3>
        <ul aria-label="피드백 아이콘 안내" className="flex flex-wrap gap-2">
          {Object.entries(PIN_STYLES).map(([type, style]) => {
            const Icon = style.Icon;
            return (
              <li
                key={type}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${style.className}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>
                  <strong>{style.label}</strong> · {style.description}
                </span>
              </li>
            );
          })}
        </ul>
        <div
          className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)] lg:items-start"
          style={{ '--cover-letter-height': `${documentHeight}px` }}
        >
          <div
            ref={documentRef}
            className="min-w-0 max-h-[70vh] space-y-4 overflow-y-auto rounded-2xl border border-[#bccdc0] bg-white p-6 shadow-sm sm:p-9"
          >
            <div className="flex items-start justify-between gap-3 border-b-2 border-[#162419] pb-4">
              <div className="min-w-0 flex-1">
                <span className="rounded bg-[#e3f0e5] px-2.5 py-1 text-[11px] font-bold text-[#2f6f44]">
                  지원 직무 : {job?.title || '미입력'}
                </span>
                <h4 className="mt-2 text-xl font-black tracking-[0.3em] text-[#162419]">
                  자 기 소 개 서
                </h4>
                <p className="mt-1 text-xs font-bold text-stone-600">
                  {coverLetter?.title?.replace(/^(?:자소서|자기소개서)[:：]\s*/, '') || '작성 내용'}
                </p>
              </div>
              {isEditing ? (
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={cancelEditing}
                    disabled={isSaving}
                    className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-bold text-stone-600 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={saveEditedCoverLetter}
                    disabled={isSaving}
                    className="rounded-lg bg-[#2f6f44] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#245a36] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSaving ? '저장 중...' : '저장'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={startEditing}
                  disabled={editingPin !== null || applyingPin !== null || isReanalyzing}
                  aria-label="자기소개서 수정"
                  title="자기소개서 수정"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-200 text-stone-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              )}
            </div>

            {isEditing ? (
              <div className="space-y-2">
                <textarea
                  value={draftContent}
                  onChange={(event) => setDraftContent(event.target.value)}
                  maxLength={20_000}
                  rows={24}
                  aria-label="자기소개서 내용 수정"
                  className="min-h-[28rem] w-full resize-y rounded-xl border border-[#bccdc0] bg-white p-4 text-sm leading-7 text-stone-800 outline-none focus:border-[#2f6f44] focus:ring-2 focus:ring-emerald-100"
                />
                {saveError && (
                  <p role="alert" className="text-xs font-semibold text-rose-700">
                    {saveError}
                  </p>
                )}
              </div>
            ) : (
              <p className="whitespace-pre-wrap break-words text-sm leading-7 text-stone-800">
                {documentAnchors.map((anchor) => {
                  const isSelectedAnchor = selectedDisplayAnchor?.anchor_id === anchor.anchor_id;
                  const text = anchor.display_text ?? anchor.text;
                  return (
                    <span
                      key={anchor.anchor_id}
                      className={
                        isSelectedAnchor && !selectedPin?.target_quote ? 'rounded bg-amber-100' : ''
                      }
                    >
                      {isSelectedAnchor
                        ? renderHighlightedText(
                            text,
                            selectedPin.target_quote,
                            `${highlightIdPrefix}-${activePin}`,
                          )
                        : text}
                    </span>
                  );
                })}
                {!documentAnchors.length && (
                  <span className="text-stone-500">표시할 자기소개서 내용이 없습니다.</span>
                )}
              </p>
            )}
          </div>

          <aside className="min-w-0 space-y-3 overflow-y-auto px-1 lg:h-[var(--cover-letter-height)]">
            <div>
              <h4 className="text-sm font-extrabold text-[#162419]">
                문장별 피드백 ({pins.length})
              </h4>
              <p className="mt-1 text-xs leading-5 text-[#718174]">
                {isEditing
                  ? '자기소개서 수정 중에는 본문 강조가 비활성화됩니다.'
                  : '피드백을 선택하면 본문에서 관련 문장이 강조됩니다.'}
              </p>
            </div>
            {pins.length ? (
              <div className="space-y-2">
                {pins.map((pin) => {
                  const style = PIN_STYLES[pin.note_type] || PIN_STYLES.improve;
                  const Icon = style.Icon;
                  const isSelected = activePin === pin.displayIndex;
                  const hasAnchor = pinAnchors.has(pin.displayIndex);
                  return (
                    <article
                      key={pin.displayIndex}
                      className={`rounded-xl border shadow-sm ${isSelected ? style.selectedRing : ''} ${style.className}`}
                    >
                      <button
                        type="button"
                        onClick={() => setActivePin(isSelected ? null : pin.displayIndex)}
                        disabled={editingPin !== null || applyingPin !== null || isReanalyzing}
                        aria-expanded={isSelected}
                        aria-controls={`${noteIdPrefix}-${pin.displayIndex}`}
                        className="flex w-full items-center gap-2 p-3 text-left text-xs disabled:cursor-not-allowed"
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="min-w-0 flex-1 font-extrabold">
                          #{pin.displayIndex + 1} · {pin.section_title || style.label}
                        </span>
                        {Object.prototype.hasOwnProperty.call(appliedPinEdits, pin.displayIndex) && (
                          <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold">
                            수정됨
                          </span>
                        )}
                        {!hasAnchor && (
                          <span className="text-[10px] font-semibold opacity-70">위치 미지정</span>
                        )}
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 transition-transform ${isSelected ? 'rotate-180' : ''}`}
                        />
                      </button>
                      {isSelected && (
                        <div
                          id={`${noteIdPrefix}-${pin.displayIndex}`}
                          className="space-y-2 border-t border-white/70 p-3 text-xs"
                        >
                          {pin.target_quote?.trim() && (
                            <p className="rounded-lg border border-white/80 bg-white/80 px-2 py-1 text-[10px]">
                              “{pin.target_quote}”
                            </p>
                          )}
                          {pin.job_requirement && (
                            <p className="font-bold">공고/역량 기준: {pin.job_requirement}</p>
                          )}
                          <p className="font-semibold leading-relaxed">{pin.feedback}</p>
                          {pin.suggested_revision && (
                            <p className="rounded-lg border border-white/80 bg-white/80 p-2 leading-relaxed">
                              <strong>개선 예시: </strong>
                              {pin.suggested_revision}
                            </p>
                          )}
                          {(pin.note_type === 'add' || pin.note_type === 'improve') && (
                            <div className="space-y-2 border-t border-white/70 pt-3">
                              {editingPin === pin.displayIndex ? (
                                <>
                                  <textarea
                                    value={pinEditDraft}
                                    onChange={(event) => setPinEditDraft(event.target.value)}
                                    maxLength={20_000}
                                    rows={4}
                                    aria-label={`피드백 #${pin.displayIndex + 1} 수정 내용`}
                                    className="w-full resize-y rounded-lg border border-white/80 bg-white/80 p-2 text-xs leading-relaxed text-stone-800"
                                  />
                                  {pinEditError && (
                                    <p
                                      role="alert"
                                      className="text-[11px] font-semibold text-red-800"
                                    >
                                      {pinEditError}
                                    </p>
                                  )}
                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={cancelPinEditing}
                                      disabled={applyingPin !== null || isReanalyzing}
                                      aria-label="수정 취소"
                                      title="취소"
                                      className="inline-flex items-center gap-1 rounded-lg border border-white/80 bg-white/80 px-2.5 py-1.5 font-bold text-stone-700 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                      취소
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => applyPinEdit(pin)}
                                      disabled={applyingPin !== null || isReanalyzing}
                                      aria-label="수정 적용"
                                      title="적용"
                                      className="inline-flex items-center gap-1 rounded-lg border border-white/80 bg-white/80 px-2.5 py-1.5 font-bold text-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      {applyingPin === pin.displayIndex ? '저장 중...' : '적용'}
                                    </button>
                                  </div>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => startPinEditing(pin)}
                                  disabled={isEditing || applyingPin !== null || isReanalyzing}
                                  className="inline-flex items-center gap-1 rounded-lg border border-white/80 bg-white/80 px-2.5 py-1.5 font-bold text-stone-700 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  수정
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl bg-stone-50 p-4 text-xs text-stone-500">
                표시할 문장별 피드백이 없습니다.
              </p>
            )}
          </aside>
        </div>
      </div>

      {/* 3. 문항별 평가 기준 체크리스트 */}
      {questionChecklists.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-[#d7e2d8] bg-[#fbfdfb] p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#162419]">
              <ListChecks className="h-4 w-4 text-[#2f6f44]" />
              문항별 핵심 평가 기준 점검
            </h3>
            <span className="text-xs font-bold text-[#2f6f44]">
              {questionChecklists.filter((item) => item.passed).length} / {questionChecklists.length} 충족
            </span>
          </div>
          <div className="grid gap-2.5 md:grid-cols-2">
            {questionChecklists.map((item, idx) => (
              <div
                key={`${item.criterion}-${idx}`}
                className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                  item.passed
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : 'border-amber-200 bg-amber-50/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 font-extrabold text-[#162419]">
                    {item.passed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                    )}
                    <span>{item.criterion}</span>
                  </div>
                  {item.question_type && (
                    <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#546657] border border-stone-200">
                      {item.question_type}
                    </span>
                  )}
                </div>
                <p className="pl-6 text-[11px] leading-relaxed text-[#3d4f40]">{item.feedback}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. 6대 자소서 작성 원칙 준수 진단 */}
      {principleNotes.length > 0 && (
        <div className="space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-amber-950">
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            작성 원칙 보완 가이드
          </h3>
          <ul className="space-y-1.5 text-xs leading-6 text-amber-900">
            {principleNotes.map((note, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="font-black text-amber-600">•</span>
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 5. 종합 피드백 */}
      <div className="rounded-2xl bg-[#f4f7f4] p-4">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-extrabold text-[#162419]">
          <Lightbulb className="h-4 w-4 text-amber-500" />
          종합 피드백
        </h3>
        <p className="whitespace-pre-wrap break-words text-sm leading-7 text-[#546657]">
          {report.overall_feedback}
        </p>
      </div>

      {report.strengths?.length > 0 && !report.strength_pins?.length && (
        <div className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#162419]">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            잘 드러난 강점
          </h3>
          <ul className="space-y-2">
            {report.strengths.map((strength, index) => (
              <li
                key={`${strength}-${index}`}
                className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-sm leading-6 text-[#36513b]"
              >
                {strength}
              </li>
            ))}
          </ul>
        </div>
      )}

      {unanchoredNotes.length > 0 && (
        <p className="text-xs leading-5 text-[#718174]">
          {unanchoredNotes.length}개 피드백은 본문 내 특정 문장과 직접 연결되지 않아 위치 미지정으로 표시되었습니다.
        </p>
      )}
    </section>
  );
}
