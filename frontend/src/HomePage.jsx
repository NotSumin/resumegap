import Icon from './Icons.jsx'

const features = [
  { icon: 'file', title: '이력서와 자소서', text: '학력·경력·프로젝트를 정리하고 문서 수정 이력을 이어갑니다.' },
  { icon: 'chart', title: '요건별 매칭', text: '필수·우대 조건별 근거와 보완할 역량을 확인합니다.' },
  { icon: 'briefcase', title: '지원 현황', text: '지원 단계, 마감일, 다음 할 일을 한눈에 관리합니다.' },
  { icon: 'mic', title: '면접 연습', text: 'STAR 답변과 직무 연관성을 돌아보고 다음 답변에 반영합니다.' },
]

export default function HomePage({ onNavigate, user }) {
  return (
    <main className="home-page">
      <section className="home-hero">
        <div className="home-hero-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> 취업 준비를 한곳에서</span>
          <h1>준비 과정을 정리하고<br /><span>다음 기회를 준비하세요.</span></h1>
          <p>이력서와 채용 공고를 비교하고, 지원 일정과 면접 연습까지 이어서 관리할 수 있어요.</p>
          <div className="button-row">
            <button className="button button-primary button-large" type="button" onClick={() => onNavigate(user ? '/mypage' : '/signup')}>
              {user ? '마이페이지 열기' : '무료로 시작하기'} <Icon name="arrow" size={18} />
            </button>
            {!user && <button className="button button-outline button-large" type="button" onClick={() => onNavigate('/login')}>로그인</button>}
          </div>
          <div className="home-promise"><Icon name="check" size={16} /> 회원은 준비 자료와 지원 현황을 계정에 저장해 이어서 볼 수 있어요.</div>
        </div>

        <div className="home-preview" aria-label="ResumeGap 마이페이지 미리보기">
          <div className="preview-top"><span className="preview-avatar">R</span><div><b>나의 취업 준비</b><small>오늘도 한 걸음씩</small></div><span className="preview-menu"><i /><i /><i /></span></div>
          <div className="preview-progress"><div><span>이번 주 준비 현황</span><b>3 / 5</b></div><div className="progress-track"><span /></div></div>
          <div className="preview-items">
            <div className="preview-item complete"><span className="preview-check"><Icon name="check" size={13} /></span><span><b>이력서 업데이트</b><small>프로젝트 경험 추가</small></span><em>완료</em></div>
            <div className="preview-item"><span className="preview-icon"><Icon name="chart" size={17} /></span><span><b>공고 요건 확인</b><small>필수 역량 4개 일치</small></span><Icon name="chevron" size={16} /></div>
            <div className="preview-item"><span className="preview-icon orange"><Icon name="calendar" size={17} /></span><span><b>지원 마감일</b><small>좋은회사 · 12월 20일</small></span><span className="preview-alert">D-5</span></div>
          </div>
          <div className="preview-footer"><span className="preview-spark">✦</span><span>근거를 확인하고, 내가 직접 결정해요.</span></div>
          <span className="preview-floating floating-one"><Icon name="check" size={17} /></span>
          <span className="preview-floating floating-two"><Icon name="chart" size={17} /></span>
        </div>
        <div className="hero-decoration decoration-one" /><div className="hero-decoration decoration-two" />
      </section>

      <section className="home-features section-container" id="features">
        <div className="section-heading">
          <span className="eyebrow">YOUR JOB SEARCH, ORGANIZED</span>
          <h2>취업 준비의 흐름을<br className="mobile-break" /> 한눈에</h2>
          <p>흩어져 있던 준비 자료와 일정을 하나의 흐름으로 연결합니다.</p>
        </div>
        <div className="feature-grid">
          {features.map((feature, index) => (
            <article className="feature-card" key={feature.title}>
              <span className={`feature-icon feature-icon-${index}`}><Icon name={feature.icon} size={22} /></span>
              <span className="feature-index">0{index + 1}</span>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="home-cta section-container">
        <div><span className="eyebrow eyebrow-light">READY WHEN YOU ARE</span><h2>준비한 자료를<br />한곳에 모아보세요.</h2></div>
        <button className="button button-light button-large" type="button" onClick={() => onNavigate(user ? '/mypage' : '/signup')}>
          {user ? '내 준비 현황 확인' : '회원가입하고 저장하기'} <Icon name="arrow" size={18} />
        </button>
      </section>
    </main>
  )
}
