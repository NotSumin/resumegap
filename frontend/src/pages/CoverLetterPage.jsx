import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Copy,
  Check,
  Upload,
  UploadCloud,
  Sparkles,
  Star,
  Lightbulb,
  Printer,
  Save,
  FileText,
  FolderOpen,
  X,
  Loader2,
  Download,
  User,
} from 'lucide-react';
import { useCareer } from '../App';
import CoverLetterCoachSidebar from './CoverLetterCoachSidebar';
import CoverLetterPreviewModal from './CoverLetterPreviewModal';
import NoticeDialog from '../components/NoticeDialog';
import { OPTIONAL_PRESETS, WRITING_HINTS } from './coverLetterHints';
import { apiRequest, apiUpload } from '../api.js';

const createCoverLetterGroupId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const groupCoverLetters = (documents) => {
  const groups = new Map();
  for (const document of documents) { // ← 여기나 아래 줄에 documentIds라고 오타 난 부분을 documents로 수정
    const key = document.cover_letter_group_id
      ? `group:${document.cover_letter_group_id}`
      : document.cover_letter_title
        ? `title:${document.cover_letter_title}`
        : `document:${document.id}`;
    if (!groups.has(key)) groups.set(key, { key, title: '', documents: [] });
    const group = groups.get(key);
    group.documents.push(document);
    if (!group.title) {
      group.title = document.cover_letter_title
        || String(document.title || '').replace(/^(?:자소서|자기소개서)[:：]\s*/, '').trim();
    }
  }
  return [...groups.values()]
    .map((group) => ({
      ...group,
      savedAt: group.documents.reduce((latest, document) => {
        const stamp = document.updated_at || document.created_at || '';
        return stamp > latest ? stamp : latest;
      }, ''),
    }))
    .sort((left, right) => String(right.savedAt).localeCompare(String(left.savedAt)));
};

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
  const { user, sharedData, showToast } = useCareer();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedGroupId = searchParams.get('groupId') || '';
  const requestedDocumentId = searchParams.get('documentId') || '';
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
  const [coverLetterGroupId, setCoverLetterGroupId] = useState(() => createCoverLetterGroupId());
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingSavedGroup, setIsLoadingSavedGroup] = useState(false);
  const [pageError, setPageError] = useState('');
  const [savedCoverLetters, setSavedCoverLetters] = useState([]);
  const [isLoadOpen, setIsLoadOpen] = useState(false);
  const [dialog, setDialog] = useState(null);
  const openAlert = (message) => setDialog({ message });
  const textAreaRefs = useRef({});

  const loadSavedCoverLetters = useCallback(async () => {
    try {
      const response = await apiRequest('/documents');
      const list = Array.isArray(response)
        ? response
        : Array.isArray(response?.documents)
          ? response.documents
          : Array.isArray(response?.items)
            ? response.items
            : Array.isArray(response?.data)
              ? response.data
              : [];

      const grouped = groupCoverLetters(list);
      setSavedCoverLetters(grouped);
    } catch (error) {
      console.error('자소서 목록 불러오기 실패:', error);
      setSavedCoverLetters([]);
    }
  }, []);

  useEffect(() => {
    void loadSavedCoverLetters();
  }, [loadSavedCoverLetters]);

  const applicantName = coverLetterName.trim() || sharedData?.candidateName || '';

  useEffect(() => {
    if (!requestedGroupId && !requestedDocumentId) return undefined;
    let active = true;
    setIsLoadingSavedGroup(true);
    apiRequest('/documents').then((response) => {
      const list = Array.isArray(response)
        ? response
        : response?.documents || response?.items || response?.data || [];
      const selected = list.filter((document) => requestedGroupId
        ? document.cover_letter_group_id === requestedGroupId
        : document.id === requestedDocumentId);
      const loadedItems = selected.map((document) => {
        const question = String(document.title || '').replace(/^(?:자소서|자기소개서)[:：]\s*/, '').trim() || '자기소개서 문항';
        return {
          id: document.id,
          isRequired: ['지원 동기', '직무 경험 및 역량', '성장과정'].includes(question),
          question,
          limit: 20_000,
          content: document.content || '',
        };
      });
      if (!active) return;
      setItems(loadedItems);
      setActiveId(loadedItems[0].id);
      setDocumentIds(Object.fromEntries(selected.map((document) => [document.id, document.id])));
      setCoverLetterGroupId(requestedGroupId || selected[0].cover_letter_group_id || createCoverLetterGroupId());
      setCoverLetterTitle(selected[0].cover_letter_title || String(selected[0].title || '').replace(/^(?:자소서|자기소개서)[:：]\s*/, '').trim());
      setPageError('');
    }).catch((error) => {
      if (active) setPageError(error.message || '저장된 자기소개서를 불러오지 못했습니다.');
    }).finally(() => {
      if (active) setIsLoadingSavedGroup(false);
    });
    return () => { active = false; };
  }, [requestedGroupId, requestedDocumentId]);

  const [items, setItems] = useState([
    { id: 1, isRequired: true, question: '지원 동기', limit: 800, content: '' },
    { id: 2, isRequired: true, question: '직무 경험 및 역량', limit: 1000, content: '' },
    { id: 3, isRequired: true, question: '성장과정', limit: 800, content: '' },
  ]);

  const [activeId, setActiveId] = useState(1);
  const activeItem = items.find((item) => item.id === activeId) || items[0];

  const handleOpenSavedModal = async () => {
    if (!user) {
      openAlert('회원 전용 기능입니다. 로그인 후 이용해 주세요.');
      return;
    }
    await loadSavedCoverLetters();
    setIsLoadOpen(true);
  };

  const handleSelectCoverLetter = (group) => {
    const loadedItems = group.documents.map((document) => {
      const question = String(document.title || '').replace(/^(?:자소서|자기소개서)[:：]\s*/, '').trim() || '자기소개서 문항';
      return {
        id: document.id,
        isRequired: ['지원 동기', '직무 경험 및 역량', '성장과정'].includes(question),
        question,
        limit: 20_000,
        content: document.content || '',
      };
    });
    if (!loadedItems.length) return;
    const firstGrouped = group.documents.find((document) => document.cover_letter_group_id);
    setItems(loadedItems);
    setActiveId(loadedItems[0].id);
    setDocumentIds(Object.fromEntries(group.documents.map((document) => [document.id, document.id])));
    setCoverLetterGroupId(firstGrouped?.cover_letter_group_id || createCoverLetterGroupId());
    setCoverLetterTitle(group.title || firstGrouped?.cover_letter_title || '');
    setCoachResult(null);
    setPageError('');
    setUploadedFile('');
    if (requestedGroupId || requestedDocumentId) setSearchParams({}, { replace: true });
    setIsLoadOpen(false);
    showToast?.(`'${group.title || '자기소개서'}' 자소서를 불러왔습니다. 저장하면 덮어씁니다.`);
  };
  const handleDeleteCoverLetterGroup = (e, group) => {
    e.stopPropagation();
    setDialog({
      message: `'${group.title || '제목 없는 자기소개서'}' 자소서를 삭제하시겠습니까?`,
      onConfirm: async () => {
        try {
          for (const doc of group.documents) {
            await apiRequest(`/documents/${encodeURIComponent(doc.id)}`, {
              method: 'DELETE',
            });
          }

          const deletedIds = new Set(group.documents.map((doc) => doc.id));
          if (Object.values(documentIds).some((id) => deletedIds.has(id))) {
            setDocumentIds({});
            setCoverLetterGroupId(createCoverLetterGroupId());
          }

          await loadSavedCoverLetters();
          openAlert('삭제되었습니다.');
        } catch (error) {
          openAlert(error?.message || '자소서 삭제 중 오류가 발생했습니다.');
        }
      },
    });
  };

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
      formData.append('use_ai', 'true');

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
      }
      const uploadedCompany = String(parsed.company_name ?? parsed.companyName ?? '').trim();
      const uploadedPosition = String(parsed.position_name ?? parsed.positionName ?? parsed.target_position ?? '').trim();
      const suggestedTitle = String(parsed.suggested_title ?? parsed.suggestedTitle ?? '').trim()
        || (uploadedCompany && uploadedPosition
          ? `${uploadedCompany} ${uploadedPosition} 자기소개서`
          : uploadedCompany
            ? `${uploadedCompany} 자기소개서`
            : uploadedPosition
              ? `${uploadedPosition} 자기소개서`
              : '');
      if (suggestedTitle) {
        setCoverLetterTitle(suggestedTitle.slice(0, 200));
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
  const handleDownloadLocal = async () => {
    const filled = items.filter((item) => item.question.trim() || item.content.trim());
    if (!filled.length || filled.every((item) => !item.content.trim())) {
      openAlert('저장할 자소서 내용을 먼저 작성해 주세요.');
      return;
    }

    const escapeHtml = (str = '') =>
      String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const docTitle = coverLetterTitle.trim() || sharedData?.targetCompany?.trim() || '자기소개서';
    const positionLabel = sharedData?.targetPosition?.trim() || '미입력';

    const sectionsHtml = items
      .map((item, idx) => {
        const contentText = item.content.trim();
        const charCount = item.content.length;
        const formattedContent = contentText
          ? escapeHtml(contentText).replace(/\n/g, '<br/>')
          : '<span style="color:#78716c;">작성된 내용이 없습니다.</span>';

        return `
          <table style="width:100%; border-collapse:collapse; margin-bottom:18px; border:1px solid #d6d3d1;">
            <tr>
              <td style="background-color:#f5f5f4; padding:10px 16px; border-bottom:1px solid #e7e5e4; font-size:13px; font-weight:bold; color:#1c1917;">
                ${idx + 1}. ${escapeHtml(item.question)}
              </td>
              <td style="background-color:#f5f5f4; padding:10px 16px; border-bottom:1px solid #e7e5e4; font-size:12px; color:#78716c; text-align:right; width:80px;">
                (${charCount}자)
              </td>
            </tr>
            <tr>
              <td colspan="2" style="padding:18px 16px; font-size:13px; line-height:1.75; color:#292524; background-color:#ffffff;">
                ${formattedContent}
              </td>
            </tr>
          </table>
        `;
      })
      .join('');

    const htmlDocument = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:w="urn:schemas-microsoft-com:office:word"
            xmlns="http://w3.org">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(docTitle)}</title>
        <style>
          @page { size: A4; margin: 20mm; }
          body { font-family: 'Malgun Gothic', '맑은 고딕', sans-serif; color: #162419; }
        </style>
      </head>
      <body>
        <div style="margin-bottom:20px;">
          <span style="display:inline-block; background-color:#e3f0e5; color:#2f6f44; font-size:11px; font-weight:bold; padding:4px 10px;">
            지원 직무 : ${escapeHtml(positionLabel)}
          </span>
          ${
            applicantName
              ? `<span style="display:inline-block; margin-left:8px; font-size:12px; color:#546657; font-weight:bold;">지원자 : ${escapeHtml(applicantName)}</span>`
              : ''
          }
          <h1 style="font-size:24px; font-weight:900; letter-spacing:8px; margin:12px 0 16px 0; color:#162419;">
            자기소개서
          </h1>
          <hr style="border:none; border-top:2px solid #162419; margin:0;" />
        </div>
        ${sectionsHtml}
      </body>
      </html>
    `;

    const blob = new Blob([`\uFEFF${htmlDocument}`], {
      type: 'application/msword;charset=utf-8;',
    });
    const safeFileName = `${docTitle.replace(/[\\/:*?"<>|]/g, '_')}_자기소개서.doc`;

    // 다른 이름으로 저장 (폴더 및 파일명 지정) 창 열기
    if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
      try {
        const fileHandle = await window.showSaveFilePicker({
          suggestedName: safeFileName,
          types: [
            {
              description: 'Word 문서 (.doc)',
              accept: {
                'application/msword': ['.doc'],
              },
            },
          ],
        });
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();
        showToast?.('지정한 폴더에 자기소개서 파일(.doc)을 저장했습니다.');
        return;
      } catch (err) {
        // 사용자가 저장 창에서 '취소'를 누른 경우 조용히 종료
        if (err?.name === 'AbortError') return;
        console.warn('showSaveFilePicker 실패, 기본 다운로드로 전환합니다:', err);
      }
    }

    // 미지원 브라우저용 기본 다운로드
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast?.('자기소개서 파일(.doc)을 저장했습니다.');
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

  const saveDocuments = async () => {
    if (!user) {
      openAlert('회원 전용 기능입니다. 로그인 후 이용해 주세요.');
      return;
    }

    const filled = items.filter((item) => item.question.trim() && item.content.trim());
    if (!filled.length) {
      openAlert('저장할 자소서 문항을 먼저 작성해 주세요.');
      return;
    }

    const trimmedCoverLetterTitle =
      coverLetterTitle.trim() || sharedData?.targetCompany?.trim() || '';
    if (!trimmedCoverLetterTitle) {
      openAlert('자기소개서 제목에 기업명을 입력해 주세요.');
      return;
    }

    // 중복 자소서 검사 (제목 + 모든 문항 제목·내용 정규화 비교)
    const normalizeStr = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    const currentSnapshot = JSON.stringify({
      title: normalizeStr(trimmedCoverLetterTitle),
      items: filled.map((item) => ({
        question: normalizeStr(item.question),
        content: normalizeStr(item.content),
      })),
    });

    const isDuplicate = savedCoverLetters.some((group) => {
      const groupSnapshot = JSON.stringify({
        title: normalizeStr(group.title),
        items: group.documents
          .filter((doc) => String(doc.content || '').trim())
          .map((doc) => ({
            question: normalizeStr(
              String(doc.title || '').replace(/^(?:자소서|자기소개서)[:：]\s*/, '')
            ),
            content: normalizeStr(doc.content),
          })),
      });
      return groupSnapshot === currentSnapshot;
    });

    if (isDuplicate) {
      openAlert('이미 동일한 내용의 자기소개서가 저장되어 있습니다. 제목이나 내용을 수정한 후 저장해 주세요.');
      return;
    }

    setIsSaving(true);
    setPageError('');
    try {
      // 덮어쓰기 대신 매번 새로운 그룹 ID와 새 문서(POST)로 저장
      const newGroupId = createCoverLetterGroupId();
      const nextIds = {};

      for (const item of filled) {
        const saved = await apiRequest('/documents', {
          method: 'POST',
          body: {
            title: `자소서: ${item.question}`,
            content: item.content,
            original_content: item.content,
            revision_reason: '자소서 작성 화면에서 저장',
            cover_letter_title: trimmedCoverLetterTitle,
            cover_letter_group_id: newGroupId,
          },
        });
        nextIds[item.id] = saved.id;
      }

      setCoverLetterGroupId(newGroupId);
      setDocumentIds(nextIds);
      await loadSavedCoverLetters();
      openAlert('저장되었습니다.');
    } catch (error) {
      openAlert(error.message || '자소서를 저장하지 못했습니다.');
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
      {isParsing && (
        <div role="status" aria-live="polite" aria-label="자기소개서 파일 분석 중" className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs print:hidden">
          <div className="w-full max-w-sm space-y-4 rounded-3xl border border-[#b5d9be] bg-[#fbfdfb] p-7 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e3f0e5] text-[#2f6f44]"><UploadCloud className="h-7 w-7" /></div>
            <div className="space-y-1.5"><h2 className="text-base font-black text-[#162419]">자기소개서 파일을 분석하고 있습니다</h2><p className="text-xs leading-5 text-[#546657]">{uploadedFile}에서 문항과 내용을 찾아 정리하고 있어요.</p></div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e3f0e5]"><div className="h-full w-2/3 animate-pulse rounded-full bg-[#2f6f44]" /></div>
          </div>
        </div>
      )}
      <div className="space-y-2.5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold text-[#162419]">자소서 · 맞춤법 코칭</h1>

          <button
            type="button"
            onClick={() => setIsPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#2f6f44] hover:bg-[#245735] text-white rounded-xl text-xs font-extrabold shadow-sm transition cursor-pointer shrink-0"
          >
            <Printer className="w-4 h-4" />
            <span>인쇄하기</span>
          </button>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <p className="text-xs text-[#546657]">
            자소서 파일을 첨부하거나 작성 힌트를 활용해 필수 항목을 완성하고, 우측에서 일반 맞춤법·문장 교정 및 출력을 진행하세요.
          </p>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center bg-white border border-[#b5d9be] rounded-xl p-1 2xl:fixed 2xl:top-40 2xl:right-2 min-[1650px]:right-auto min-[1650px]:left-[calc(50%+39.5rem)] 2xl:z-30 2xl:w-48 2xl:flex-col 2xl:items-stretch 2xl:gap-1.5 2xl:bg-[#fbfdfb] 2xl:border-[#d7e2d8] 2xl:p-2.5 2xl:rounded-2xl 2xl:shadow-xs">
              <div className="hidden 2xl:flex items-center justify-between gap-2 px-1.5 py-1 text-xs">
                <span className="inline-flex items-center gap-1.5 min-w-0 font-extrabold text-[#162419]">
                  <User className="w-3.5 h-3.5 text-[#2f6f44] shrink-0" />
                  <span className="whitespace-normal break-words">{user ? `${user.name}님` : '회원 전용'}</span>
                </span>
                <span className="text-[11px] font-bold text-[#2f6f44] shrink-0">
                  {user ? '연동' : '비로그인'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleOpenSavedModal}
                disabled={isLoadingSavedGroup}
                className="inline-flex items-center justify-start gap-2 px-3 py-1.5 2xl:py-2.5 bg-transparent 2xl:bg-white hover:bg-[#e3f0e5] text-[#162419] 2xl:border 2xl:border-[#d7e2d8] rounded-lg 2xl:rounded-xl text-xs font-extrabold transition disabled:opacity-60 cursor-pointer"
              >
                <FolderOpen className="w-4 h-4 text-[#2f6f44] shrink-0" />
                <span>
                  {isLoadingSavedGroup
                    ? '불러오는 중…'
                    : `내 자소서 보관함 (${savedCoverLetters.length})`}
                </span>
              </button>

              <span className="w-px h-4 bg-[#d7e2d8] mx-0.5 2xl:hidden" aria-hidden="true" />

              <button
                type="button"
                onClick={saveDocuments}
                disabled={isSaving}
                className="inline-flex items-center justify-start gap-2 px-3 py-1.5 2xl:py-2.5 bg-[#f2f8f3] hover:bg-[#e3f0e5] text-[#2f6f44] 2xl:border 2xl:border-[#b5d9be] rounded-lg 2xl:rounded-xl text-xs font-extrabold transition disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4 shrink-0" />
                <span>{isSaving ? '저장 중…' : '현재 자소서 보관하기'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadLocal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-[#e3f0e5] text-[#162419] border border-[#b5d9be] rounded-xl text-xs font-extrabold transition cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#2f6f44]" />
              <span>내 컴퓨터에 저장</span>
            </button>
          </div>
        </div>
      </div>
      {!user?.id && <p className="-mt-4 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-xs leading-5 text-emerald-900">비회원 자소서는 이 브라우저의 임시 보관함에 저장됩니다. 24시간 이상 이용하지 않거나 백엔드 서버가 재시작되면 사라질 수 있으니, 계속 보관하려면 로그인해 주세요.</p>}

      {pageError && (
        <p role="alert" className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs">
          {pageError}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 print:hidden">
        <label className="lg:col-span-6 bg-[#e3f0e5] hover:bg-[#d5e8d8] rounded-2xl border-2 border-dashed border-[#2f6f44] p-4 flex flex-col justify-between gap-2.5 cursor-pointer transition">
          <div>
            <p className="text-xs font-black text-[#162419]">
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
          <span className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-[#f2f8f3] text-[#2f6f44] border border-[#b5d9be] rounded-xl text-xs font-extrabold transition">
            <Upload className="w-3.5 h-3.5 text-[#2f6f44]" />
            <span>{isParsing ? '파일 읽는 중...' : '파일 첨부'}</span>
          </span>
          <input
            type="file"
            accept=".xlsx,.docx,.txt"
            disabled={isParsing}
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>

        <div className="lg:col-span-6 bg-[#162419] text-white rounded-2xl border border-[#2f6f44] ring-2 ring-[#2f6f44]/20 shadow-md p-4 flex flex-col justify-between gap-2.5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#f7d21e]" />
                <span>AI 맞춤법 · 문장 코치</span>
              </p>
              <span className="text-[11px] font-bold text-[#9be0b0] whitespace-normal break-words max-w-[50%]">
                대상: {activeItem?.question}
              </span>
            </div>
            <p className="text-[11px] text-stone-300 mt-0.5">
              선택한 문항의 맞춤법·띄어쓰기·문장 표현을 점검하고 원하는 부분만 골라 반영하세요
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunCoaching}
            disabled={isCoaching || !activeItem?.content.trim()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-[#2f6f44] hover:bg-[#3a8553] disabled:opacity-50 text-white rounded-xl text-xs font-extrabold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#f7d21e]" />
            <span>{isCoaching ? '맞춤법 및 문장 분석 중...' : '선택 문항 맞춤법 · 문장 다듬기 실행'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start print:hidden">
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-[#fbfdfb] rounded-2xl border border-[#d7e2d8] hover:border-[#b5d9be] transition p-5">
            <div className="flex flex-col gap-3.5">
              <div className="flex min-w-0 flex-1 flex-col gap-3.5">
                <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#162419] flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#2f6f44]" /> 자기소개서 제목
                  </span>
                </div>
                <p className="text-[10px] leading-4 text-[#718174]">현재 작성 중인 문항은 유지되고, 이전에 저장한 지원서도 그대로 남습니다. 기업명을 바꾸고 저장하면 별도 지원서로 보관됩니다.</p>
                <input
                  type="text"
                  value={coverLetterTitle}
                  onChange={(e) => setCoverLetterTitle(e.target.value)}
                  placeholder="기업명을 입력하세요"
                  className="w-full px-3.5 py-2.5 text-xs bg-[#f2f6f2] focus:bg-white rounded-xl border border-[#d7e2d8]"
                />
              </div>
            </div>
          </div>

          {items.map((item, idx) => {
            const isSelected = item.id === activeItem?.id;
            const charWithSpace = item.content.length;
            const charWithoutSpace = item.content.replace(/\s+/g, '').length;
            const hints = WRITING_HINTS[inferSectionKey(item.question)] || WRITING_HINTS.custom || [];
            const isHintOpen = openHintId === item.id;

            return (
              <div
                key={item.id}
                onClick={() => setActiveId(item.id)}
                className={`bg-[#fbfdfb] rounded-2xl border transition p-5 space-y-3.5 ${
                  isSelected
                    ? 'border-[#2f6f44] ring-2 ring-[#2f6f44]/15'
                    : 'border-[#d7e2d8] hover:border-[#b5d9be]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    {item.isRequired && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#2f6f44] text-white rounded-md text-[10px] font-black shrink-0">
                        <Star className="w-2.5 h-2.5 fill-current" /> 필수
                      </span>
                    )}
                    <span className="text-xs font-black text-[#2f6f44] shrink-0">{idx + 1}.</span>
                    <input
                      type="text"
                      value={item.question}
                      onChange={(e) => handleUpdateQuestion(item.id, e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-1 text-xs font-extrabold text-[#162419] bg-[#f2f6f2] focus:bg-white rounded-lg border border-[#d7e2d8]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenHintId(isHintOpen ? null : item.id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-[11px] font-bold transition cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                      <span>작성 힌트</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopy(item.id, item.content);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#f2f6f2] hover:bg-[#e3f0e5] text-[#162419] border border-[#d7e2d8] rounded-lg text-[11px] font-bold transition cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#2f6f44]" />
                          <span>복사됨</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#546657]" />
                          <span>복사</span>
                        </>
                      )}
                    </button>

                    {!item.isRequired && items.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteItem(item.id);
                        }}
                        className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg transition cursor-pointer"
                        title="문항 삭제"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {isHintOpen && hints.length > 0 && (
                  <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl space-y-2">
                    <p className="text-[11px] font-extrabold text-amber-900">
                      💡 클릭하면 본문 끝에 추천 문구가 바로 추가됩니다
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {hints.map((sentence, hIdx) => (
                        <button
                          key={hIdx}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAppendHint(item.id, sentence);
                          }}
                          className="text-left text-[11px] px-2.5 py-1.5 bg-white hover:bg-amber-100 text-stone-700 border border-amber-200 rounded-lg transition cursor-pointer"
                        >
                          + {sentence}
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
          coachResult={coachResult}
          onLocateEdit={handleLocateEdit}
          onApplySingleEdit={handleApplySingleEdit}
          onApplyAllEdits={handleApplyAllEdits}
        />
      </div>

      <CoverLetterPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        items={items}
        targetPosition={sharedData?.targetPosition}
      />

      {/* 자소서 파일 분석 중 팝업창 */}
      {isParsing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-live="polite"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
        >
          <div className="bg-[#fbfdfb] w-full max-w-sm rounded-3xl border border-[#d7e2d8] shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#e3f0e5] text-[#2f6f44] flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-black text-[#162419]">자기소개서 파일 분석 중...</h3>
              <p className="text-xs text-[#546657] leading-relaxed">
                첨부한 문서를 읽고 지원 동기·직무 경험·성장과정 항목으로 자동 분류하고 있습니다.
              </p>
              {uploadedFile && (
                <p className="text-[11px] font-bold text-[#2f6f44] bg-[#e3f0e5] px-3 py-1.5 rounded-xl whitespace-normal break-words">
                  {uploadedFile}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {isLoadOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-[#fbfdfb] w-full max-w-lg rounded-3xl border border-[#d7e2d8] shadow-2xl overflow-hidden">
            <div className="bg-[#162419] p-5 text-white flex justify-between items-center">
              <h3 className="text-sm font-black flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-[#8fd19e]" />
                <span>자소서 보관함 (회원전용)</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsLoadOpen(false)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-2.5">
              <p className="text-xs font-black text-[#162419]">
                저장된 내 자소서 ({savedCoverLetters.length})
              </p>
              <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
                {savedCoverLetters.length === 0 ? (
                  <p className="text-center text-xs text-[#546657] py-10">
                    저장된 자소서가 없습니다. &apos;현재 자소서 보관하기&apos; 버튼으로 자소서를 저장해 보세요.
                  </p>
                ) : (
                  savedCoverLetters.map((group) => (
                    <div
                      key={group.key}
                      onClick={() => handleSelectCoverLetter(group)}
                      className="p-4 bg-[#f2f6f2] hover:bg-[#e3f0e5] rounded-2xl border border-[#d7e2d8] flex justify-between items-center cursor-pointer transition"
                    >
                      <div className="flex-1 min-w-0">
<p className="text-sm font-black text-[#162419] whitespace-normal break-words" title={group.title || '제목 없는 자기소개서'}>
  {group.title || '제목 없는 자기소개서'}
</p>
                        <p className="text-xs text-[#546657] mt-0.5 whitespace-normal break-words">
                          {group.documents.length}개 문항
                          {group.savedAt ? ` · ${new Date(group.savedAt).toLocaleDateString('ko-KR')}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-extrabold text-[#2f6f44] bg-white px-2.5 py-1 rounded-lg border border-[#b5d9be]">
                          불러오기
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteCoverLetterGroup(e, group)}
                          className="p-2 text-rose-500 hover:bg-rose-100 rounded-xl cursor-pointer transition"
                          title="자소서 삭제"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <NoticeDialog dialog={dialog} onClose={() => setDialog(null)} />
    </div>
  );
}