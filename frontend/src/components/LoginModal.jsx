import { useState } from 'react';
import { X, Hand, Mail, Lock, ArrowRight } from 'lucide-react';

export default function LoginModal({ isOpen, onClose, onLoginSuccess }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    const displayName = name.trim() || email.split('@')[0];
    onLoginSuccess({ name: displayName, email });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#fbfdfb] w-full max-w-md rounded-3xl border border-[#d7e2d8] shadow-2xl overflow-hidden">
        <div className="bg-[#162419] p-6 text-white flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 font-extrabold text-lg">
              <span className="p-1.5 bg-[#2f6f44] rounded-lg">
                <Hand className="w-4 h-4 -rotate-12" />
              </span>
              <span>good vibe</span>
            </div>
            <p className="text-xs text-[#b5d9be] mt-2">
              {isSignUp ? '계정을 만들고 내 이력서·자소서를 안전하게 저장하세요.' : '로그인하고 AI 커리어 코칭을 이어서 진행하세요.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {isSignUp && (
            <div>
              <label className="block font-bold text-[#3d4f40] mb-1">성명</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="홍길동"
                className="w-full p-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8]"
              />
            </div>
          )}

          <div>
            <label className="block font-bold text-[#3d4f40] mb-1">이메일 주소</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#546657] absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@email.com"
                className="w-full pl-9 pr-3 py-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8]"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#3d4f40] mb-1">비밀번호</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#546657] absolute left-3 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-[#2f6f44] hover:bg-[#245735] text-white rounded-xl font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <span>{isSignUp ? '무료 회원가입 완료' : '로그인하기'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="text-center pt-2 border-t border-[#e3f0e5]">
            <button
              type="button"
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-[#546657] hover:text-[#2f6f44] font-bold underline cursor-pointer"
            >
              {isSignUp ? '이미 계정이 있으신가요? 로그인' : '처음이신가요? 3초 간편 회원가입'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
