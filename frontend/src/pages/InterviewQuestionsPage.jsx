import { useState } from 'react';
import { ArrowLeft, BookOpenCheck, ChevronRight, MessageCircleQuestion } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { QUESTION_BANK, QUESTION_MODES } from '../data/interviewQuestions.js';

export default function InterviewQuestionsPage() {
  const [searchParams] = useSearchParams();
  const requestedMode = searchParams.get('mode');
  const initialMode = QUESTION_BANK[requestedMode] ? requestedMode : 'competency';
  const [mode, setMode] = useState(initialMode);
  const selectedMode = QUESTION_MODES.find((item) => item.id === mode) || QUESTION_MODES[0];

  return <main className="mx-auto max-w-5xl space-y-6 pb-12">
    <section className="rounded-[28px] border border-emerald-100 bg-gradient-to-br from-[#f1fbf5] via-white to-[#f7f4ff] p-6 sm:p-8">
      <Link to="/interview" className="inline-flex items-center gap-2 text-xs font-bold text-emerald-800 hover:text-emerald-950"><ArrowLeft className="h-4 w-4" />면접 설정으로 돌아가기</Link>
      <div className="mt-5 flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-700 text-white"><BookOpenCheck className="h-6 w-6" /></span>
        <div><p className="text-xs font-bold tracking-wide text-emerald-800">GOODVIBE · QUESTION GUIDE</p><h1 className="mt-1 text-2xl font-black text-slate-900 sm:text-3xl">면접 질문 목록</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">자료를 저장하거나 선택하지 않아도 면접 질문 예시를 먼저 살펴볼 수 있어요. 실제 면접은 저장된 공고와 이력서를 연결한 뒤 시작합니다.</p></div>
      </div>
    </section>

    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="질문 유형">
        {QUESTION_MODES.map((item) => <button key={item.id} type="button" role="tab" aria-selected={mode === item.id} onClick={() => setMode(item.id)} className={`rounded-xl px-4 py-2.5 text-sm font-bold transition ${mode === item.id ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{item.label}</button>)}
      </div>
      <div className="mt-6 flex items-center gap-2 text-sm font-extrabold text-slate-900"><MessageCircleQuestion className="h-4 w-4 text-emerald-700" />{selectedMode.label} 질문 예시</div>
      <ol className="mt-4 space-y-3">
        {QUESTION_BANK[mode].map((question, index) => <li key={question} className="flex gap-3 rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-700"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-extrabold text-emerald-800 shadow-sm">{index + 1}</span><span>{question}</span></li>)}
      </ol>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4"><p className="text-xs leading-5 text-emerald-950">이 목록은 자료 없이도 볼 수 있는 일반 예시입니다. 저장한 공고와 이력서를 선택하면 실제 자료를 바탕으로 질문이 이어집니다.</p><Link to="/interview" className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800">면접 준비하기<ChevronRight className="h-4 w-4" /></Link></div>
    </section>
  </main>;
}
