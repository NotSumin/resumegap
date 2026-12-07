import { useState } from 'react';
import { SpellCheck, Sparkles, Check, Copy, UploadCloud } from 'lucide-react';

export default function CoverLetterPage() {
  const [uploadedFile, setUploadedFile] = useState('');
  const [question, setQuestion] = useState(
    '1. 지원 직무와 관련된 핵심 프로젝트 경험과 문제 해결 과정을 기술해 주세요. (800자 이내)'
  );
  const [draft, setDraft] = useState(
    '저는 대학교 졸업 프로젝트로 RAG 챗봇을 개발햇습니다. 처음에는 PDF 문서를 검색할때 응답 속도가 너무 느려서 사용자들이 불편함을 겪엇습니다. 이를 해결하기 위해 청크 사이즈를 줄이고 비동기 처리를 도입하여 속도를 많이 개선할수 있었습니다.'
  );
  const [spellChecked, setSpellChecked] = useState(null);
  const [aiPolished, setAiPolished] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFile(file.name);
    if (file.name.endsWith('.txt')) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setDraft(String(ev.target?.result || ''));
      };
      reader.readAsText(file);
    }
  };

  const runSpellCheck = () => {
    setSpellChecked({
      fixedText:
        '저는 대학교 졸업 프로젝트로 RAG 챗봇을 개발했습니다. 처음에는 PDF 문서를 검색할 때 응답 속도가 너무 느려서 사용자들이 불편함을 겪었습니다. 이를 해결하기 위해 청크 사이즈를 줄이고 비동기 처리를 도입하여 속도를 많이 개선할 수 있었습니다.',
      corrections: [
        { wrong: '개발햇습니다', right: '개발했습니다', reason: '과거 시제 선어말어미 "-었-" 표기 오류' },
        { wrong: '검색할때', right: '검색할 때', reason: '의존 명사 "때" 앞 띄어쓰기 오류' },
        { wrong: '겪엇습니다', right: '겪었습니다', reason: '받침 "ㅆ" 맞춤법 오류' },
        { wrong: '개선할수', right: '개선할 수', reason: '의존 명사 "수" 띄어쓰기 오류' },
      ],
    });
  };

  const runAiPolish = () => {
    setAiPolished(
      '[데이터 청크 최적화와 비동기 아키텍처로 검색 응답 속도 42% 단축]\n졸업 프로젝트로 사내 문서 기반 RAG 챗봇을 구축하며 대용량 PDF 검색 시 평균 4.5초의 응답 지연 문제를 마주했습니다. 원인 분석 후 문서 청크 크기를 1,000자에서 500자로 세분화하고 FastAPI 비동기 파이프라인을 적용한 결과, 응답 속도를 2.6초로 42% 단축하며 사용자 경험을 크게 개선했습니다.'
    );
  };

  return (
    <div className="space-y-6 pb-12">
      <div>
        <h1 className="text-2xl font-extrabold text-stone-900">자기소개서 작성 · AI 맞춤법 & 문장 코칭</h1>
        <p className="text-xs text-stone-500 mt-1">
          자소서 파일을 업로드하거나 초안을 입력해 오탈자 검사와 문장 윤문을 받아보세요.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white p-6 rounded-2xl border border-stone-200/90 shadow-xs space-y-4">
          <label className="border-2 border-dashed border-amber-200 hover:border-amber-400 bg-amber-50/40 rounded-xl p-4 flex items-center gap-3 cursor-pointer transition">
            <UploadCloud className="w-6 h-6 text-amber-500 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-stone-800 truncate">
                {uploadedFile ? `불러온 자소서 파일: ${uploadedFile}` : '기존 자기소개서 파일 업로드 (.pdf, .docx, .txt)'}
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">파일을 선택하면 아래 에디터에 본문이 자동으로 불러와집니다</p>
            </div>
            <input type="file" accept=".pdf,.doc,.docx,.txt" onChange={handleFileUpload} className="hidden" />
          </label>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-600">자소서 문항</label>
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="w-full p-3 bg-[#FAF8F5] border border-stone-200 rounded-xl text-xs font-bold text-stone-800 outline-none focus:border-amber-500"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label className="font-bold text-stone-600">초안 작성 에디터</label>
              <span className="text-stone-500 font-semibold">공백 포함 {draft.length}자</span>
            </div>
            <textarea
              rows={9}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-full p-4 border border-stone-200 rounded-xl text-sm leading-relaxed text-stone-800 outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={runSpellCheck}
              className="inline-flex items-center gap-1.5 px-5 py-3 bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold rounded-xl transition cursor-pointer"
            >
              <SpellCheck className="w-4 h-4 text-emerald-400" />
              <span>AI 맞춤법 · 띄어쓰기 검사</span>
            </button>
            <button
              type="button"
              onClick={runAiPolish}
              className="inline-flex items-center gap-1.5 px-5 py-3 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl shadow-sm transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>합격 자소서 톤으로 문장 다듬기</span>
            </button>
          </div>
        </section>
        <section className="lg:col-span-5 space-y-5">
          <div className="bg-white p-6 rounded-2xl border border-stone-200/90 shadow-xs space-y-4">
            <h2 className="font-bold text-sm text-stone-900 flex items-center gap-2">
              <SpellCheck className="w-4 h-4 text-emerald-600" />
              <span>맞춤법 및 띄어쓰기 교정 결과</span>
            </h2>
            {spellChecked ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  {spellChecked.corrections.map((c, idx) => (
                    <div key={idx} className="p-2.5 bg-rose-50/60 border border-rose-200/70 rounded-lg text-xs">
                      <span className="line-through text-rose-500 mr-2">{c.wrong}</span>
                      <span className="font-bold text-emerald-700">{c.right}</span>
                      <p className="text-[11px] text-stone-500 mt-0.5">{c.reason}</p>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setDraft(spellChecked.fixedText)}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  맞춤법 수정본 에디터에 일괄 적용하기
                </button>
              </div>
            ) : (
              <p className="text-xs text-stone-400 bg-[#FAF8F5] p-4 rounded-xl">
                왼쪽에서 [AI 맞춤법 · 띄어쓰기 검사] 버튼을 누르면 오탈자와 비문을 찾아 교정해 드립니다.
              </p>
            )}
          </div>

          <div className="bg-white p-6 rounded-2xl border border-amber-200/80 shadow-xs space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-sm text-amber-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>AI 코치 추천 소제목 & 윤문</span>
              </h2>
              {aiPolished && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(aiPolished);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  className="text-xs text-amber-700 font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? '복사됨' : '복사'}</span>
                </button>
              )}
            </div>
            {aiPolished ? (
              <div className="p-4 bg-amber-50/60 border border-amber-200/70 rounded-xl text-xs text-stone-800 leading-relaxed whitespace-pre-line">
                {aiPolished}
              </div>
            ) : (
              <p className="text-xs text-stone-400 bg-[#FAF8F5] p-4 rounded-xl">
                [합격 자소서 톤으로 문장 다듬기]를 누르면 소제목과 성과 중심 문장으로 재구성해 드립니다.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
