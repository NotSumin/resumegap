<<<<<<< HEAD
import { useState } from 'react';
import { Plus, Trash2, Copy, Check, UploadCloud, Star, Lightbulb, Printer } from 'lucide-react';
import { useCareer } from '../App';
=======
import { useEffect, useState } from 'react';
import { Plus, Trash2, Copy, Check, UploadCloud, Star, Lightbulb, Printer, Save } from 'lucide-react';
import { useCareer } from '../CareerContext.js';
>>>>>>> main
import CoverLetterCoachSidebar from './CoverLetterCoachSidebar';
import CoverLetterPreviewModal from './CoverLetterPreviewModal';
import { OPTIONAL_PRESETS, WRITING_HINTS } from './coverLetterHints';
import { apiRequest } from '../api.js';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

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
  const [isSaving, setIsSaving] = useState(false);
  const [pageError, setPageError] = useState('');

  const [items, setItems] = useState([
    { id: 1, isRequired: true, question: '지원 동기', limit: 800, content: '' },
    { id: 2, isRequired: true, question: '직무 경험 및 역량', limit: 1000, content: '' },
    { id: 3, isRequired: true, question: '성장과정', limit: 800, content: '' },
  ]);

  const [activeId, setActiveId] = useState(1);
  const activeItem = items.find((item) => item.id === activeId) || items[0];

  useEffect(() => {
    let active = true;
    apiRequest('/documents')
      .then((records) => {
        if (!active) return;
        const saved = records.filter((record) => record.title.startsWith('자소서: '));
        if (!saved.length) return;
        const restored = saved.map((record, index) => ({ id: Date.now() + index, isRequired: index < 3, question: record.title.slice('자소서: '.length), limit: 20000, content: record.content }));
        setItems(restored);
        setActiveId(restored[0].id);
        setDocumentIds(Object.fromEntries(restored.map((item, index) => [item.id, saved[index].id])));
      })
      .catch((error) => { if (active) setPageError(error.message); });
    return () => { active = false; };
  }, []);

  const handleUpdateContent = (id, newText) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, content: newText } : item)));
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
    setUploadedFile(file.name);
    setIsParsing(true);

<<<<<<< HEAD
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`${API_BASE_URL}/api/cover-letter/parse`, {
        method: 'POST',
        body: formData,
      });
=======
    let extractedAnswers = [];
    if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls') || file.name.endsWith('.csv')) {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const targetSheetName =
        workbook.SheetNames.find((name) => name.includes('자기소개') || name.includes('자소서')) ||
        workbook.SheetNames[1] ||
        workbook.SheetNames[0];
      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[targetSheetName], { header: 1, defval: '' });
      rows.forEach((row) => {
        row.forEach((cell) => {
          const text = String(cell).trim();
          const isQuestionHeader =
            /^[1-9]\.\s/.test(text) || text.includes('서술하여 주십시오') || text.includes('이력서 및 자기소개서');
          if (text.length >= 50 && !isQuestionHeader) extractedAnswers.push(text);
        });
      });
    } else if (file.name.endsWith('.docx')) {
      const { default: mammoth } = await import('mammoth');
      const buffer = await file.arrayBuffer();
      const res = await mammoth.extractRawText({ arrayBuffer: buffer });
      extractedAnswers = res.value.split(/\n{2,}/).map((p) => p.trim()).filter((p) => p.length >= 30);
    } else if (file.name.endsWith('.txt')) {
      const text = await file.text();
      extractedAnswers = text.split(/\n{2,}/).map((p) => p.trim()).filter((p) => p.length >= 30);
    }
>>>>>>> main

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }

      const data = await res.json();
      const parsed = data.data || data.sections || data;

      const motivationText =
        parsed.motivation ?? parsed.Motivation ?? parsed['지원 동기'] ?? '';
      const experienceText =
        parsed.experience ?? parsed.Experience ?? parsed['직무 경험 및 역량'] ?? '';
      const growthText =
        parsed.growth ?? parsed.Growth ?? parsed['성장과정'] ?? '';

      const extraSections = normalizeExtraSections(parsed);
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
        showToast(`'${file.name}' 분석 및 문항 분류가 완료되었습니다.${extraMsg}`);
      }
    } catch (err) {
      console.error('파일 파싱 오류:', err);
      if (showToast) showToast(`파일 분석에 실패했습니다: ${err.message}`);
    } finally {
      setIsParsing(false);
      e.target.value = '';
    }
  };

  const handleAddItem = (presetTitle = '') => {
    const nextId = Date.now();
    setItems([
      ...items,
      { id: nextId, isRequired: false, question: presetTitle || '추가 문항 제목을 입력하세요', limit: 800, content: '' },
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

<<<<<<< HEAD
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

    try {
      const res = await fetch(`${API_BASE_URL}/api/cover-letter/proofread`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section_key: inferSectionKey(activeItem.question),
          section_title: activeItem.question,
          content: activeItem.content,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }

      const data = await res.json();
      const payload = data.data || data;
      const edits = normalizeEdits(payload, activeItem.content);

      setCoachResult({
        targetId: activeItem.id,
        edits,
      });

      if (edits.length === 0 && showToast) {
        showToast('추가로 수정할 제안이 없습니다.');
      }
    } catch (err) {
      console.error('맞춤법 코칭 오류:', err);
      if (showToast) showToast(`코칭 요청에 실패했습니다: ${err.message}`);
    } finally {
      setIsCoaching(false);
    }
=======
  const handleRunCoaching = async () => {
    if (!activeItem || !activeItem.content.trim()) return;
    setIsCoaching(true);
    setPageError('');
    try {
      const result = await apiRequest('/documents/coach', {
        method: 'POST',
        body: { question: activeItem.question, content: activeItem.content },
      });
      setCoachResult({ targetId: activeItem.id, edits: (result.edits || []).map((edit) => ({ ...edit, applied: false })) });
      if (!result.edits?.length) showToast?.('백엔드 검사에서 적용할 맞춤법 교정 항목을 찾지 못했습니다.');
    } catch (error) {
      setPageError(error.message || '자소서 코칭을 불러오지 못했습니다.');
    } finally {
      setIsCoaching(false);
    }
  };

  const saveDocuments = async () => {
    setIsSaving(true);
    setPageError('');
    try {
      const filled = items.filter((item) => item.question.trim() && item.content.trim());
      if (!filled.length) throw new Error('저장할 자소서 문항을 먼저 작성해 주세요.');
      const nextIds = { ...documentIds };
      for (const item of filled) {
        const id = documentIds[item.id];
        const saved = await apiRequest(id ? `/documents/${encodeURIComponent(id)}` : '/documents', {
          method: id ? 'PATCH' : 'POST',
          body: id
            ? { title: `자소서: ${item.question}`, content: item.content, revision_reason: '자소서 작성 화면에서 저장' }
            : { title: `자소서: ${item.question}`, content: item.content, original_content: item.content, revision_reason: '자소서 작성 화면에서 저장' },
        });
        nextIds[item.id] = saved.id;
      }
      setDocumentIds(nextIds);
      showToast?.('작성한 자소서를 백엔드에 저장했습니다.');
    } catch (error) {
      setPageError(error.message || '자소서를 저장하지 못했습니다.');
    } finally {
      setIsSaving(false);
    }
>>>>>>> main
  };

  const handleApplySingleEdit = (targetId, edit) => {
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
        <div className="flex gap-2"><button type="button" onClick={saveDocuments} disabled={isSaving} className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white border border-[#2f6f44] text-[#2f6f44] rounded-xl text-xs font-extrabold disabled:opacity-60"><Save className="w-4 h-4" />{isSaving ? '저장 중…' : '백엔드에 저장'}</button><button type="button" onClick={() => setIsPreviewOpen(true)} className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#2f6f44] hover:bg-[#245735] text-white rounded-xl text-xs font-extrabold shadow-sm transition cursor-pointer"><Printer className="w-4 h-4" /><span>자소서 미리보기 / 출력</span></button></div>
      </div>

      {pageError && <p role="alert" className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs">{pageError}</p>}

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
                    엑셀·워드 파일을 첨부하면 AI가 지원 동기·직무 경험·성장과정으로 분류해 자동 출력합니다
                  </p>
                </div>
              </div>
              <span className="px-3.5 py-2 bg-white text-[#2f6f44] font-extrabold text-xs rounded-xl border border-[#b5d9be] shrink-0">
                {isParsing ? '분석 중...' : '파일 첨부'}
              </span>
            </div>
            <input
              type="file"
              accept=".xlsx,.xls,.csv,.docx,.txt"
              disabled={isParsing}
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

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
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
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
                    className="p-3.5 bg-amber-50/80 rounded-xl border border-amber-200 space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-amber-900">🔑 핵심 키워드 :</span>
                      {hintData.keywords.map((kw) => (
                        <span key={kw} className="px-2 py-0.5 bg-white text-amber-900 border border-amber-300 rounded-md text-[11px] font-bold">
                          #{kw}
                        </span>
                      ))}
                    </div>
                    <div className="space-y-1.5">
                      <span className="font-extrabold text-amber-900 block">💬 추천 문구 (클릭하면 본문에 바로 추가됩니다)</span>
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
          onApplySingleEdit={handleApplySingleEdit}
          onApplyAllEdits={handleApplyAllEdits}
        />
      </div>

      <CoverLetterPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        items={items}
        candidateName={sharedData?.candidateName}
        targetPosition={sharedData?.targetPosition}
      />
    </div>
  );
}