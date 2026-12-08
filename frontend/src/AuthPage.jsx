import { useState } from 'react'
import { apiRequest } from './api'
import Icon from './Icons.jsx'

export default function AuthPage({ mode, onNavigate, onAuthenticated, initialMessage = '' }) {
  const isSignup = mode === 'signup'
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '', remember: false })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const change = (event) => {
    const { name, value, checked, type } = event.target
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
    if (error) setError('')
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (isSignup && form.password !== form.confirmPassword) {
      setError('비밀번호가 서로 일치하지 않습니다.')
      return
    }
    if (form.password.length < (isSignup ? 10 : 1)) {
      setError(isSignup ? '비밀번호를 10자 이상 입력해 주세요.' : '비밀번호를 입력해 주세요.')
      return
    }

    setSubmitting(true)
    try {
      const session = await apiRequest(isSignup ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: isSignup
          ? { name: form.name.trim(), email: form.email.trim(), password: form.password }
          : { email: form.email.trim(), password: form.password },
      })
      onAuthenticated(session, isSignup ? false : form.remember)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-layout" aria-labelledby="auth-title">
        <aside className="auth-aside">
          <div className="auth-aside-content">
            <span className="eyebrow eyebrow-light">RESUMEGAP MEMBER</span>
            <h1>준비한 만큼,<br /><span>차근차근 저장해요.</span></h1>
            <p>이력서부터 면접 연습까지, 취업 준비의 흐름을 한곳에서 이어가세요.</p>
            <div className="auth-benefits">
              <div><span className="benefit-icon"><Icon name="file" /></span><span><b>내 자료 보관</b><small>이력서와 자소서 수정 이력을 한곳에서</small></span></div>
              <div><span className="benefit-icon"><Icon name="chart" /></span><span><b>근거 있는 분석</b><small>요건별 일치도와 보완 제안을 확인</small></span></div>
              <div><span className="benefit-icon"><Icon name="calendar" /></span><span><b>지원 일정 관리</b><small>마감일과 다음 할 일을 한눈에</small></span></div>
            </div>
            <p className="privacy-note"><Icon name="check" size={16} /> 주민등록번호는 수집하지 않습니다.</p>
          </div>
          <div className="auth-orbit orbit-one" /><div className="auth-orbit orbit-two" />
        </aside>

        <div className="auth-form-wrap">
          <div className="auth-form-head">
            <span className="auth-mobile-mark"><Icon name="file" size={20} /></span>
            <span className="eyebrow">RESUMEGAP 계정</span>
          </div>
          <h2 id="auth-title">{isSignup ? '회원가입' : '다시 만나 반가워요'}</h2>
          <p className="auth-subtitle">{isSignup ? '계정을 만들고 준비 과정을 저장해 보세요.' : '로그인하고 저장한 자료와 지원 현황을 확인하세요.'}</p>

          {initialMessage && <div className="form-notice"><Icon name="alert" size={18} /><span>{initialMessage}</span></div>}
          {error && <div className="form-error" role="alert"><Icon name="alert" size={18} /><span>{error}</span></div>}

          <form className="auth-form" onSubmit={submit}>
            {isSignup && (
              <label className="field-label">
                이름
                <input name="name" type="text" autoComplete="name" placeholder="이름을 입력해 주세요" value={form.name} onChange={change} minLength={1} maxLength={100} required />
              </label>
            )}
            <label className="field-label">
              이메일
              <input name="email" type="email" autoComplete="email" placeholder="name@example.com" value={form.email} onChange={change} maxLength={254} required />
            </label>
            <label className="field-label">
              비밀번호
              <input name="password" type="password" autoComplete={isSignup ? 'new-password' : 'current-password'} placeholder={isSignup ? '10자 이상 입력해 주세요' : '비밀번호를 입력해 주세요'} value={form.password} onChange={change} minLength={isSignup ? 10 : 1} maxLength={200} required />
              {isSignup && <small className="field-help">비밀번호는 10자 이상 입력해 주세요.</small>}
            </label>
            {isSignup ? (
              <label className="field-label">
                비밀번호 확인
                <input name="confirmPassword" type="password" autoComplete="new-password" placeholder="비밀번호를 한 번 더 입력해 주세요" value={form.confirmPassword} onChange={change} minLength={10} maxLength={200} required />
              </label>
            ) : (
              <label className="remember-row"><input name="remember" type="checkbox" checked={form.remember} onChange={change} /><span>이 기기에서 로그인 유지</span></label>
            )}
            <button className="button button-primary auth-submit" type="submit" disabled={submitting}>
              {submitting ? <><span className="button-spinner" /> 처리 중...</> : <>{isSignup ? '계정 만들기' : '로그인'} <Icon name="arrow" size={18} /></>}
            </button>
          </form>

          <p className="auth-switch">
            {isSignup ? '이미 계정이 있으신가요?' : '아직 회원이 아니신가요?'}{' '}
            <button type="button" onClick={() => onNavigate(isSignup ? '/login' : '/signup')}>{isSignup ? '로그인' : '회원가입'}</button>
          </p>
          <button className="back-home" type="button" onClick={() => onNavigate('/')}>← 처음 화면으로</button>
        </div>
      </section>
    </main>
  )
}
