import { useState } from 'react'
import Icon from './Icons.jsx'
import { apiRequest } from './api.js'
import AuthSidePanel from './AuthSidePanel.jsx'

export default function AccountRecoveryPage({ onNavigate, resetMode = false }) {
  const token = resetMode ? new URLSearchParams(window.location.search).get('token') || '' : ''
  const initialTab = new URLSearchParams(window.location.search).get('tab') === 'password' ? 'password' : 'username'
  const [tab, setTab] = useState(initialTab)
  const [email, setEmail] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState(resetMode && !token ? '재설정 링크를 찾을 수 없습니다. 비밀번호 찾기를 다시 요청해 주세요.' : '')
  const [notice, setNotice] = useState('')
  const [done, setDone] = useState(false)
  const [requestSent, setRequestSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (resetMode) {
      if (!token) {
        setError('재설정 링크가 없거나 올바르지 않습니다. 다시 요청해 주세요.')
        return
      }
      if (password !== confirmPassword) {
        setError('새 비밀번호가 서로 일치하지 않습니다.')
        return
      }
      if (password.length < 10) {
        setError('새 비밀번호를 10자 이상 입력해 주세요.')
        return
      }
    }
    setSubmitting(true)
    try {
      if (resetMode) {
        const result = await apiRequest('/auth/password-reset/confirm', {
          method: 'POST', body: { token, new_password: password },
        })
        setNotice(result.message)
        setDone(true)
      } else if (tab === 'username') {
        const result = await apiRequest('/auth/recovery/username', { method: 'POST', body: { email } })
        setNotice(result.message)
        setRequestSent(true)
      } else {
        const result = await apiRequest('/auth/password-reset/request', {
          method: 'POST', body: { identifier },
        })
        setNotice(result.message)
        setRequestSent(true)
      }
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  const title = resetMode ? '새 비밀번호 설정' : '계정 찾기'
  const subtitle = resetMode
    ? '안전한 새 비밀번호를 입력해 주세요.'
    : '등록한 이메일로 아이디를 확인하거나 비밀번호 재설정 링크를 받을 수 있어요.'
  const activeStep = resetMode || done ? 2 : requestSent ? 1 : 0
  const guideTitle = resetMode
    ? '새 비밀번호는 10자 이상으로 설정해 주세요'
    : tab === 'username'
      ? '가입한 이메일로 아이디를 안내해요'
      : '비밀번호 변경 링크를 이메일로 보내요'
  const guideText = resetMode
    ? '변경이 완료되면 기존 로그인 기기는 모두 로그아웃됩니다.'
    : tab === 'username'
      ? '개인정보 보호를 위해 가입 여부는 화면에 표시하지 않아요.'
      : '링크는 30분 동안 유효하며 한 번만 사용할 수 있어요.'

  return (
    <main className="auth-page auth-recovery-page">
      <section className="auth-layout" aria-labelledby="recovery-title">
        <AuthSidePanel variant="recovery" />
        <div className="auth-form-wrap recovery-form-wrap">
          <div className="auth-form-topline">
            <span className="auth-account-pill"><Icon name="lock" size={15} /> 안전한 계정 복구</span>
            <span className="auth-step-label">ACCOUNT RECOVERY</span>
          </div>
          <div className="auth-form-heading">
            <span className="auth-form-mark"><Icon name="lock" size={22} /></span>
            <div><h2 id="recovery-title">{title}</h2><p className="auth-subtitle">{subtitle}</p></div>
          </div>

          <div className="recovery-steps" aria-label="계정 복구 진행 단계">
            {['정보 입력', '이메일 확인', resetMode ? '비밀번호 변경' : '로그인'].map((label, index) => <div className={`recovery-step ${index === activeStep ? 'is-active' : ''} ${index < activeStep ? 'is-done' : ''}`} key={`${label}-${index}`}><span className="recovery-step-number">{index < activeStep ? '✓' : `0${index + 1}`}</span><span>{label}</span></div>)}
          </div>

          {!resetMode && !requestSent && <div className="recovery-tabs" role="tablist" aria-label="계정 복구 방법">
            <button type="button" role="tab" aria-selected={tab === 'username'} className={tab === 'username' ? 'selected' : ''} onClick={() => { setTab('username'); setError(''); setNotice(''); setRequestSent(false) }}>아이디 찾기</button>
            <button type="button" role="tab" aria-selected={tab === 'password'} className={tab === 'password' ? 'selected' : ''} onClick={() => { setTab('password'); setError(''); setNotice(''); setRequestSent(false) }}>비밀번호 찾기</button>
          </div>}

          {error && <div className="form-error" role="alert"><Icon name="alert" size={18} /><span>{error}</span></div>}

          {requestSent || done ? <div className="recovery-success" role="status">
            <span className="recovery-success-icon"><Icon name="check" size={21} /></span>
            <b>{done ? '비밀번호를 변경했습니다' : '요청을 접수했습니다'}</b>
            <p>{notice}</p>
            <p>{done ? '새 비밀번호로 로그인해 준비를 이어가세요.' : '등록한 이메일의 받은편지함과 스팸함을 확인해 주세요.'}</p>
            {!done && <button className="button button-outline button-small" type="button" onClick={() => { setRequestSent(false); setNotice('') }}>다른 정보로 다시 요청</button>}
          </div> : <>
          <form className="auth-form recovery-form" onSubmit={submit}>
            {resetMode ? <>
              <label className="field-label auth-field-label">새 비밀번호<span className="auth-input-shell"><Icon name="lock" size={18} /><input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={10} maxLength={200} placeholder="10자 이상 입력해 주세요" required /></span></label>
              <label className="field-label auth-field-label">새 비밀번호 확인<span className="auth-input-shell"><Icon name="lock" size={18} /><input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={10} maxLength={200} placeholder="비밀번호를 한 번 더 입력해 주세요" required /></span></label>
            </> : tab === 'username' ? <label className="field-label auth-field-label">가입한 이메일<span className="auth-input-shell"><Icon name="mail" size={18} /><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} placeholder="가입 시 사용한 이메일" required /></span></label>
              : <label className="field-label auth-field-label">아이디 또는 이메일<span className="auth-input-shell"><Icon name="user" size={18} /><input type="text" autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} maxLength={254} placeholder="가입한 아이디 또는 이메일" required /></span></label>}
            <button className="button button-primary auth-submit" type="submit" disabled={submitting}>
              {submitting ? '처리 중...' : resetMode ? '비밀번호 변경하기' : tab === 'username' ? '아이디 안내 메일 받기' : '재설정 링크 받기'} <Icon name="arrow" size={18} />
            </button>
          </form>
          <div className="recovery-guide"><span className="recovery-guide-icon"><Icon name="lock" size={16} /></span><div><b>{guideTitle}</b><p>{guideText}</p></div></div>
          </>}

          <div className="auth-switch-card"><span>계정이 기억나셨나요?</span><button type="button" onClick={() => onNavigate('/login')}>로그인하기 <Icon name="arrow" size={15} /></button></div>
          <button className="back-home" type="button" onClick={() => onNavigate('/')}>← 처음 화면으로</button>
        </div>
      </section>
    </main>
  )
}
