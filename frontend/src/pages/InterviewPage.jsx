import { useEffect, useRef, useState } from 'react';
import { Send, Bot, User, RefreshCw, Award, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../api.js';

const MODES = [
  { id: 'competency', label: '직무 기술 면접', desc: '직무 역량과 프로젝트 경험을 확인합니다.' },
  { id: 'follow_up', label: '역량 갭 면접', desc: '부족한 역량의 학습과 보완 계획을 정리합니다.' },
  { id: 'star', label: '인성 · STAR 면접', desc: '상황·과제·행동·결과의 흐름으로 답변합니다.' },
];

export default function InterviewPage() {
  const [mode, setMode] = useState('competency');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [interviewId, setInterviewId] = useState('');
  const [questions, setQuestions] = useState([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const initialized = useRef(false);

  const startInterview = async (selectedMode) => {
    setLoading(true);
    setError('');
    setMessages([]);
    setAnswers([]);
    setQuestionIndex(0);
    try {
      const session = await apiRequest('/interviews', { method: 'POST', body: { mode: selectedMode } });
      setInterviewId(session.id);
      setQuestions(session.questions || []);
      if (session.questions?.length) {
        setMessages([{ sender: 'ai', text: `연습 세션을 만들었습니다. 첫 번째 질문입니다.\n\n${session.questions[0].prompt}` }]);
      } else {
        setMessages([{ sender: 'ai', text: '현재 연습 질문을 생성하지 못했습니다. 다시 시작해 주세요.' }]);
      }
    } catch (requestError) {
      setError(requestError.message || '면접 연습을 시작하지 못했습니다.');
      setMessages([{ sender: 'ai', text: '백엔드에 연결할 수 없어 면접 연습을 시작하지 못했습니다.' }]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    void startInterview(mode);
  }, [mode]);

  const handleSend = async (event) => {
    event.preventDefault();
    const answer = input.trim();
    const question = questions[questionIndex];
    if (!answer || !question || !interviewId || loading) return;
    setLoading(true);
    setError('');
    try {
      const feedback = await apiRequest(`/interviews/${encodeURIComponent(interviewId)}/feedback`, {
        method: 'POST',
        body: { question_id: question.id, answer, follow_up_answer: '' },
      });
      const nextAnswers = [...answers.filter((item) => item.question_id !== question.id), { question_id: question.id, answer, follow_up_answer: '' }];
      await apiRequest(`/interviews/${encodeURIComponent(interviewId)}`, {
        method: 'PATCH',
        body: { answers: nextAnswers },
      });
      setAnswers(nextAnswers);
      const good = feedback.job_relevance !== 'unclear' && feedback.role_contribution_present;
      const nextIndex = questionIndex + 1;
      const nextQuestion = questions[nextIndex];
      const feedbackText = [
        `답변 구성: ${Object.entries(feedback.star_coverage).filter(([, present]) => present).map(([key]) => ({ situation: '상황', task: '과제', action: '행동', result: '결과' }[key])).join(' · ') || 'STAR 근거 보완 필요'}`,
        `본인 역할: ${feedback.role_contribution_present ? '확인됨' : '구체화 필요'} · 수치 근거: ${feedback.measurable_result_present ? '포함됨' : '추가 권장'}`,
        ...feedback.suggestions,
        feedback.notice,
      ].join('\n');
      setMessages((current) => [
        ...current,
        { sender: 'user', text: answer },
        { sender: 'ai', text: nextQuestion ? `백엔드 피드백을 저장했습니다.\n\n다음 질문입니다.\n${nextQuestion.prompt}` : '준비된 질문을 모두 마쳤습니다. 피드백과 답변 기록을 저장했습니다.', grade: good ? 'pass' : 'danger', feedback: feedbackText },
      ]);
      setQuestionIndex(nextIndex);
      setInput('');
    } catch (requestError) {
      setError(requestError.message || '답변을 평가하거나 저장하지 못했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const selectMode = (selectedMode) => {
    if (selectedMode === mode && interviewId) return;
    setMode(selectedMode);
    void startInterview(selectedMode);
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">AI 실전 모의면접 스튜디오</h1>
          <p className="text-xs text-stone-500 mt-1">질문 생성, 답변 피드백, 연습 기록을 백엔드에 저장합니다. 피드백은 연습 참고용입니다.</p>
        </div>
        <button type="button" onClick={() => void startInterview(mode)} disabled={loading} className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-stone-200 hover:bg-stone-50 rounded-xl text-xs font-bold text-stone-700 disabled:opacity-60">
          <RefreshCw className="w-3.5 h-3.5" /><span>면접 처음부터 다시 시작</span>
        </button>
      </div>
      {error && <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</p>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {MODES.map((item) => <button key={item.id} type="button" onClick={() => selectMode(item.id)} className={`p-4 rounded-2xl border text-left transition ${mode === item.id ? 'bg-amber-50/80 border-amber-400 shadow-2xs' : 'bg-white border-stone-200 hover:border-stone-300'}`}>
          <p className={`text-sm font-extrabold ${mode === item.id ? 'text-amber-800' : 'text-stone-800'}`}>{item.label}</p><p className="text-xs text-stone-500 mt-1">{item.desc}</p>
        </button>)}
      </div>
      <div className="bg-white rounded-3xl border border-stone-200/90 shadow-xs overflow-hidden flex flex-col h-[520px]">
        <div className="p-4 bg-stone-50 border-b border-stone-200/80 flex items-center justify-between text-xs">
          <span className="font-bold text-stone-700 flex items-center gap-2"><Award className="w-4 h-4 text-amber-500" />현재 진행 모드: {MODES.find((item) => item.id === mode)?.label}</span>
          <span className="text-emerald-700 font-semibold">{loading ? '● 서버와 통신 중' : interviewId ? '● 백엔드 연동됨' : '● 연결 대기'}</span>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#FAF8F5]/60">
          {messages.map((message, index) => <div key={`${message.sender}-${index}`} className={`flex flex-col ${message.sender === 'user' ? 'items-end' : 'items-start'} space-y-2`}>
            <div className={`flex items-start gap-3 max-w-2xl ${message.sender === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${message.sender === 'ai' ? 'bg-amber-500 text-white' : 'bg-stone-800 text-white'}`}>{message.sender === 'ai' ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}</div>
              <div className={`p-4 rounded-2xl text-sm leading-relaxed shadow-2xs whitespace-pre-line ${message.sender === 'ai' ? 'bg-white border border-stone-200 text-stone-800 rounded-tl-none' : 'bg-amber-500 text-white rounded-tr-none'}`}>{message.text}</div>
            </div>
            {message.feedback && <div className={`ml-11 max-w-xl p-3.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2 whitespace-pre-line ${message.grade === 'danger' ? 'bg-amber-50 border-amber-200 text-amber-950' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>{message.grade === 'danger' ? <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" /> : <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}<span>{message.feedback}</span></div>}
          </div>)}
        </div>
        <form onSubmit={handleSend} className="p-4 bg-white border-t border-stone-200 flex gap-3">
          <input type="text" maxLength={5000} disabled={!interviewId || loading || questionIndex >= questions.length} value={input} onChange={(event) => setInput(event.target.value)} placeholder="질문에 대한 답변을 입력해 주세요…" className="flex-1 px-4 py-3 bg-[#FAF8F5] border border-stone-200 rounded-xl text-sm outline-none focus:border-amber-500 disabled:opacity-60" />
          <button type="submit" disabled={!interviewId || loading || !input.trim() || questionIndex >= questions.length} className="px-6 py-3 bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white font-bold rounded-xl text-sm flex items-center gap-1.5 transition"><span>{loading ? '처리 중…' : '답변 전송'}</span><Send className="w-4 h-4" /></button>
        </form>
      </div>
    </div>
  );
}
