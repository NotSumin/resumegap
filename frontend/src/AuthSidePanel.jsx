import Icon from './Icons.jsx'

function LoginPreview() {
  return <div className="auth-preview-board login-preview-board" role="img" aria-label="마이페이지의 준비 현황 화면 미리보기">
    <div className="preview-board-top"><span className="preview-avatar-mark"><Icon name="user" size={17} /></span><span className="preview-copy-text"><b>나의 준비 현황</b><small>회원 자료 한눈에 보기</small></span><span className="preview-status-dot" /></div>
    <div className="preview-resume-card"><span className="preview-file-icon"><Icon name="file" size={19} /></span><span className="preview-copy-text"><b>내 이력서</b><small>저장한 경험과 역량</small></span><i className="preview-chevrons" /></div>
    <div className="preview-board-section-title">준비 흐름</div>
    <div className="preview-progress-list">
      <div><span className="preview-progress-icon mint"><Icon name="file" size={15} /></span><span className="preview-copy-text"><b>이력서</b><small>작성 자료 관리</small></span><i className="progress-check">✓</i></div>
      <div><span className="preview-progress-icon lilac"><Icon name="chart" size={15} /></span><span className="preview-copy-text"><b>분석 결과</b><small>요건별 근거 확인</small></span><i className="preview-chevrons" /></div>
      <div><span className="preview-progress-icon peach"><Icon name="mic" size={15} /></span><span className="preview-copy-text"><b>면접 연습</b><small>답변과 피드백 기록</small></span><i className="preview-chevrons" /></div>
    </div>
    <div className="preview-board-foot"><span className="preview-foot-dot" /><span>내 준비를 한곳에서 이어가요</span></div>
  </div>
}

function SignupPreview() {
  return <div className="auth-preview-board signup-preview-board" role="img" aria-label="이력서와 역량 정리 화면 미리보기">
    <div className="preview-board-top"><span className="preview-avatar-mark"><Icon name="user" size={17} /></span><span className="preview-copy-text"><b>나의 경험과 역량</b><small>내 자료에 저장하기</small></span><span className="preview-board-dots" /></div>
    <div className="signup-resume-preview">
      <div className="signup-resume-heading"><span className="preview-file-icon"><Icon name="file" size={19} /></span><span className="preview-copy-text"><b>이력서 한눈에 보기</b><small>작성 항목 미리보기</small></span></div>
      <div className="signup-resume-details">
        <div><span>학력</span><b>학교 · 전공 · 기간</b></div>
        <div><span>경력</span><b>담당 업무 · 주요 성과</b></div>
        <div><span>기술</span><b>보유 기술 · 자격</b></div>
      </div>
      <div className="resume-preview-tags"><span>프로젝트</span><span>기술</span><span>활동</span></div>
    </div>
    <div className="preview-board-section-title">주요 항목</div>
    <div className="profile-chip-cloud"><span>경험 정리</span><span>성과 기록</span><span>역량 연결</span></div>
    <div className="preview-board-foot"><span className="preview-foot-dot" /><span>실제 경험을 차근차근 정리해요</span></div>
  </div>
}

function RecoveryPreview() {
  return <div className="auth-preview-board recovery-preview-board" role="img" aria-label="안전한 계정 복구 절차 미리보기">
    <div className="recovery-preview-heading"><span className="recovery-lock-mark"><Icon name="lock" size={20} /></span><span className="preview-copy-text"><b>안전한 계정 복구</b><small>계정 정보를 확인합니다</small></span></div>
    <div className="recovery-preview-alert"><span className="recovery-mail-mark"><Icon name="mail" size={20} /></span><span className="preview-copy-text"><b>등록한 이메일로 확인</b><small>아이디 안내 또는 재설정 링크</small></span></div>
    <div className="recovery-preview-steps">
      <div className="recovery-preview-step is-complete"><span>✓</span><b>정보 입력</b></div>
      <i />
      <div className="recovery-preview-step is-active"><span>2</span><b>메일 확인</b></div>
      <i />
      <div className="recovery-preview-step"><span>3</span><b>다시 로그인</b></div>
    </div>
    <div className="preview-board-foot"><span className="preview-foot-dot" /><span>복구 링크는 1회만 사용할 수 있어요</span></div>
  </div>
}

const previews = { login: LoginPreview, signup: SignupPreview, recovery: RecoveryPreview }

export default function AuthSidePanel({ variant }) {
  const Preview = previews[variant] || LoginPreview
  return (
    <aside className={`auth-aside auth-aside-${variant}`} aria-label={variant === 'recovery' ? '계정 복구 미리보기' : '회원 혜택과 준비 현황 미리보기'}>
      <span className="auth-panel-orbit panel-orbit-a" />
      <span className="auth-panel-orbit panel-orbit-b" />
      {variant !== 'recovery' && <div className="auth-member-benefits">
        <h2>회원이면 받을 수 있는 혜택</h2>
        <div><span><Icon name="file" size={16} /></span><b>이력서와 자소서를 저장하고 이어서 수정</b></div>
        <div><span><Icon name="chart" size={16} /></span><b>분석 결과와 보완 제안을 다시 확인</b></div>
        <div><span><Icon name="mic" size={16} /></span><b>면접 답변과 피드백을 기록</b></div>
      </div>}
      <Preview />
      <p className="auth-preview-caption">
        {variant === 'signup'
          ? '가입하면 작성한 이력서와 역량 자료를 저장해 언제든 이어서 정리할 수 있어요.'
          : variant === 'recovery'
            ? '등록된 이메일로 본인 확인을 진행하고, 안전하게 계정을 다시 이용할 수 있어요.'
            : '로그인 후 이력서, 분석 결과와 면접 연습 기록을 한곳에서 이어서 확인할 수 있어요.'}
      </p>
    </aside>
  )
}
