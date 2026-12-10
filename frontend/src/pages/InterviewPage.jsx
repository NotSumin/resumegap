import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Bot, BriefcaseBusiness, Check, CheckCircle2, ChevronDown, CircleHelp, Clock3, FileText, MessageCircle, Mic2, Send, Sparkles, Target, UserRound, X } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { apiRequest, apiUpload } from '../api.js';
import { QUESTION_BANK } from '../data/interviewQuestions.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

const MODES = [
  { id: 'competency', label: '직무 기술 면접', subtitle: '직무 이해와 경험을 확인해요', detail: '프로젝트·기술 선택·문제 해결 중심', icon: Target },
  { id: 'follow_up', label: '역량 갭 면접', subtitle: '요구 역량과 보완 계획을 점검해요', detail: '부족한 역량·학습·실행 계획 중심', icon: Sparkles },
  { id: 'star', label: '인성 · STAR 면접', subtitle: '경험과 행동을 깊이 살펴봐요', detail: '상황·과제·행동·결과 중심', icon: MessageCircle },
];

const STAR_LABELS = { situation: '상황', task: '과제', action: '행동', result: '결과' };

function QuestionListChatbot({ expanded, onToggle, mode, job, resume, questions, personalized = false, loading, notice }) {
  const modeLabel = MODES.find((item) => item.id === mode)?.label || MODES[0].label;
  const generalQuestions = Object.entries(QUESTION_BANK).flatMap(([modeId, prompts]) => prompts.map((prompt, index) => ({ id: `${modeId}-${index}`, prompt, category: MODES.find((item) => item.id === modeId)?.label || modeLabel })));
  const questionList = personalized && questions?.length ? questions : generalQuestions;
  const promptFor = (item) => typeof item === 'string' ? item : item.prompt;

  return <section className={`overflow-hidden rounded-2xl border shadow-sm transition-colors ${expanded ? 'border-emerald-200 bg-white' : 'border-slate-200 bg-white'}`}>
    <button type="button" onClick={onToggle} aria-expanded={expanded} className="flex w-full items-center gap-3 p-3.5 text-left transition hover:bg-emerald-50/60">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white"><Bot className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1"><b className="block text-xs font-extrabold text-slate-900">질문 전용 목록</b><small className="mt-1 block text-[10px] text-slate-500">{expanded ? '질문 도우미 접기' : 'AI 질문 도우미 열기'}</small></span>
      <ChevronDown className={`h-4 w-4 shrink-0 text-emerald-700 transition-transform ${expanded ? 'rotate-180' : ''}`} />
    </button>
    {expanded && <div className="border-t border-emerald-100 bg-[#f8fbf9] p-3.5">
      <div className="flex gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white"><Bot className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-emerald-100 bg-white p-3">
          <p className="text-[11px] font-bold text-slate-800">{personalized ? `${job.company} · ${job.title}와 선택한 이력서 기준 질문이에요.` : '세 가지 면접 유형의 질문 예시를 모았어요.'}</p>
          <p className="mt-1 text-[10px] leading-5 text-slate-500">{personalized ? '실제 연습에 사용되는 질문입니다.' : job && resume ? (loading ? '선택한 자료를 바탕으로 질문을 준비하고 있어요…' : notice || '연습 조건을 설정하면 맞춤 질문으로 바뀝니다.') : '연습 조건을 설정하면 선택한 자료에 맞춰 질문 목록이 바뀝니다.'}</p>
        </div>
      </div>
      <ol className="mt-3 max-h-[320px] space-y-2 overflow-y-auto pr-1">
        {questionList.map((item, index) => <li key={`${mode}-${item.id || index}`} className="flex gap-2.5 rounded-xl border border-slate-100 bg-white p-2.5 text-[11px] leading-5 text-slate-700"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[9px] font-extrabold text-emerald-800">{index + 1}</span><span className="min-w-0 flex-1">{item.category && <small className="mb-0.5 block text-[8px] font-bold text-emerald-700">{item.category}</small>}{promptFor(item)}</span></li>)}
      </ol>
    </div>}
  </section>;
}

function formatDate(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function suggestJobFields(text) {
  const lines = text.split(/\r?\n/).map((line) => line.replace(/\s+/g, ' ').replace(/^[-•|\s]+|[-•|\s]+$/g, '').trim()).filter(Boolean);
  const companyIndex = lines.findIndex((line) => /^(?:회사명|기업명|회사|기업)(?:\s*[:：])?$/.test(line) || /^(?:회사명|기업명|회사|기업)\s*[:：]/.test(line));
  const companyLine = companyIndex >= 0 ? lines[companyIndex] : '';
  const company = companyLine.replace(/^(?:회사명|기업명|회사|기업)\s*[:：]?\s*/, '')
    || (companyIndex >= 0 ? lines[companyIndex + 1] || '' : '')
    || lines.slice(0, 20).find((line) => /(?:\(주\)|㈜|주식회사|유한회사)/.test(line) && line.length <= 100)
    || '';
  const titleIndex = lines.findIndex((line) => /^(?:모집\s*직무|모집\s*분야|채용\s*분야|직무명|포지션)(?:\s*[:：])?$/.test(line) || /^(?:모집\s*직무|모집\s*분야|채용\s*분야|직무명|포지션)\s*[:：]/.test(line));
  const roleLine = titleIndex >= 0 ? lines[titleIndex] : '';
  let title = roleLine.replace(/^(?:모집\s*직무|모집\s*분야|채용\s*분야|직무명|포지션)\s*[:：]?\s*/, '')
    || (titleIndex >= 0 ? lines[titleIndex + 1] || '' : '')
    || lines.slice(0, 15).find((line) => line.length >= 6 && line.length <= 120 && !/GOODVIBE|INTERVIEW PREP|채용\s*공고|사람인|출처\s*:/i.test(line) && !/(?:마감|확인일|경력|학력|근무지)\s*[:：]/.test(line) && /개발자|채용|모집|엔지니어/.test(line))
    || lines.slice(0, 20).find((line) => line.length >= 4 && line.length <= 60 && line !== company && !/GOODVIBE|INTERVIEW PREP|사람인|지원자격|주요업무|복리후생|근무조건|마감일|접수기간|채용\s*공고|^회사명$|^기업명$/i.test(line))
    || '';
  title = title.split(/(?:입니다|합니다)[.!?]?\s*/)[0].trim();
  title = title.replace(/\s+채용$/, '').slice(0, 150);
  return { company: company.slice(0, 150), title };
}

async function extractJobFileText(file) {
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (extension === 'pdf') {
    const document = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const pages = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const positionedItems = [];
      for (const item of content.items) {
        const value = (item.str || '').trim();
        if (!value) continue;
        const x = item.transform?.[4] || 0;
        const y = item.transform?.[5] || 0;
        positionedItems.push({ x, y, value });
      }
      // Sort once, then group adjacent baselines. The former lines.find() scan
      // compared every text item against every existing line on dense PDFs.
      positionedItems.sort((left, right) => right.y - left.y || left.x - right.x);
      const lines = [];
      for (const item of positionedItems) {
        let line = lines[lines.length - 1];
        if (!line || Math.abs(line.y - item.y) >= 4) {
          line = { y: item.y, items: [] };
          lines.push(line);
        }
        line.items.push(item);
      }
      pages.push(lines.map((line) => line.items.map((item) => item.value).join(' ')).join('\n'));
    }
    return pages.join('\n').trim();
  }
  if (extension === 'docx') {
    const { default: mammoth } = await import('mammoth');
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return result.value.trim();
  }
  if (extension === 'txt') {
    const bytes = await file.arrayBuffer();
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes).trim();
    } catch {
      return new TextDecoder('euc-kr').decode(bytes).trim();
    }
  }
  throw new Error('PDF, DOCX, TXT 파일만 첨부할 수 있습니다.');
}

export default function InterviewPage({ user, onLogin }) {
  const [mode, setMode] = useState('competency');
  const [jobs, setJobs] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [jobId, setJobId] = useState('');
  const [resumeId, setResumeId] = useState('');
  const [listsLoading, setListsLoading] = useState(true);
  const [interview, setInterview] = useState(null);
  const [messages, setMessages] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [input, setInput] = useState('');
  const [stage, setStage] = useState('setup');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [attachedResumeBusy, setAttachedResumeBusy] = useState(false);
  const [attachedJobBusy, setAttachedJobBusy] = useState(false);
  const [jobParsingBusy, setJobParsingBusy] = useState(false);
  const [jobAttachment, setJobAttachment] = useState(null);
  const [jobCompany, setJobCompany] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [jobSourceUrl, setJobSourceUrl] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [questionPreview, setQuestionPreview] = useState(null);
  const [questionPreviewLoading, setQuestionPreviewLoading] = useState(false);
  const [questionPreviewOpen, setQuestionPreviewOpen] = useState(false);
  const scrollRef = useRef(null);
  const answerRef = useRef(null);

  const questions = interview?.questions || [];
  const currentQuestion = questions[questionIndex];
  const currentAnswer = answers.find((item) => item.question_id === currentQuestion?.id);
  const selectedMode = MODES.find((item) => item.id === mode) || MODES[0];
  const isMember = Boolean(user?.id);
  const questionPreviewKey = `${jobId}:${resumeId}:${mode}`;
  const selectedPreviewQuestions = questionPreview?.key === questionPreviewKey ? questionPreview.questions : null;
  const resume = resumes.find((item) => item.id === resumeId);
  const job = jobs.find((item) => item.id === jobId);
  const completedAnswers = useMemo(() => answers.filter((item) => item.feedback), [answers]);
  const roleCount = completedAnswers.filter((item) => item.feedback?.role_contribution_present).length;
  const resultCount = completedAnswers.filter((item) => item.feedback?.measurable_result_present).length;
  useEffect(() => {
    let active = true;
    Promise.all([apiRequest('/jobs'), apiRequest('/resumes')])
      .then(([jobRecords, resumeRecords]) => {
        if (!active) return;
        setJobs(Array.isArray(jobRecords) ? jobRecords : []);
        setResumes(Array.isArray(resumeRecords) ? resumeRecords : []);
      })
      .catch((requestError) => {
        if (active) setNotice(requestError.message || '저장된 공고와 이력서를 불러오지 못했습니다. 다시 불러와 주세요.');
      })
      .finally(() => { if (active) setListsLoading(false); });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    if (!jobId || !resumeId) return undefined;
    let active = true;
    setQuestionPreviewLoading(true);
    apiRequest('/interviews/question-preview', {
      method: 'POST',
      body: { job_id: jobId, resume_id: resumeId, mode },
    })
      .then((result) => {
        if (!active) return;
        setQuestionPreview({ key: questionPreviewKey, questions: result.questions || [], notice: result.notice || '저장한 자료로 만든 질문입니다.' });
      })
      .catch((previewError) => {
        if (!active) return;
        setQuestionPreview({ key: questionPreviewKey, questions: [], notice: `${previewError.message} 일반 질문 예시를 표시합니다.` });
      })
      .finally(() => { if (active) setQuestionPreviewLoading(false); });
    return () => { active = false; };
  }, [jobId, resumeId, mode, questionPreviewKey]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, loading]);

  useEffect(() => {
    if (stage === 'main' || stage === 'follow_up') answerRef.current?.focus();
  }, [stage]);

  const startInterview = async (nextMode = mode) => {
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const session = await apiRequest('/interviews', {
        method: 'POST',
        body: { mode: nextMode, job_id: jobId, resume_id: resumeId },
      });
      if (!session.questions?.length) throw new Error('질문을 만들지 못했습니다. 다시 시작해 주세요.');
      setMode(nextMode);
      setInterview(session);
      setAnswers([]);
      setQuestionIndex(0);
      setInput('');
      setStage('main');
      setMessages([{ sender: 'ai', text: `안녕하세요. ${job?.title || resume?.headline || '지원 직무'} 면접을 시작하겠습니다. 답변은 편하게 작성해 주세요.\n\n${session.questions[0].prompt}`, kind: 'question' }]);
    } catch (requestError) {
      setError(requestError.message || '면접을 시작하지 못했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const selectInterviewMode = (nextMode) => {
    if (nextMode === mode) return;
    if (stage === 'setup') {
      setMode(nextMode);
      return;
    }
    if (input.trim() && !window.confirm('입력 중인 답변은 아직 저장되지 않았습니다. 답변을 버리고 선택한 유형의 새 면접을 시작할까요? 이미 전송한 답변은 기존 연습 기록에 남습니다.')) return;
    void startInterview(nextMode);
  };

  const attachResumeFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setAttachedResumeBusy(true);
    setError('');
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('이력서 파일은 10MB 이하로 첨부해 주세요.');
      const extractedText = (await extractJobFileText(file)).slice(0, 20_000);
      if (!extractedText.trim()) {
        throw new Error('PDF에서 선택 가능한 글자를 찾지 못했습니다. 스캔 이미지 PDF라면 TXT나 텍스트형 PDF를 사용해 주세요.');
      }
      const formData = new FormData();
      formData.append('text', extractedText);
      const extracted = await apiUpload('/resumes/extract', formData);
      const saved = await apiRequest('/resumes', {
        method: 'POST',
        body: {
          name: file.name.replace(/\\.pdf$/i, '').slice(0, 100) || '첨부 이력서',
          headline: '',
          summary: extracted.summary || '',
          content: extracted.extracted_text || '',
          skills: extracted.skills || [],
          sections: { education: [], experience: [], projects: [], certifications: [], training: [], activities: [] },
        },
      });
      setResumes((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      setResumeId(saved.id);
      setNotice(isMember
        ? '첨부한 이력서를 회원 자료에 저장하고 면접 선택란에 추가했습니다.'
        : '첨부한 이력서를 이번 면접에서 사용할 수 있도록 임시로 불러왔습니다. 비회원 자료는 저장되지 않습니다.');
    } catch (requestError) {
      setError(requestError.message || '이력서를 첨부해 저장하지 못했습니다.');
    } finally {
      setAttachedResumeBusy(false);
    }
  };

  const saveAttachedJob = async (event) => {
    event.preventDefault();
    if (!jobCompany.trim() || !jobTitle.trim() || (!jobAttachment && !jobDescription.trim())) {
      setError('회사명, 직무명과 공고 파일 또는 공고 내용을 입력해 주세요.');
      return;
    }
    setAttachedJobBusy(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('company', jobCompany.trim());
      formData.append('title', jobTitle.trim());
      formData.append('source_url', jobSourceUrl.trim());
      formData.append('description', jobDescription.trim());
      const saved = await apiUpload('/jobs/attach', formData);
      setJobs((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      setJobId(saved.id);
      setJobAttachment(null);
      setJobCompany('');
      setJobTitle('');
      setJobSourceUrl('');
      setJobDescription('');
      setNotice(isMember
        ? '첨부한 공고를 회원 자료에 저장하고 면접 선택란에 추가했습니다.'
        : '첨부한 공고를 이번 면접에서 사용할 수 있도록 임시로 불러왔습니다. 비회원 자료는 저장되지 않습니다.');
    } catch (requestError) {
      setError(requestError.message || '공고를 첨부해 저장하지 못했습니다.');
    } finally {
      setAttachedJobBusy(false);
    }
  };

  const parseJobAttachment = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setJobAttachment(file);
    setJobParsingBusy(true);
    setError('');
    setJobCompany('');
    setJobTitle('');
    setJobSourceUrl('');
    setJobDescription('');
    setNotice('공고 파일에서 글자와 정보를 추출하고 있습니다.');
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('공고 파일은 10MB 이하로 첨부해 주세요.');
      const text = (await extractJobFileText(file)).split(/\r?\n/).map((line) => line.trim()).filter(Boolean).join('\n').slice(0, 5_000);
      if (!text) {
        throw new Error(file.name.toLowerCase().endsWith('.pdf')
          ? 'PDF에서 선택 가능한 글자를 찾지 못했습니다. 스캔 이미지 PDF라면 TXT나 DOCX로 변환하거나 공고 내용을 직접 붙여 넣어 주세요.'
          : '파일에서 읽을 수 있는 공고 내용을 찾지 못했습니다. 파일을 확인해 주세요.');
      }
      const { company, title } = suggestJobFields(text);
      setJobCompany(company);
      setJobTitle(title);
      setJobSourceUrl(text.match(/https?:\/\/[^\s<>]+/)?.[0]?.replace(/[).,;]+$/, '') || '');
      setJobDescription(text);
      const missing = [!company && '회사명', !title && '직무명'].filter(Boolean);
      setNotice(missing.length
        ? `공고 본문을 입력했습니다. ${missing.join('·')}은 자동 확인하지 못해 직접 입력해 주세요.`
        : '공고 본문과 회사명·직무명을 입력했습니다. 내용 확인 후 저장해 주세요.');
    } catch (requestError) {
      setJobAttachment(null);
      setNotice('');
      setError(requestError.message || '공고 파일을 읽지 못했습니다. PDF·DOCX·TXT 파일인지 확인해 주세요.');
    } finally {
      setJobParsingBusy(false);
    }
  };

  const saveAnswers = async (updatedAnswers) => {
    await apiRequest(`/interviews/${encodeURIComponent(interview.id)}`, {
      method: 'PATCH',
      body: { answers: updatedAnswers.map(({ question_id, answer, follow_up_answer, follow_up_prompt, feedback }) => ({ question_id, answer, follow_up_answer, follow_up_prompt: follow_up_prompt || null, feedback: feedback || null })) },
    });
    setAnswers(updatedAnswers);
  };

  const finishQuestion = async (mainAnswer, followUpAnswer, addUserMessage = true) => {
    const question = currentQuestion;
    if (!question) return;
    setLoading(true);
    setError('');
    const prior = answers.find((item) => item.question_id === question.id);
    const entry = { question_id: question.id, answer: mainAnswer || prior?.answer || '', follow_up_answer: followUpAnswer || '', follow_up_prompt: prior?.follow_up_prompt || null, feedback: null };
    try {
      let feedback;
      try {
        feedback = await apiRequest(`/interviews/${encodeURIComponent(interview.id)}/feedback`, {
          method: 'POST',
          body: { question_id: question.id, answer: entry.answer, follow_up_answer: entry.follow_up_answer },
        });
      } catch (feedbackError) {
        setNotice(`답변은 저장했지만 피드백을 불러오지 못했습니다. ${feedbackError.message || ''}`.trim());
      }
      if (feedback) entry.feedback = feedback;
      const updatedAnswers = [...answers.filter((item) => item.question_id !== question.id), entry];
      await saveAnswers(updatedAnswers);
      const nextIndex = questionIndex + 1;
      let nextQuestion = questions[nextIndex];
      if (!nextQuestion) {
        const generated = await apiRequest(`/interviews/${encodeURIComponent(interview.id)}/next-question`, { method: 'POST' });
        nextQuestion = generated.question;
        setInterview((current) => current ? { ...current, questions: [...current.questions, nextQuestion] } : current);
        if (generated.source === 'rules') setNotice(generated.notice);
      }
      const feedbackText = feedback
        ? [
          `답변 구성 · ${Object.entries(feedback.star_coverage || {}).filter(([, present]) => present).map(([key]) => STAR_LABELS[key] || key).join(' · ') || '구성 보완 권장'}`,
          `본인 역할 ${feedback.role_contribution_present ? '포함' : '구체화 권장'} · 확인 가능한 결과 ${feedback.measurable_result_present ? '포함' : '보완 권장'}`,
          ...(feedback.suggestions || []).slice(0, 4),
        ].join('\n')
        : '답변을 저장했습니다. 피드백은 잠시 후 마이페이지의 연습 기록에서 다시 확인해 주세요.';
      setMessages((current) => [
        ...current,
        ...(addUserMessage && followUpAnswer ? [{ sender: 'user', text: followUpAnswer, kind: 'answer' }] : []),
        { sender: 'ai', text: feedback ? '답변을 정리했습니다. 다음 내용을 참고해 보세요.' : '답변을 저장했습니다.', kind: 'feedback', feedback: feedbackText, notice: feedback?.notice },
        ...(nextQuestion ? [{ sender: 'ai', text: `다음 질문입니다.\n\n${nextQuestion.prompt}`, kind: 'question' }] : [{ sender: 'ai', text: '준비한 질문을 모두 마쳤습니다. 오늘 연습한 답변과 코칭을 아래에서 확인해 보세요.', kind: 'question' }]),
      ]);
      setQuestionIndex(nextIndex);
      setStage('main');
      setInput('');
    } catch (requestError) {
      setError(requestError.message || '답변을 저장하지 못했습니다. 입력한 답변은 유지했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async (event) => {
    event.preventDefault();
    const value = input.trim();
    if (!value || loading || !currentQuestion) return;
    setInput('');
    if (stage === 'main') {
      setLoading(true);
      setError('');
      let entry = { question_id: currentQuestion.id, answer: value, follow_up_answer: '', follow_up_prompt: null, feedback: null };
      try {
        const followUp = await apiRequest(`/interviews/${encodeURIComponent(interview.id)}/follow-up`, {
          method: 'POST',
          body: { question_id: currentQuestion.id, answer: value },
        });
        entry = { ...entry, follow_up_prompt: followUp.follow_up_prompt };
        const updatedAnswers = [...answers.filter((item) => item.question_id !== currentQuestion.id), entry];
        await saveAnswers(updatedAnswers);
        if (followUp.source === 'rules') setNotice(followUp.notice);
        setMessages((current) => [...current, { sender: 'user', text: value, kind: 'answer' }, { sender: 'ai', text: followUp.follow_up_prompt, kind: 'follow_up' }]);
        setStage('follow_up');
      } catch (requestError) {
        setInput(value);
        setError(requestError.message || '답변을 저장하지 못했습니다. 다시 시도해 주세요.');
      } finally {
        setLoading(false);
      }
      return;
    }
    if (stage === 'follow_up') await finishQuestion(currentAnswer?.answer || '', value);
  };

  const skipFollowUp = async () => {
    if (!currentAnswer?.answer || loading) return;
    setMessages((current) => [...current, { sender: 'ai', text: '후속 답변 없이 현재 내용으로 코칭할게요.', kind: 'system' }]);
    await finishQuestion(currentAnswer.answer, '', false);
  };

  const restart = () => {
    setStage('setup');
    setInterview(null);
    setMessages([]);
    setAnswers([]);
    setInput('');
    setError('');
    setNotice('');
    setQuestionIndex(0);
  };

  const endInterview = () => {
    setStage('complete');
    setInput('');
    setMessages((current) => [...current, { sender: 'ai', text: '면접을 종료했습니다. 지금까지의 답변과 피드백은 저장되어 마이페이지에서 다시 볼 수 있습니다.', kind: 'system' }]);
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 pb-12">
      <section className="relative overflow-hidden rounded-[28px] border border-emerald-100 bg-gradient-to-br from-[#f1fbf5] via-white to-[#f7f4ff] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full bg-emerald-100/70 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-emerald-800 shadow-sm"><Mic2 className="h-4 w-4" /> GOODVIBE · 면접 연습실</div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">실전처럼 묻고, 답변을 다듬어요</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">지원 직무에 맞춘 질문에 답하고, 꼬리 질문까지 연습한 뒤 구체적인 개선점을 확인하세요.</p>
          </div>
          {stage !== 'setup' && <div className="flex flex-wrap gap-2"><button type="button" onClick={endInterview} disabled={stage === 'complete' || loading} className="inline-flex items-center gap-2 rounded-xl border border-white bg-white/90 px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-white disabled:opacity-50">면접 종료</button></div>}
        </div>
        <div className="relative mt-6">
          <div className="mb-3">
            <h2 className="text-sm font-extrabold text-slate-800">면접 유형 선택</h2>
            <p className="mt-1 text-xs text-slate-500">원하는 유형을 고른 뒤 면접을 시작하세요. 진행 중 다른 유형을 고르면 같은 공고·이력서로 새 면접을 바로 시작합니다.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {MODES.map((item, index) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return <button key={item.id} type="button" disabled={loading} onClick={() => selectInterviewMode(item.id)} aria-pressed={active} className={`rounded-2xl border p-4 text-left transition ${active ? 'border-emerald-500 bg-white shadow-md shadow-emerald-900/5 ring-2 ring-emerald-100' : 'border-white/80 bg-white/65 hover:border-emerald-200 hover:bg-white'} disabled:cursor-default disabled:opacity-60`}>
              <div className="flex items-center justify-between"><span className={`flex h-9 w-9 items-center justify-center rounded-xl ${active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}><Icon className="h-4 w-4" /></span>{active && <Check className="h-4 w-4 text-emerald-700" />}</div>
              <p className="mt-3 text-sm font-extrabold text-slate-900">{index + 1}. {item.label}</p>
              <p className="mt-1 text-xs text-slate-600">{item.subtitle}</p>
              <p className="mt-2 text-[11px] font-medium text-slate-400">{item.detail}</p>
            </button>;
          })}
          </div>
        </div>
      </section>

      {notice && <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><CircleHelp className="mt-0.5 h-4 w-4 shrink-0" /><span>{notice}</span><button type="button" className="ml-auto" onClick={() => setNotice('')} aria-label="안내 닫기"><X className="h-4 w-4" /></button></div>}
      {error && <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"><span>{error}</span><button type="button" className="shrink-0" onClick={() => setError('')} aria-label="오류 닫기"><X className="h-4 w-4" /></button></div>}

      {stage === 'setup' && <section className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><BriefcaseBusiness className="h-5 w-5" /></span><div><h2 className="text-lg font-extrabold text-slate-900">연습 조건 설정</h2><p className="text-xs text-slate-500">{isMember ? '마이페이지에서 저장한 공고와 이력서를 선택해 면접을 시작하세요.' : '비회원은 자료를 첨부해 이번 면접에서만 사용할 수 있고, 저장하려면 로그인해야 합니다.'}</p></div></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-700"><BriefcaseBusiness className="h-4 w-4 text-emerald-700" />채용 공고</span><select value={jobId} onChange={(event) => setJobId(event.target.value)} disabled={listsLoading} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white"><option value="">채용 공고 선택</option>{jobs.map((item) => <option key={item.id} value={item.id}>{item.company} · {item.title}</option>)}</select></label>
            <label className="block"><span className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-700"><FileText className="h-4 w-4 text-emerald-700" />내 이력서</span><select value={resumeId} onChange={(event) => setResumeId(event.target.value)} disabled={listsLoading} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white"><option value="">이력서 선택</option>{resumes.map((item) => <option key={item.id} value={item.id}>{item.headline || item.name}</option>)}</select></label>
          </div>
          {!listsLoading && jobs.length === 0 && <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">{isMember ? <>저장된 공고가 없습니다. <Link to="/mypage" className="font-bold underline">마이페이지에서 공고를 등록해 주세요.</Link></> : '저장된 공고가 없습니다. 비회원은 아래에서 파일을 첨부해 이번 면접에 임시로 사용할 수 있습니다. 공고를 저장하려면 로그인해 주세요.'}</p>}
          {!isMember && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2.5"><p className="text-xs leading-5 text-emerald-900">회원은 공고와 이력서를 저장해 다음에도 선택할 수 있습니다. 비회원 자료는 저장되지 않습니다.</p><button type="button" onClick={onLogin} className="shrink-0 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800">로그인</button></div>}
          {isMember ? <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3"><p className="text-xs leading-5 text-emerald-900">공고와 이력서 추가·삭제는 마이페이지에서 관리할 수 있습니다.</p><Link to="/mypage" className="rounded-lg bg-white px-3 py-2 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">마이페이지에서 자료 관리</Link></div> : <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <section className="order-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-sm font-extrabold text-slate-800">새 이력서 PDF 첨부</h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">{isMember ? '첨부하면 기술과 본문을 읽어 회원 자료에 저장하고, 선택란에 연결합니다.' : '첨부해 이번 면접에서 사용할 수 있습니다. 비회원 자료는 저장되지 않습니다.'}</p>
              <label className="mt-3 flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-emerald-300 bg-white px-3 py-3 text-xs font-bold text-emerald-800 hover:bg-emerald-50"><FileText className="mr-2 h-4 w-4" />{attachedResumeBusy ? '이력서를 읽고 저장하는 중…' : 'PDF 이력서 선택'}<input type="file" accept=".pdf,application/pdf" className="sr-only" disabled={attachedResumeBusy} onChange={(event) => void attachResumeFile(event)} /></label>
            </section>
            <form onSubmit={(event) => void saveAttachedJob(event)} className="order-1 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-sm font-extrabold text-slate-800">{isMember ? '새 공고 첨부 또는 URL 저장' : '공고 첨부해 이번 면접에 사용'}</h3>
              <p className="text-xs leading-5 text-slate-500">PDF·DOCX·TXT를 첨부하면 본문과 확인 가능한 회사명·직무명·URL을 자동 입력합니다. {isMember ? '저장 전에 내용을 수정할 수 있습니다.' : '비회원 자료는 이번 면접에서만 사용되며 저장되지 않습니다.'}</p>
              <div className="grid grid-cols-2 gap-2"><input required value={jobCompany} onChange={(event) => setJobCompany(event.target.value)} maxLength={150} placeholder="회사명" className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs" /><input required value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} maxLength={150} placeholder="모집 직무" className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs" /></div>
              <input type="url" value={jobSourceUrl} onChange={(event) => setJobSourceUrl(event.target.value)} maxLength={2000} placeholder="공고 URL (선택)" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs" />
              <textarea value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} maxLength={5000} rows={2} placeholder="공고 내용을 붙여 넣거나 아래 파일을 첨부하세요." className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs leading-5" />
              <div className="flex flex-wrap items-center justify-between gap-2"><label className="cursor-pointer rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">{jobParsingBusy ? '공고 읽는 중…' : jobAttachment?.name || 'PDF · DOCX · TXT 첨부'}<input type="file" accept=".pdf,.docx,.txt,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" disabled={jobParsingBusy || attachedJobBusy} onChange={(event) => void parseJobAttachment(event)} /></label><button type="submit" disabled={attachedJobBusy || jobParsingBusy} className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{attachedJobBusy ? (isMember ? '공고 저장 중…' : '공고 불러오는 중…') : jobParsingBusy ? '공고 읽는 중…' : isMember ? '확인 후 저장' : '첨부해 사용'}</button></div>
            </form>
          </div>}
          <div className="mt-6 flex min-h-14 flex-wrap items-center gap-3 border-t border-slate-100 pt-5">{jobId && resumeId ? <button type="button" onClick={() => void startInterview()} disabled={loading || listsLoading} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">{loading ? '질문 준비 중…' : '면접 시작'}<ArrowRight className="h-4 w-4" /></button> : <span className="text-xs text-slate-500">공고와 이력서를 모두 선택하면 아래에 면접 시작 버튼이 나타납니다.</span>}<span className="text-xs text-slate-500">사용자가 종료할 때까지 질문이 이어지고 답변은 자동 저장됩니다.</span></div>
        </div>
        <aside className="space-y-4">
          <section className="rounded-3xl border border-slate-200 bg-[#f6f8fb] p-5 sm:p-6"><h3 className="flex items-center gap-2 font-extrabold text-slate-900"><Clock3 className="h-4 w-4 text-emerald-700" />진행 방식</h3><ol className="mt-4 space-y-4">{[['질문에 답하기', '선택한 공고와 이력서의 내용을 바탕으로 답해요.'], ['꼬리 질문 받기', '답변에 따라 역할·기술 판단·근거를 더 확인해요.'], ['계속 이어가기', '직접 면접 종료를 누를 때까지 질문과 코칭이 이어져요.']].map(([title, text], index) => <li key={title} className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-black text-emerald-700 shadow-sm">{index + 1}</span><div><p className="text-sm font-bold text-slate-800">{title}</p><p className="mt-0.5 text-xs leading-5 text-slate-500">{text}</p></div></li>)}</ol><p className="mt-5 rounded-xl bg-white p-3 text-[11px] leading-5 text-slate-500">답변을 저장하고 경험의 근거, 본인 역할, 결과를 점검합니다.</p></section>
          <QuestionListChatbot expanded={questionPreviewOpen} onToggle={() => setQuestionPreviewOpen((value) => !value)} mode={mode} job={job} resume={resume} questions={selectedPreviewQuestions} personalized={Boolean(selectedPreviewQuestions?.length)} loading={questionPreviewLoading} notice={questionPreview?.key === questionPreviewKey ? questionPreview.notice : ''} />
        </aside>
      </section>}

      {stage !== 'setup' && <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_310px]">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-white px-5 py-4 sm:px-6"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><Bot className="h-5 w-5" /></span><div><p className="text-sm font-extrabold text-slate-900">면접관</p><p className="text-xs text-slate-500">{selectedMode.label}{job ? ` · ${job.title}` : ''}</p></div></div>{stage !== 'complete' && <div className="text-right"><p className="text-xs font-bold text-slate-700">질문 {Math.min(questionIndex + 1, questions.length)} / {questions.length}</p><div className="mt-1 flex gap-1">{questions.map((item, index) => <span key={item.id} className={`h-1.5 w-7 rounded-full ${index < questionIndex ? 'bg-emerald-600' : index === questionIndex ? 'bg-emerald-300' : 'bg-slate-200'}`} />)}</div></div>}</header>
          <div ref={scrollRef} className="h-[460px] space-y-5 overflow-y-auto bg-[#f8faf9] px-4 py-5 sm:px-6" aria-live="polite">
            {messages.map((message, index) => <div key={`${message.kind}-${index}`} className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
              {message.kind === 'feedback' ? <div className="ml-2 max-w-[90%] rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm sm:max-w-[80%]"><div className="flex items-center gap-2 text-sm font-extrabold text-emerald-900"><Award className="h-4 w-4" />답변 코칭</div><div className="mt-3 space-y-2 text-sm leading-6 text-slate-700">{message.feedback.split('\n').map((line) => <p key={line} className={line.startsWith('답변 구성') ? 'font-bold text-slate-900' : ''}>{line}</p>)}</div>{message.notice && <p className="mt-3 border-t border-slate-100 pt-2 text-[11px] leading-5 text-slate-400">{message.notice}</p>}</div>
                : <div className={`flex max-w-[88%] items-end gap-2 sm:max-w-[80%] ${message.sender === 'user' ? 'flex-row-reverse' : ''}`}>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${message.sender === 'user' ? 'bg-slate-800 text-white' : 'bg-emerald-700 text-white'}`}>{message.sender === 'user' ? <UserRound className="h-4 w-4" /> : <Bot className="h-4 w-4" />}</span>
                  <div className={`rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm ${message.sender === 'user' ? 'rounded-br-md bg-emerald-700 text-white' : message.kind === 'follow_up' ? 'rounded-bl-md border border-amber-100 bg-amber-50 text-slate-800' : 'rounded-bl-md border border-slate-100 bg-white text-slate-800'}`}><p className="whitespace-pre-line">{message.text}</p>{message.kind === 'follow_up' && <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-amber-700"><MessageCircle className="h-3 w-3" />꼬리 질문</span>}</div>
                </div>}
            </div>)}
            {loading && <div className="flex items-center gap-2 text-xs font-medium text-slate-400"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />답변을 정리하고 있어요…</div>}
            {stage === 'complete' && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5"><div className="flex items-center gap-2 text-emerald-900"><CheckCircle2 className="h-5 w-5" /><h3 className="font-extrabold">연습을 마쳤어요</h3></div><p className="mt-2 text-sm leading-6 text-emerald-900/80">질문별 코칭을 다시 읽고, 답변에서 본인 역할과 확인 가능한 결과가 드러나는지 살펴보세요. 연습 기록은 마이페이지에서 확인할 수 있습니다.</p><div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={restart} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">다른 유형 선택</button><a href="/mypage" className="rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-bold text-emerald-900 hover:bg-emerald-100">저장 기록 보기</a></div></div>}
          </div>
          {stage !== 'complete' && <form onSubmit={handleSend} className="border-t border-slate-100 bg-white p-4 sm:p-5"><label htmlFor="interview-answer" className="mb-2 block text-xs font-bold text-slate-600">{stage === 'follow_up' ? '꼬리 질문 답변' : '내 답변'}</label><div className="flex items-end gap-2"><textarea id="interview-answer" ref={answerRef} rows={3} maxLength={5000} disabled={loading} value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder={stage === 'follow_up' ? '본인이 맡은 역할과 결과를 구체적으로 덧붙여 보세요. (Enter 전송 · Shift+Enter 줄바꿈)' : '답변을 입력해 주세요. 상황, 행동, 결과를 구체적으로 적으면 더 도움이 돼요. (Enter 전송 · Shift+Enter 줄바꿈)'} className="min-h-[82px] flex-1 resize-y rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white disabled:opacity-60" /><button type="submit" disabled={!input.trim() || loading} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"><Send className="h-4 w-4" /><span className="hidden sm:inline">{stage === 'follow_up' ? '답변 마치기' : '답변 전송'}</span></button></div><div className="mt-2 flex items-center justify-between text-[11px] text-slate-400"><span>{stage === 'follow_up' ? '후속 답변을 마치면 피드백과 다음 질문이 나옵니다.' : '답변을 전송하면 이어서 꼬리 질문이 나옵니다.'}</span><span>{input.length} / 5,000</span></div>{stage === 'follow_up' && <button type="button" disabled={loading} onClick={() => void skipFollowUp()} className="mt-2 text-xs font-semibold text-slate-500 underline decoration-slate-300 underline-offset-4 hover:text-slate-800 disabled:opacity-50">꼬리 질문 건너뛰고 피드백 보기</button>}</form>}
        </div>

        <aside className="space-y-4">
          <section className="rounded-3xl border border-slate-200 bg-[#f6f8fb] p-5 shadow-sm"><h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><Clock3 className="h-4 w-4 text-emerald-700" />진행 방식</h2><ol className="mt-4 space-y-4">{[['질문에 답하기', '선택한 공고와 이력서의 내용을 바탕으로 답해요.'], ['꼬리 질문 받기', '답변에 따라 역할·기술 판단·근거를 더 확인해요.'], ['계속 이어가기', '직접 면접 종료를 누를 때까지 질문과 코칭이 이어져요.']].map(([title, text], index) => <li key={title} className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-black text-emerald-700 shadow-sm">{index + 1}</span><div><p className="text-sm font-bold text-slate-800">{title}</p><p className="mt-0.5 text-xs leading-5 text-slate-500">{text}</p></div></li>)}</ol><p className="mt-5 rounded-xl bg-white p-3 text-[11px] leading-5 text-slate-500">답변을 저장하고 경험의 근거, 본인 역할, 결과를 점검합니다.</p></section>
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><BriefcaseBusiness className="h-4 w-4 text-emerald-700" />이번 연습</h2><dl className="mt-4 space-y-3 text-xs"><div><dt className="text-slate-400">면접 유형</dt><dd className="mt-1 font-bold text-slate-800">{selectedMode.label}</dd></div><div><dt className="text-slate-400">채용 공고</dt><dd className="mt-1 font-bold text-slate-800">{job ? `${job.company} · ${job.title}` : '선택 안 함'}</dd></div><div><dt className="text-slate-400">이력서</dt><dd className="mt-1 font-bold text-slate-800">{resume?.headline || resume?.name || '선택 안 함'}</dd></div>{interview?.created_at && <div><dt className="text-slate-400">시작 시간</dt><dd className="mt-1 font-bold text-slate-800">{formatDate(interview.created_at)}</dd></div>}</dl></section>
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><Award className="h-4 w-4 text-emerald-700" />답변 점검</h2><p className="mt-1 text-xs text-slate-500">연습을 마친 답변 {completedAnswers.length}개</p><div className="mt-4 space-y-3">{[[`본인 역할 명확히 하기`, roleCount, '답변에서 내가 직접 한 행동을 보여 줬나요?'], [`결과와 근거 제시하기`, resultCount, '수치나 확인 가능한 변화가 있나요?']].map(([title, count, description]) => <div key={title} className="rounded-2xl bg-slate-50 p-3"><div className="flex items-center justify-between"><p className="text-xs font-bold text-slate-800">{title}</p><span className="text-[11px] font-bold text-emerald-700">{count} / {completedAnswers.length || 0}</span></div><p className="mt-1 text-[11px] leading-5 text-slate-500">{description}</p></div>)}</div></section>
          <QuestionListChatbot expanded={questionPreviewOpen} onToggle={() => setQuestionPreviewOpen((value) => !value)} mode={mode} job={job} resume={resume} questions={questions} personalized={questions.length > 0} loading={stage === 'setup' && questionPreviewLoading} notice={questionPreview?.key === questionPreviewKey ? questionPreview.notice : ''} />
          <p className="px-1 text-[11px] leading-5 text-slate-400">합격 가능성 점수 대신 답변 내용과 근거, 본인 기여를 구체적으로 점검합니다.</p>
        </aside>
      </section>}
    </main>
  );
}
