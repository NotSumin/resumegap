import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, LockKeyhole } from 'lucide-react'
import { apiRequest } from '../api.js'

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [complete, setComplete] = useState(false)
  const [saving, setSaving] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!token) {
      setError('재설정 링크에 토큰이 없습니다. 비밀번호 찾기를 다시 요청해 주세요.')
      return
    }
    if (password !== confirmation) {
      setError('새 비밀번호가 서로 일치하지 않습니다.')
      return
    }
    setSaving(true)
    try {
      await apiRequest('/auth/password-reset/confirm', {
        method: 'POST',
        body: { token, new_password: password },
      })
      setComplete(true)
    } catch (requestError) {
      setError(requestError.message || '비밀번호를 변경하지 못했습니다.')
    } finally {
      setSaving(false)
    }
  }

  return <main className="mx-auto flex min-h-[calc(100vh-150px)] max-w-xl items-center px-4 py-10">
    <section className="w-full rounded-3xl border border-emerald-100 bg-white p-6 shadow-xl shadow-emerald-950/5 sm:p-9">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-800"><LockKeyhole className="h-6 w-6" /></span>
      {complete ? <>
        <h1 className="mt-5 text-2xl font-black text-slate-900">비밀번호를 변경했습니다</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">새 비밀번호로 다시 로그인해 주세요.</p>
        <Link to="/" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900"><ArrowLeft className="h-4 w-4" />메인으로 이동</Link>
      </> : <>
        <h1 className="mt-5 text-2xl font-black text-slate-900">새 비밀번호 설정</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">새 비밀번호를 입력하면 기존 비밀번호가 변경됩니다.</p>
        {error && <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        {!token && <p role="alert" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">재설정 링크에 토큰이 없습니다. 로그인 창에서 비밀번호 재설정을 다시 요청해 주세요.</p>}
        <form className="mt-6 space-y-4" onSubmit={(event) => void submit(event)}>
          <label className="block text-sm font-bold text-slate-700">새 비밀번호<input required minLength={10} maxLength={200} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="10자 이상" className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:bg-white" /></label>
          <label className="block text-sm font-bold text-slate-700">새 비밀번호 확인<input required minLength={10} maxLength={200} type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="새 비밀번호를 다시 입력하세요" className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:bg-white" /></label>
          <button type="submit" disabled={saving || !token} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"><CheckCircle2 className="h-4 w-4" />{saving ? '변경 중…' : '비밀번호 변경'}</button>
        </form>
        <Link to="/" className="mt-5 inline-flex items-center gap-1 text-sm font-bold text-emerald-800"><ArrowLeft className="h-4 w-4" />로그인으로 돌아가기</Link>
      </>}
    </section>
  </main>
}
