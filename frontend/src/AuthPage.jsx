import { useState } from 'react'
import { apiRequest } from './api'
import Icon from './Icons.jsx'
import AuthSidePanel from './AuthSidePanel.jsx'

export default function AuthPage({ mode, onNavigate, onAuthenticated, initialMessage = '' }) {
  const isSignup = mode === 'signup'
  const [form, setForm] = useState({ name: '', username: '', email: '', identifier: '', password: '', confirmPassword: '', remember: false })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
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
          ? { name: form.name.trim(), username: form.username.trim(), email: form.email.trim(), password: form.password }
          : { identifier: form.identifier.trim(), password: form.password },
      })
      onAuthenticated(session, isSignup ? false : form.remember)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className={`auth-page ${isSignup ? 'auth-page-signup' : 'auth-page-login'}`}>
      <section className="auth-layout" aria-labelledby="auth-title">
        <AuthSidePanel variant={isSignup ? 'signup' : 'login'} />

        <div className="auth-form-wrap">
          <div className="auth-form-topline">
            <span className="auth-account-pill"><Icon name="lock" size={15} /> 안전한 회원 계정</span>
            <span className="auth-step-label">{isSignup ? 'CREATE ACCOUNT' : 'WELCOME BACK'}</span>
          </div>
          <div className="auth-form-heading">
            <span className="auth-form-mark"><Icon name={isSignup ? 'user' : 'check'} size={22} /></span>
            <div>
              <h2 id="auth-title">{isSignup ? '회원가입' : '로그인'}</h2>
              <p className="auth-subtitle">{isSignup ? '나만의 취업 준비 공간을 만들어 보세요.' : '저장한 자료와 준비 현황을 이어서 확인하세요.'}</p>
            </div>
          </div>

          {initialMessage && <div className="form-notice"><Icon name="alert" size={18} /><span>{initialMessage}</span></div>}
          {error && <div className="form-error" role="alert"><Icon name="alert" size={18} /><span>{error}</span></div>}

          <form className="auth-form" onSubmit={submit}>
            {isSignup && (
              <label className="field-label auth-field-label">
                이름
                <span className="auth-input-shell"><Icon name="user" size={18} /><input name="name" type="text" autoComplete="name" placeholder="이름을 입력해 주세요" value={form.name} onChange={change} minLength={1} maxLength={100} required /></span>
              </label>
            )}
            {isSignup && (
              <label className="field-label auth-field-label">
                아이디
                <span className="auth-input-shell"><Icon name="user" size={18} /><input name="username" type="text" autoComplete="username" placeholder="4~30자 영문·숫자·._-" value={form.username} onChange={change} minLength={4} maxLength={30} pattern="[A-Za-z0-9._-]{4,30}" required /></span>
              </label>
            )}
            <label className="field-label auth-field-label">
              {isSignup ? '이메일' : '아이디 또는 이메일'}
              <span className="auth-input-shell"><Icon name={isSignup ? 'mail' : 'user'} size={18} /><input name={isSignup ? 'email' : 'identifier'} type={isSignup ? 'email' : 'text'} autoComplete={isSignup ? 'email' : 'username'} placeholder={isSignup ? 'name@example.com' : '아이디 또는 이메일'} value={isSignup ? form.email : form.identifier} onChange={change} maxLength={254} required /></span>
            </label>
            <label className="field-label auth-field-label">
              비밀번호
              <span className="auth-input-shell"><Icon name="lock" size={18} /><input name="password" type={showPassword ? 'text' : 'password'} autoComplete={isSignup ? 'new-password' : 'current-password'} placeholder={isSignup ? '10자 이상 입력해 주세요' : '비밀번호를 입력해 주세요'} value={form.password} onChange={change} minLength={isSignup ? 10 : 1} maxLength={200} required /><button className="password-visibility" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 표시'}><Icon name={showPassword ? 'eyeOff' : 'eye'} size={18} /></button></span>
              {isSignup && <small className="field-help auth-field-help">10자 이상으로 설정해 주세요.</small>}
            </label>
            {isSignup ? (
              <label className="field-label auth-field-label">
                비밀번호 확인
                <span className="auth-input-shell"><Icon name="lock" size={18} /><input name="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="비밀번호를 한 번 더 입력해 주세요" value={form.confirmPassword} onChange={change} minLength={10} maxLength={200} required /><button className="password-visibility" type="button" onClick={() => setShowConfirmPassword((visible) => !visible)} aria-label={showConfirmPassword ? '확인 비밀번호 숨기기' : '확인 비밀번호 표시'}><Icon name={showConfirmPassword ? 'eyeOff' : 'eye'} size={18} /></button></span>
              </label>
            ) : (
              <label className="remember-row"><input name="remember" type="checkbox" checked={form.remember} onChange={change} /><span>이 기기에서 로그인 유지</span></label>
            )}
            <button className="button button-primary auth-submit" type="submit" disabled={submitting}>
              {submitting ? <><span className="button-spinner" /> 처리 중...</> : <>{isSignup ? '계정 만들기' : '로그인'} <Icon name="arrow" size={18} /></>}
            </button>
          </form>

          {isSignup ? <div className="auth-switch-card">
            <span>이미 계정이 있으신가요?</span>
            <button type="button" onClick={() => onNavigate('/login')}>로그인하기 <Icon name="arrow" size={15} /></button>
          </div> : <div className="auth-footer-links">
            <button type="button" onClick={() => onNavigate('/recover-account')}>아이디/비밀번호 찾기</button>
            <span />
            <button type="button" onClick={() => onNavigate('/signup')}>회원가입</button>
          </div>}
          <button className="back-home" type="button" onClick={() => onNavigate('/')}>← 처음 화면으로</button>
        </div>
      </section>
    </main>
  )
}
