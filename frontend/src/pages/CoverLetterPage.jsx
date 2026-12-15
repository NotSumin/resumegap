import { useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Copy,
  Check,
  UploadCloud,
  Star,
  Lightbulb,
  Printer,
  Save,
  FileText,
  Wand2,
  User,
} from 'lucide-react';
import { useCareer } from '../CareerContext.js';
import CoverLetterCoachSidebar from './CoverLetterCoachSidebar';
import CoverLetterPreviewModal from './CoverLetterPreviewModal';
import { OPTIONAL_PRESETS, WRITING_HINTS } from './coverLetterHints';
import { apiRequest, apiUpload } from '../api.js';

const createCoverLetterGroupId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const inferSectionKey = (questionText = '') => {
  if (questionText.includes('지원 동기')) return 'motivation';
  if (questionText.includes('직무 경험') || questionText.includes('역량')) return 'experience';
  if (questionText.includes('성장과정')) return 'growth';
  return 'custom';
};

const normalizeExtraSections = (parsed) => {
  const rawExtras =
    parsed.extra_sections ??
    parsed.extraSections ??
    parsed.additional_sections ??
    [];

  if (Array.isArray(rawExtras)) {
    return rawExtras
      .map((sec, idx) => {
        if (typeof sec === 'string') {
          return { title: `추가 문항 ${idx + 1}`, content: sec };
        }
        const title = String(sec.title ?? sec.question ?? sec.label ?? `추가 문항 ${idx + 1}`).trim();
        const content = String(sec.content ?? sec.text ?? sec.body ?? '').trim();
        return { title: title || `추가 문항 ${idx + 1}`, content };
      })
      .filter((sec) => sec.content.length > 0);
  }

  if (rawExtras && typeof rawExtras === 'object') {
    return Object.entries(rawExtras)
      .map(([title, content], idx) => ({
        title: String(title || `추가 문항 ${idx + 1}`).trim(),
        content: String(content ?? '').trim(),
      }))
      .filter((sec) => sec.content.length > 0);
  }

  return [];
};

export default function CoverLetterPage() {
  const { sharedData, showToast } = useCareer();
  const [uploadedFile, setUploadedFile] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [openHintId, setOpenHintId] = useState(null);
  const [isCoaching, setIsCoaching] = useState(false);
  const [coachResult, setCoachResult] = useState(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [documentIds, setDocumentIds] = useState({});
  const [coverLetterTitle, setCoverLetterTitle] = useState('');
  const [coverLetterName, setCoverLetterName] = useState('');
  const [isNameEdited, setIsNameEdited] = useState(false);
  const [coverLetterGroupId, setCoverLetterGroupId] = useState(() => createCoverLetterGroupId());
  const [titleSuggestions, setTitleSuggestions] = useState([]);
  const [isSuggestingTitle, setIsSuggestingTitle] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [pageError, setPageError] = useState('');
  const textAreaRefs = useRef({});

  const applicantName = isNameEdited ? coverLetterName.trim() : sharedData?.candidateName || '';

  const [items, setItems] = useState([
    { id: 1, isRequired: true, question: '지원 동기', limit: 800, content: '' },
    { id: 2, isRequired: true, question: '직무 경험 및 역량', limit: 1000, content: '' },
    { id: 3, isRequired: true, question: '성장과정', limit: 800, content: '' },
  ]);

  const [activeId, setActiveId] = useState(1);
  const activeItem = items.find((item) => item.id === activeId) || items[0];

  const handleUpdateContent = (id, newText) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, content: newText } : item)));
  };

  const handleLocateEdit = (targetId, edit) => {
    const target = items.find((item) => item.id === targetId);
    const textarea = textAreaRefs.current[targetId];
    if (!target || !textarea) return;
    if (edit.type === 'append') {
      textarea.focus();
      textarea.setSelectionRange(target.content.length, target.content.length);
      showToast?.('새 문장이 추가될 위치를 본문 끝에 표시했습니다.');
      return;
    }

    const before = edit.type === 'full_replace' ? target.content : edit.before;
    const start = before ? target.content.indexOf(before) : -1;
    if (start < 0) {
      showToast?.('선택한 교정 문구를 현재 본문에서 찾지 못했습니다. 문항을 다시 분석해 주세요.');
      return;
    }
    textarea.focus();
    textarea.setSelectionRange(start, start + before.length);
  };

  const handleAppendHint = (id, sentence) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const spacer = item.content.trim() ? ' ' : '';
        return { ...item, content: `${item.content}${spacer}${sentence}`.slice(0, item.limit) };
      })
    );
    if (showToast) showToast('추천 문구가 본문에 추가되었습니다.');
  };

  const handleUpdateQuestion = (id, newQ) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, question: newQ } : item)));
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setPageError('자소서 파일은 10MB 이하로 첨부해 주세요.');
      e.target.value = '';
      return;
    }
    setUploadedFile(file.name);
    setIsParsing(true);
    setPageError('');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const data = await apiUpload('/cover-letter/parse', formData);
      const parsed = data.data || data.sections || data;

      const motivationText =
        parsed.motivation ?? parsed.Motivation ?? parsed['지원 동기'] ?? '';
      const experienceText =
        parsed.experience ?? parsed.Experience ?? parsed['직무 경험 및 역량'] ?? '';
      const growthText =
        parsed.growth ?? parsed.Growth ?? parsed['성장과정'] ?? '';

      const extraSections = normalizeExtraSections(parsed);

      const uploadedName = String(parsed.applicant_name ?? parsed.applicantName ?? '').trim();
      if (uploadedName) {
        setCoverLetterName(uploadedName.slice(0, 100));
        setIsNameEdited(true);
      }
      let firstAddedId = null;

      setItems((prev) => {
        const baseItems = prev.filter((item) => item.isRequired);
        const updatedRequired = baseItems.map((item) => {
          if (item.question.includes('지원 동기')) {
            return {
              ...item,
              content: motivationText ? String(motivationText).slice(0, item.limit) : item.content,
            };
          }
          if (item.question.includes('직무 경험') || item.question.includes('역량')) {
            return {
              ...item,
              content: experienceText ? String(experienceText).slice(0, item.limit) : item.content,
            };
          }
          if (item.question.includes('성장과정')) {
            return {
              ...item,
              content: growthText ? String(growthText).slice(0, item.limit) : item.content,
            };
          }
          return item;
        });

        const addedItems = extraSections.map((sec, idx) => {
          const id = Date.now() + idx + 1;
          if (idx === 0) firstAddedId = id;
          return {
            id,
            isRequired: false,
            question: sec.title,
            limit: 800,
            content: sec.content.slice(0, 800),
          };
        });

        return [...updatedRequired, ...addedItems];
      });

      if (firstAddedId) {
        setActiveId(firstAddedId);
      }

      if (showToast) {
        const extraMsg = extraSections.length > 0 ? ` (추가 항목 ${extraSections.length}개 자동 반영)` : '';
        showToast(`'${file.name}' 문서 읽기와 문항 분류가 완료되었습니다.${extraMsg}`);
      }
    } catch (err) {
      console.error('파일 파싱 오류:', err);
      const msg = `파일 분석에 실패했습니다: ${err.message}`;
      setPageError(msg);
      if (showToast) showToast(msg);
    } finally {
      setIsParsing(false);
      e.target.value = '';
    }
  };

  const handleAddItem = (presetTitle = '') => {
    const nextId = Date.now();
    setItems((prev) => [
      ...prev,
      {
        id: nextId,
        isRequired: false,
        question: presetTitle || '추가 문항 제목을 입력하세요',
        limit: 800,
        content: '',
      },
    ]);
    setActiveId(nextId);
  };

  const handleDeleteItem = (id) => {
    if (items.length <= 1) return;
    const filtered = items.filter((item) => item.id !== id);
    setItems(filtered);
    if (activeId === id) setActiveId(filtered[0].id);
  };

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    if (showToast) showToast('자기소개서 내용이 클립보드에 복사되었습니다.');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const normalizeEdits = (payload, originalText) => {
    const rawList =
      payload.edits ||
      payload.corrections ||
      payload.suggestions ||
      [];

    if (Array.isArray(rawList) && rawList.length > 0) {
      return rawList.map((item, index) => {
        const before = item.before ?? item.original ?? '';
        const after = item.after ?? item.suggestion ?? item.polished ?? '';
        const type = item.type || (before ? 'replace' : 'append');
        return {
          id: item.id || `edit-${index}`,
          type,
          category: item.category || item.rule || '문장 교정',
          before,
          after,
          reason: item.reason || item.explanation || 'AI가 문맥과 맞춤법을 검토해 제안한 수정안입니다.',
          applied: false,
        };
      });
    }

    const polished = payload.polished_text || payload.corrected_text || payload.result || '';
    if (polished && polished.trim() && polished.trim() !== originalText.trim()) {
      return [
        {
          id: 'polished-full',
          type: 'full_replace',
          category: 'AI 문장 다듬기',
          before: originalText,
          after: polished.trim(),
          reason: '입력한 문항 전체를 자연스럽고 명확한 표현으로 다듬었습니다.',
          applied: false,
        },
      ];
    }

    return [];
  };

  const handleRunCoaching = async () => {
    if (!activeItem || !activeItem.content.trim() || isCoaching) return;
    setIsCoaching(true);
    setCoachResult(null);
    setPageError('');

    try {
      let payload;
      let usedRuleFallback = false;
      try {
        const data = await apiRequest('/cover-letter/proofread', {
          method: 'POST',
          body: {
            section_key: inferSectionKey(activeItem.question),
            section_title: activeItem.question,
            content: activeItem.content,
          },
        });
        payload = data.data || data;
      } catch (coachingError) {
        console.warn('AI 코칭 요청 실패, 기본 교정 규칙으로 다시 확인합니다.', coachingError);
        payload = await apiRequest('/documents/coach', {
          method: 'POST',
          body: { question: activeItem.question, content: activeItem.content },
        });
        usedRuleFallback = true;
      }
      const edits = normalizeEdits(payload, activeItem.content);

      setCoachResult({
        targetId: activeItem.id,
        edits,
      });

      if (usedRuleFallback && showToast) {
        showToast(edits.length
          ? 'AI 코칭 연결이 원활하지 않아 기본 맞춤법 규칙의 제안을 표시했습니다.'
          : 'AI 코칭 연결이 원활하지 않았고, 기본 맞춤법 규칙에서 추가 수정 제안을 찾지 못했습니다.');
      } else if (edits.length === 0 && showToast) {
        showToast('추가로 수정할 제안이 없습니다.');
      }
    } catch (err) {
      console.error('맞춤법 코칭 오류:', err);
      const msg = `코칭 요청에 실패했습니다: ${err.message}`;
      setPageError(msg);
      if (showToast) showToast(msg);
    } finally {
      setIsCoaching(false);
    }
  };

  const handleSuggestCoverLetterTitle = async () => {
    setIsSuggestingTitle(true);
    try {
      const res = await apiRequest('/documents/suggest-title', {
        method: 'POST',
        body: {
          name: applicantName,
          position: sharedData?.targetPosition || '',
          headline: coverLetterTitle,
          sections: items.map((item) => ({ title: item.question, content: item.content })),
        },
      });
      setTitleSuggestions(res.suggestions || []);
      showToast?.('자기소개서 타이틀 후보를 생성했습니다.');
    } catch {
      showToast?.('제목 추천 중 오류가 발생했습니다.');
    } finally {
      setIsSuggestingTitle(false);
    }
  };

  const saveDocuments = async () => {
    if (!applicantName.trim()) {
      showToast?.('성명을 먼저 입력해 주세요.');
      return;
    }
    setIsSaving(true);
    setPageError('');
    try {
      const filled = items.filter((item) => item.question.trim() && item.content.trim());
      if (!filled.length) throw new Error('저장할 자소서 문항을 먼저 작성해 주세요.');
      const groupId = coverLetterGroupId || createCoverLetterGroupId();
      if (!coverLetterGroupId) setCoverLetterGroupId(groupId);
      const trimmedCoverLetterTitle =
        coverLetterTitle.trim() || sharedData?.targetPosition?.trim() || '표준 자기소개서';
      const nextIds = { ...documentIds };
      for (const item of filled) {
        const id = documentIds[item.id];
        const saved = await apiRequest(id ? `/documents/${encodeURIComponent(id)}` : '/documents', {
          method: id ? 'PATCH' : 'POST',
          body: id
            ? {
                title: `자소서: ${item.question}`,
                content: item.content,
                revision_reason: '자소서 작성 화면에서 저장',
                cover_letter_title: trimmedCoverLetterTitle,
                cover_letter_group_id: groupId,
              }
            : {
                title: `자소서: ${item.question}`,
                content: item.content,
                original_content: item.content,
                revision_reason: '자소서 작성 화면에서 저장',
                cover_letter_title: trimmedCoverLetterTitle,
                cover_letter_group_id: groupId,
              },
        });
        nextIds[item.id] = saved.id;
      }
      setDocumentIds(nextIds);
      showToast?.('자소서를 저장했습니다.');
    } catch (error) {
      setPageError(error.message || '자소서를 저장하지 못했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplySingleEdit = (targetId, edit) => {
    const textarea = textAreaRefs.current[targetId];
    if (textarea) textarea.setSelectionRange(textarea.selectionEnd, textarea.selectionEnd);
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== targetId) return item;
        let updated = item.content;
        if (edit.type === 'full_replace') {
          updated = edit.after;
        } else if (edit.type === 'replace' && edit.before) {
          updated = updated.replaceAll(edit.before, edit.after);
        } else if (edit.type === 'append') {
          const spacer = updated.trim() ? ' ' : '';
          updated = `${updated.trim()}${spacer}${edit.after}`;
        }
        return { ...item, content: updated.slice(0, item.limit) };
      })
    );

    setCoachResult((prev) =>
      prev
        ? {
            ...prev,
            edits: prev.edits.map((e) => (e.id === edit.id ? { ...e, applied: true } : e)),
          }
        : null
    );
    if (showToast) showToast(`[${edit.category}] 항목이 본문에 적용되었습니다.`);
  };

  const handleApplyAllEdits = (targetId) => {
    if (!coachResult) return;
    coachResult.edits.filter((e) => !e.applied).forEach((edit) => handleApplySingleEdit(targetId, edit));
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      <div className="flex flex-wrap justify-between items-center gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-extrabold text-[#162419]">자소서 · 맞춤법 코칭</h1>
          <p className="text-xs text-[#546657] mt-1">
            자소서 파일을 첨부하거나 작성 힌트를 활용해 필수 항목을 완성하고, 우측에서 일반 맞춤법·문장 교정 및 출력을 진행하세요.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={saveDocuments}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white border border-[#2f6f44] text-[#2f6f44] rounded-xl text-xs font-extrabold disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? '저장 중…' : '저장'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#2f6f44] hover:bg-[#245735] text-white rounded-xl text-xs font-extrabold shadow-sm transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>자소서 미리보기 / 출력</span>
          </button>
        </div>
      </div>

      {pageError && (
        <p role="alert" className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs">
          {pageError}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start print:hidden">
        <div className="lg:col-span-8 space-y-5">
          <label className="block border-2 border-dashed border-[#2f6f44] bg-[#e3f0e5] hover:bg-[#d5e8d8] rounded-2xl p-4 cursor-pointer transition">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[#2f6f44] text-white rounded-xl shrink-0">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-[#162419]">
                    {isParsing
                      ? `⏳ 파일 분석 중: ${uploadedFile}`
                      : uploadedFile
                        ? `✅ 첨부된 파일: ${uploadedFile}`
                        : '기존 자기소개서 파일 첨부하기 (.xlsx, .docx, .txt)'}
                  </p>
                  <p className="text-[11px] text-[#2f6f44] mt-0.5">
                    파일을 읽어 문항 제목이 확인되면 지원 동기·직무 경험·성장과정으로 바로 분류합니다
                  </p>
                </div>
              </div>
              <span className="px-3.5 py-2 bg-white text-[#2f6f44] font-extrabold text-xs rounded-xl border border-[#b5d9be] shrink-0">
                {isParsing ? '파일 읽는 중...' : '파일 첨부'}
              </span>
            </div>
            <input
              type="file"
              accept=".xlsx,.docx,.txt"
              disabled={isParsing}
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          <div className="bg-[#fbfdfb] rounded-2xl border border-[#d7e2d8] hover:border-[#b5d9be] transition p-5">
            <div className="flex flex-col gap-3.5 sm:flex-row">
              <div className="flex w-full shrink-0 flex-col gap-3.5 sm:w-56">
                <span className="flex h-7 items-center gap-1.5 text-xs font-black text-[#162419]">
                  <User className="w-4 h-4 text-[#2f6f44]" /> 성명 *
                </span>
                <input
                  type="text"
                  value={isNameEdited ? coverLetterName : sharedData?.candidateName || ''}
                  onChange={(e) => {
                    setIsNameEdited(true);
                    setCoverLetterName(e.target.value);
                  }}
                  maxLength={100}
                  placeholder="홍길동"
                  aria-label="성명"
                  className="mt-auto w-full p-3 text-xs font-bold leading-relaxed text-[#162419] bg-[#f2f6f2] focus:bg-white rounded-xl border border-[#d7e2d8]"
                />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-3.5">
                <div className="flex h-7 items-center justify-between">
                  <span className="text-xs font-black text-[#162419] flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#2f6f44]" /> 자기소개서 제목
                  </span>
                  <button
                    type="button"
                    onClick={handleSuggestCoverLetterTitle}
                    disabled={isSuggestingTitle}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#e3f0e5] hover:bg-[#2f6f44] text-[#2f6f44] hover:text-white rounded-lg text-[11px] font-extrabold transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <Wand2 className="w-3 h-3" />
                    <span>{isSuggestingTitle ? '추천 중…' : 'AI 타이틀 추천'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={coverLetterTitle}
                  onChange={(e) => setCoverLetterTitle(e.target.value)}
                  maxLength={200}
                  placeholder="자기소개서 제목을 입력하세요"
                  aria-label="자기소개서 제목"
                  className="mt-auto w-full p-3 text-xs font-bold leading-relaxed text-[#162419] bg-[#f2f6f2] focus:bg-white rounded-xl border border-[#d7e2d8]"
                />
              </div>
            </div>
          </div>

          {titleSuggestions.length > 0 && (
            <div className="bg-[#fbfdfb] rounded-2xl border border-[#b5d9be] p-3.5 space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-[#2f6f44]">추천 타이틀 클릭 적용:</span>
                {titleSuggestions.map((sug, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setCoverLetterTitle(sug);
                      showToast?.('자기소개서 타이틀에 반영했습니다.');
                    }}
                    className="px-3 py-1 bg-[#e3f0e5] hover:bg-[#2f6f44] text-[#162419] hover:text-white rounded-full font-bold transition cursor-pointer"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>
          )}

          {items.map((item, idx) => {
            const isSelected = item.id === activeItem?.id;
            const isHintOpen = openHintId === item.id;
            const hintData = WRITING_HINTS[item.question] || WRITING_HINTS.default;
            const charWithSpace = item.content.length;
            const charWithoutSpace = item.content.replace(/\s/g, '').length;

            return (
              <div
                key={item.id}
                onClick={() => setActiveId(item.id)}
                className={`bg-[#fbfdfb] rounded-2xl border transition p-5 space-y-3.5 cursor-pointer ${
                  isSelected ? 'border-2 border-[#2f6f44] shadow-xs' : 'border-[#d7e2d8] hover:border-[#b5d9be]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    {item.isRequired ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-[#2f6f44] text-white shrink-0">
                        <Star className="w-3 h-3 fill-amber-300 text-amber-300" /> 필수
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-[#e3f0e5] text-[#2f6f44] shrink-0">
                        선택
                      </span>
                    )}
                    <span className="font-extrabold text-sm text-[#2f6f44]">{idx + 1}.</span>
                    <input
                      value={item.question}
                      onChange={(e) => handleUpdateQuestion(item.id, e.target.value)}
                      className="w-full font-extrabold text-sm text-[#162419] bg-transparent border-none p-1 focus:ring-0"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenHintId(isHintOpen ? null : item.id);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border transition cursor-pointer ${
                        isHintOpen
                          ? 'bg-[#fef3c7] text-[#78350f] border-[#fcd34d]'
                          : 'bg-[#fffbeb] hover:bg-[#fef3c7] text-[#92400e] border-[#fde68a]'
                      }`}
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>작성 힌트</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopy(item.id, item.content);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#e3f0e5] hover:bg-[#d1e6d5] text-[#2f6f44] rounded-lg text-[11px] font-bold transition cursor-pointer"
                    >
                      {copiedId === item.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === item.id ? '복사됨' : '복사'}</span>
                    </button>
                    {!item.isRequired && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteItem(item.id);
                        }}
                        className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {isHintOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="p-3.5 bg-amber-50/80 rounded-xl border border-[#fde68a] space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-amber-900">🔑 핵심 키워드 :</span>
                      {hintData.keywords.map((kw) => (
                        <span
                          key={kw}
                          className="px-2 py-0.5 bg-white text-amber-900 border border-[#fcd34d] rounded-md text-[11px] font-bold"
                        >
                          #{kw}
                        </span>
                      ))}
                    </div>
                    <div className="space-y-1.5">
                      <span className="font-extrabold text-amber-900 block">
                        💬 추천 문구 (클릭하면 본문에 바로 추가됩니다)
                      </span>
                      {hintData.samples.map((sample, sIdx) => (
                        <button
                          key={sIdx}
                          type="button"
                          onClick={() => handleAppendHint(item.id, sample)}
                          className="w-full text-left p-2 bg-white hover:bg-[#e3f0e5] text-[#162419] border border-amber-200 hover:border-[#2f6f44] rounded-lg text-[11px] transition cursor-pointer"
                        >
                          + "{sample}"
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <textarea
                  ref={(node) => {
                    if (node) textAreaRefs.current[item.id] = node;
                    else delete textAreaRefs.current[item.id];
                  }}
                  rows={5}
                  value={item.content}
                  onFocus={() => setActiveId(item.id)}
                  onChange={(e) => handleUpdateContent(item.id, e.target.value)}
                  placeholder={`${item.question} 내용을 작성하거나 우측 상단 [작성 힌트] 버튼을 눌러 키워드와 추천 문구를 받아보세요.`}
                  className="w-full p-3.5 text-xs leading-relaxed bg-[#f2f6f2] focus:bg-white rounded-xl border border-[#d7e2d8]"
                />

                <div className="flex flex-wrap justify-between items-center gap-2 text-[11px] text-[#546657] pt-1">
                  <div className="flex items-center gap-3">
                    <span>
                      공백 포함 <strong className="text-[#2f6f44]">{charWithSpace}</strong> / {item.limit}자
                    </span>
                    <span className="text-stone-300">|</span>
                    <span>
                      공백 제외 <strong className="text-[#162419]">{charWithoutSpace}</strong>자
                    </span>
                  </div>
                  {isSelected && (
                    <span className="text-[11px] font-bold text-[#2f6f44] bg-[#e3f0e5] px-2.5 py-0.5 rounded-full">
                      현재 코칭 대상 문항
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          <div className="bg-[#fbfdfb] p-5 rounded-2xl border border-dashed border-[#2f6f44] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#162419] flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#2f6f44]" /> 추가 항목 선택 (클릭 시 입력란 생성)
              </span>
              <button
                type="button"
                onClick={() => handleAddItem()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2f6f44] hover:bg-[#245735] text-white rounded-xl text-xs font-extrabold transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>직접 문항 추가</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {OPTIONAL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAddItem(preset)}
                  className="px-3 py-1.5 bg-[#e3f0e5] hover:bg-[#d1e6d5] text-[#2f6f44] border border-[#b5d9be] rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        <CoverLetterCoachSidebar
          activeItem={activeItem}
          isCoaching={isCoaching}
          coachResult={coachResult}
          onRunCoaching={handleRunCoaching}
          onLocateEdit={handleLocateEdit}
          onApplySingleEdit={handleApplySingleEdit}
          onApplyAllEdits={handleApplyAllEdits}
        />
      </div>

      <CoverLetterPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        items={items}
        candidateName={applicantName || undefined}
        targetPosition={sharedData?.targetPosition}
      />
    </div>
  );
}
