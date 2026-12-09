import { useState } from 'react';
import { ArrowLeft, Award, BookOpenCheck, BriefcaseBusiness, ChevronRight, MessageCircleQuestion } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { QUESTION_BANK, QUESTION_MODES } from '../data/interviewQuestions.js';

const QUESTION_GUIDE_CONTEXT_KEY = 'goodvibe.interview.question-guide-context';

function readQuestionGuideContext() {
  if (typeof window === 'undefined') return null;
  try {
    const rawContext = window.localStorage.getItem(QUESTION_GUIDE_CONTEXT_KEY);
    if (!rawContext) return null;
    const context = JSON.parse(rawContext);
    if (Date.now() - context.savedAt < 15 * 60 * 1000) return context;
    window.localStorage.removeItem(QUESTION_GUIDE_CONTEXT_KEY);
    return null;
  } catch {
    return null;
  }
}

function formatStartedAt(value) {
  if (!value) return '면접 시작 후 표시됩니다';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '면접 시작 후 표시됩니다' : date.toLocaleString('ko-KR');
}

export default function InterviewQuestionsPage() {
  const [searchParams] = useSearchParams();
  const [context] = useState(readQuestionGuideContext);
  const fallbackMode = QUESTION_MODES.find((item) => item.id === searchParams.get('mode'))?.label || '선택 안 함';
  const completedCount = context?.completedAnswers ?? 0;

  return <main className="mx-auto max-w-7xl space-y-6 pb-12">
    <section className="rounded-[28px] border border-emerald-100 bg-gradient-to-br from-[#f1fbf5] via-white to-[#f7f4ff] p-6 sm:p-8">
      <Link to="/interview" className="inline-flex items-center gap-2 text-xs font-bold text-emerald-800 hover:text-emerald-950"><ArrowLeft className="h-4 w-4" />면접 설정으로 돌아가기</Link>
      <div className="mt-5 flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-700 text-white"><BookOpenCheck className="h-6 w-6" /></span>
        <div><p className="text-xs font-bold tracking-wide text-emerald-800">GOODVIBE · QUESTION GUIDE</p><h1 className="mt-1 text-2xl font-black text-slate-900 sm:text-3xl">면접 질문 목록</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">직무 기술·역량 갭·인성 STAR 면접의 모든 일반 질문 예시를 한곳에서 확인하세요. 연습 조건을 설정하면 선택한 자료에 맞춘 질문이 나옵니다.</p></div>
      </div>
    </section>

    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        {QUESTION_MODES.map((mode) => (
          <section key={mode.id} aria-labelledby={`questions-${mode.id}`}>
            <h2 id={`questions-${mode.id}`} className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><MessageCircleQuestion className="h-4 w-4 text-emerald-700" />{mode.label} 질문 예시</h2>
            <ol className="mt-3 space-y-3">
              {QUESTION_BANK[mode.id].map((question, index) => <li key={`${mode.id}-${question}`} className="flex gap-3 rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-700"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-extrabold text-emerald-800 shadow-sm">{index + 1}</span><span>{question}</span></li>)}
            </ol>
          </section>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4"><p className="text-xs leading-5 text-emerald-950">실제 면접 질문은 연습 조건에서 선택한 자료를 바탕으로 준비됩니다.</p><Link to="/interview" className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800">면접 준비하기<ChevronRight className="h-4 w-4" /></Link></div>
      </section>

      <aside className="space-y-4 lg:sticky lg:top-24">
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><BriefcaseBusiness className="h-4 w-4 text-emerald-700" />이번 연습</h2>
          <dl className="mt-4 space-y-3 text-xs">
            <div><dt className="text-slate-400">면접 유형</dt><dd className="mt-1 font-bold text-slate-800">{context?.mode || fallbackMode}</dd></div>
            <div><dt className="text-slate-400">채용 공고</dt><dd className="mt-1 font-bold text-slate-800">{context?.job || '연습 조건에서 선택한 공고가 표시됩니다'}</dd></div>
            <div><dt className="text-slate-400">이력서</dt><dd className="mt-1 break-words font-bold text-slate-800">{context?.resume || '연습 조건에서 선택한 이력서가 표시됩니다'}</dd></div>
            <div><dt className="text-slate-400">시작 시간</dt><dd className="mt-1 font-bold text-slate-800">{formatStartedAt(context?.startedAt)}</dd></div>
          </dl>
        </section>
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><Award className="h-4 w-4 text-emerald-700" />답변 점검</h2>
          <p className="mt-1 text-xs text-slate-500">연습을 마친 답변 {completedCount}개</p>
          <div className="mt-4 space-y-3">
            {[[`본인 역할 명확히 하기`, context?.roleCount ?? 0, '답변에서 내가 직접 한 행동을 보여 줬나요?'], [`결과와 근거 제시하기`, context?.resultCount ?? 0, '수치나 확인 가능한 변화가 있나요?']].map(([title, count, description]) => <div key={title} className="rounded-2xl bg-slate-50 p-3"><div className="flex items-center justify-between"><p className="text-xs font-bold text-slate-800">{title}</p><span className="text-[11px] font-bold text-emerald-700">{count} / {completedCount}</span></div><p className="mt-1 text-[11px] leading-5 text-slate-500">{description}</p></div>)}
          </div>
        </section>
      </aside>
    </div>
  </main>;
}
