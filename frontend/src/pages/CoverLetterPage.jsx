import { useState } from 'react';
import { Plus, Trash2, Copy, Check, UploadCloud, Star, Lightbulb, Printer } from 'lucide-react';
import { useCareer } from '../CareerContext.js';
import CoverLetterCoachSidebar from './CoverLetterCoachSidebar';
import CoverLetterPreviewModal from './CoverLetterPreviewModal';
import { OPTIONAL_PRESETS, WRITING_HINTS } from './coverLetterHints';

export default function CoverLetterPage() {
  const { sharedData, showToast } = useCareer();
  const [uploadedFile, setUploadedFile] = useState('');
  const [jobUrl, setJobUrl] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [openHintId, setOpenHintId] = useState(null);
  const [isCoaching, setIsCoaching] = useState(false);
  const [coachResult, setCoachResult] = useState(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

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

    if (extractedAnswers.length === 0) {
      if (showToast) showToast('자기소개서 시트에서 본문 내용을 찾지 못했습니다.');
      return;
    }

    setItems((prev) =>
      prev.map((item, idx) => ({
        ...item,
        content: extractedAnswers[idx] ? extractedAnswers[idx].slice(0, item.limit) : item.content,
      }))
    );
    if (showToast) showToast(`'자기소개서' 시트에서 ${extractedAnswers.length}개 문항 본문을 불러왔습니다.`);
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

  const detectPlatform = (url) => {
    if (url.includes('saramin.co.kr')) return '사람인 채용공고';
    if (url.includes('jobkorea.co.kr')) return '잡코리아 채용공고';
    if (url.includes('wanted.co.kr')) return '원티드 채용공고';
    return '기업 공식 채용공고';
  };

  const handleRunCoaching = () => {
    if (!activeItem || !activeItem.content.trim()) return;
    setIsCoaching(true);

    setTimeout(() => {
      const original = activeItem.content.trim();
      const platform = jobUrl.trim() ? detectPlatform(jobUrl.trim()) : '';
      const edits = [];

      if (original.includes('역활')) {
        edits.push({
          id: 'spell-role',
          type: 'replace',
          category: '맞춤법 교정',
          before: '역활',
          after: '역할',
          reason: '"역활"은 잘못된 표기이므로 표준어인 "역할"로 바로잡았습니다.',
          applied: false,
        });
      }
      if (original.includes('할수있습니다') || original.includes('할수있도록')) {
        const targetWord = original.includes('할수있습니다') ? '할수있습니다' : '할수있도록';
        const fixedWord = targetWord === '할수있습니다' ? '할 수 있습니다' : '할 수 있도록';
        edits.push({
          id: 'spell-space',
          type: 'replace',
          category: '띄어쓰기 교정',
          before: targetWord,
          after: fixedWord,
          reason: '의존명사 "수"는 앞말과 띄어 쓰는 것이 올바른 맞춤법입니다.',
          applied: false,
        });
      }

      edits.push({
        id: 'enhance-conclusion',
        type: 'append',
        category: platform ? '공고 직무 역량 문장 보강' : '결론부 실행력 문장 보강',
        before: '',
        after: platform
          ? `특히 ${platform}에서 요구하는 핵심 직무 역량과 철저한 데이터 검증 경험을 바탕으로 입사 후 즉각적인 현업 성과를 창출하겠습니다.`
          : '특히 현장의 문제를 데이터로 분석하고 끝까지 해결해 온 실무 역량을 바탕으로 입사 후 즉각적인 성과 창출에 기여하겠습니다.',
        reason: '추상적인 포부 대신 입사 후 현업에 바로 기여할 수 있는 구체적 실행 의지를 덧붙여 설득력을 높였습니다.',
        applied: false,
      });

      setCoachResult({
        targetId: activeItem.id,
        platform,
        recommendedFocus: {
          badge: '추천 강조 항목 : [2. 직무 경험 및 역량] ↔ 실무 문제 해결 및 수치 성과',
          reason: platform
            ? `${platform}의 핵심 자격요건과 지원자의 현장 문제 해결 및 수치화 성과(단축률·개선 사례)를 가장 먼저 연결해 강조하는 것이 유리합니다.`
            : '직무 역량 평가에서는 추상적 다짐보다 실제 현장에서 문제를 해결하고 수치로 증명한 경험 항목을 전면에 배치하는 것이 가장 효과적입니다.',
        },
        edits,
      });
      setIsCoaching(false);
    }, 450);
  };

  const handleApplySingleEdit = (targetId, edit) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== targetId) return item;
        let updated = item.content;
        if (edit.type === 'replace' && edit.before) {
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
            자소서 파일을 첨부하거나 작성 힌트를 활용해 필수 항목을 완성하고, 우측에서 공고 URL 맞춤 교정 및 출력을 진행하세요.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsPreviewOpen(true)}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#2f6f44] hover:bg-[#245735] text-white rounded-xl text-xs font-extrabold shadow-sm transition cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>자소서 미리보기 / 출력</span>
        </button>
      </div>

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
                    {uploadedFile ? `✅ 첨부된 파일: ${uploadedFile}` : '기존 자기소개서 파일 첨부하기 (.xlsx, .docx, .txt)'}
                  </p>
                  <p className="text-[11px] text-[#2f6f44] mt-0.5">
                    엑셀·워드 파일을 첨부하면 작성된 자소서 본문을 읽어 아래 항목 화면에 자동 출력합니다
                  </p>
                </div>
              </div>
              <span className="px-3.5 py-2 bg-white text-[#2f6f44] font-extrabold text-xs rounded-xl border border-[#b5d9be] shrink-0">
                파일 첨부
              </span>
            </div>
            <input type="file" accept=".xlsx,.xls,.csv,.docx,.txt" onChange={handleFileUpload} className="hidden" />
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
          jobUrl={jobUrl}
          setJobUrl={setJobUrl}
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
