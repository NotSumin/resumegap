import { useState } from 'react';
import { Send, Bot, User, RefreshCw, Award, AlertTriangle, CheckCircle2 } from 'lucide-react';

const MODES = [
  { id: 'tech', label: '직무 기술 면접', desc: '보유 기술 스택과 프로젝트 구현 깊이를 검증합니다.' },
  { id: 'gap', label: '역량 갭(Gap) 압박 면접', desc: '공고 대비 부족한 역량에 대한 방어 논리를 훈련합니다.' },
  { id: 'culture', label: '인성 · 컬처핏 면접', desc: '협업 갈등 해결과 성장 가능성을 평가합니다.' },
];

export default function InterviewPage() {
  const [mode, setMode] = useState('tech');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: '반갑습니다, 김민수 지원자님. 저는 오늘 면접을 진행할 AI 면접관입니다. 첫 번째 질문드리겠습니다. RAG 기반 질의응답 챗봇을 개발하실 때 문서 청크(Chunk) 사이즈를 조정하셨다고 했는데, 어떤 기준으로 최적의 사이즈를 결정하셨나요?',
    },
  ]);

  const evaluateAnswer = (answerText) => {
    const trimmed = answerText.trim();
    const isTooShort = trimmed.length < 25;
    const isUnprofessional = /그냥|몰라|글쎄|검색해서|대충|아무|잘 모르/.test(trimmed);

    if (isTooShort || isUnprofessional) {
      return {
        grade: 'danger',
        aiReply:
          '음, 지원자님. 실무 면접에서 근거 없이 "그냥 검색해서 정했다"거나 단답형으로 답변하시면 기술적 고민이 부족하다는 인상을 주어 탈락 요인이 됩니다. 다시 한 번 구체적인 기준이나 테스트 과정을 떠올려 답변해 보시겠어요?',
        feedback:
          '🚨 [탈락 위험 · 논리 근거 부족] 실전 면접에서는 "왜 그 선택을 했는가(Trade-off)"가 핵심입니다. "문서 평균 길이와 임베딩 토큰 한도를 고려해 500자·1000자 단위로 검색 정확도를 비교 테스트한 결과 500자를 선택했습니다"처럼 근거를 제시하세요.',
      };
    }

    return {
      grade: 'pass',
      aiReply:
        '근거를 바탕으로 잘 설명해 주셨습니다. [꼬리 질문] 그렇다면 청크 사이즈를 줄였을 때 문맥이 끊겨서 검색 정확도(Recall)가 떨어지는 부작용은 없었나요? 이를 보완하기 위해 Overlap 설정이나 다른 기법을 적용하셨는지 궁금합니다.',
      feedback:
        '✅ [양호 · 구체성 보완 추천] 문제 해결 접근 방식은 설득력이 있습니다. 여기에 실제 측정한 응답 속도 수치(예: 4.5초 → 2.6초)를 덧붙이면 최상위권 답변이 됩니다.',
    };
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMsg = { sender: 'user', text: input };
    const result = evaluateAnswer(input);
    const nextAiMsg = {
      sender: 'ai',
      text: result.aiReply,
      grade: result.grade,
      feedback: result.feedback,
    };

    setMessages([...messages, userMsg, nextAiMsg]);
    setInput('');
  };
  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">AI 실전 모의면접 스튜디오</h1>
          <p className="text-xs text-stone-500 mt-1">
            실제 채용 면접관 기준으로 답변의 논리성과 전문성을 냉철하게 평가합니다.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMessages([messages[0]])}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-stone-200 hover:bg-stone-50 rounded-xl text-xs font-bold text-stone-700 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>면접 처음부터 다시 시작</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
              mode === m.id
                ? 'bg-amber-50/80 border-amber-400 shadow-2xs'
                : 'bg-white border-stone-200 hover:border-stone-300'
            }`}
          >
            <p className={`text-sm font-extrabold ${mode === m.id ? 'text-amber-800' : 'text-stone-800'}`}>{m.label}</p>
            <p className="text-xs text-stone-500 mt-1">{m.desc}</p>
          </button>
        ))}
      </div>

      <div className="bg-white rounded-3xl border border-stone-200/90 shadow-xs overflow-hidden flex flex-col h-[520px]">
        <div className="p-4 bg-stone-50 border-b border-stone-200/80 flex items-center justify-between text-xs">
          <span className="font-bold text-stone-700 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            <span>현재 진행 모드 : {MODES.find((m) => m.id === mode)?.label}</span>
          </span>
          <span className="text-emerald-600 font-semibold">● 엄격한 면접관 모드 활성화</span>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#FAF8F5]/60">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'} space-y-2`}>
              <div className={`flex items-start gap-3 max-w-2xl ${msg.sender === 'user' ? 'flex-row-reverse' : ''}`}>
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    msg.sender === 'ai' ? 'bg-amber-500 text-white' : 'bg-stone-800 text-white'
                  }`}
                >
                  {msg.sender === 'ai' ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
                </div>
                <div
                  className={`p-4 rounded-2xl text-sm leading-relaxed shadow-2xs ${
                    msg.sender === 'ai'
                      ? 'bg-white border border-stone-200 text-stone-800 rounded-tl-none'
                      : 'bg-amber-500 text-white rounded-tr-none'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
              {msg.feedback && (
                <div
                  className={`ml-11 max-w-xl p-3.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2 ${
                    msg.grade === 'danger'
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  {msg.grade === 'danger' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  <span>{msg.feedback}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleSend} className="p-4 bg-white border-t border-stone-200 flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="면접관의 질문에 논리적인 근거를 들어 답변해 주세요..."
            className="flex-1 px-4 py-3 bg-[#FAF8F5] border border-stone-200 rounded-xl text-sm outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            className="px-6 py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl text-sm flex items-center gap-1.5 transition cursor-pointer"
          >
            <span>답변 전송</span>
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
