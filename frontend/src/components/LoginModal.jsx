import { useState } from 'react';
import { ArrowRight, Lock, Mail, UserRound, X } from 'lucide-react';
import { apiRequest } from '../api.js';

export default function LoginModal({ isOpen, onClose, onNavigate, onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', username: '', identifier: '', email: '', password: '' });
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!isOpen) return null;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const signup = mode === 'signup';
      const session = await apiRequest(signup ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: signup
          ? { name: form.name.trim(), username: form.username.trim(), email: form.email.trim(), password: form.password }
          : { identifier: form.identifier.trim(), password: form.password },
      });
      onAuthenticated(session, remember);
      onClose();
    } catch (requestError) {
      setError(requestError.message || '로그인 요청을 처리하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="login-modal-title" className="bg-[#fbfdfb] w-full max-w-md rounded-3xl border border-[#d7e2d8] shadow-2xl overflow-hidden">
        <div className="bg-[#162419] p-6 text-white flex justify-between items-start">
          <div><div className="font-extrabold text-lg">goodvibe</div><p className="text-xs text-[#b5d9be] mt-2">{mode === 'signup' ? '계정을 만들고 준비 자료를 저장하세요.' : '로그인해 저장된 자료와 준비를 이어가세요.'}</p></div>
          <button type="button" onClick={onClose} aria-label="닫기" className="p-1.5 text-stone-300 hover:text-white rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={submit} className="p-6 space-y-4 text-xs">
          {error && <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">{error}</p>}
          {mode === 'signup' && <>
            <label className="block font-bold text-[#3d4f40]">이름<div className="relative mt-1"><UserRound className="w-4 h-4 absolute left-3 top-3 text-[#546657]" /><input required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="홍길동" className="w-full pl-9 pr-3 py-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8]" /></div></label>
            <label className="block font-bold text-[#3d4f40]">아이디<div className="relative mt-1"><UserRound className="w-4 h-4 absolute left-3 top-3 text-[#546657]" /><input required minLength={4} maxLength={30} pattern="[A-Za-z0-9._-]+" value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} placeholder="영문·숫자 4자 이상" className="w-full pl-9 pr-3 py-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8]" /></div></label>
            <label className="block font-bold text-[#3d4f40]">이메일<div className="relative mt-1"><Mail className="w-4 h-4 absolute left-3 top-3 text-[#546657]" /><input required type="email" maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="example@email.com" className="w-full pl-9 pr-3 py-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8]" /></div></label>
          </>}
          {mode === 'login' && <label className="block font-bold text-[#3d4f40]">아이디 또는 이메일<div className="relative mt-1"><Mail className="w-4 h-4 absolute left-3 top-3 text-[#546657]" /><input required value={form.identifier} onChange={(event) => setForm({ ...form, identifier: event.target.value })} placeholder="아이디 또는 이메일" className="w-full pl-9 pr-3 py-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8]" /></div></label>}
          <label className="block font-bold text-[#3d4f40]">비밀번호<div className="relative mt-1"><Lock className="w-4 h-4 absolute left-3 top-3 text-[#546657]" /><input required minLength={mode === 'signup' ? 10 : 1} maxLength={200} type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder={mode === 'signup' ? '10자 이상' : '비밀번호'} className="w-full pl-9 pr-3 py-3 bg-[#f2f6f2] rounded-xl border border-[#d7e2d8]" /></div></label>
          {mode === 'login' && <label className="flex items-center gap-2 text-[#546657]"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />이 기기에서 로그인 유지</label>}
          <button disabled={busy} type="submit" className="w-full py-3 bg-[#2f6f44] hover:bg-[#245735] disabled:opacity-60 text-white rounded-xl font-extrabold flex items-center justify-center gap-1.5">{busy ? '처리 중…' : mode === 'signup' ? '회원가입' : '로그인'} <ArrowRight className="w-4 h-4" /></button>
          <div className="flex justify-center gap-3 pt-2 border-t border-[#e3f0e5] text-[#546657] font-bold">
            <button type="button" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}> {mode === 'login' ? '회원가입' : '로그인'} </button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => { onClose(); onNavigate('/recover-account'); }}>아이디/비밀번호 찾기</button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => { onClose(); onNavigate('/login'); }}>로그인 페이지</button>
          </div>
        </form>
      </section>
    </div>
  );
}
