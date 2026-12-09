import { useCallback, useEffect, useState } from 'react'
import { apiRequest, downloadResume } from './api'
import Icon from './Icons.jsx'

const emptyData = { resumes: [], jobs: [], documents: [], analyses: [], interviews: [] }
const resources = [
  ['resumes', '/resumes'],
  ['jobs', '/jobs'],
  ['documents', '/documents'],
  ['analyses', '/analyses'],
  ['interviews', '/interviews'],
]

function dateLabel(value) {
  if (!value) return '미정'
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' }).format(date)
}

function shortText(value, limit = 170) {
  const text = String(value || '').trim()
  return text.length > limit ? `${text.slice(0, limit)}…` : text
}

function Avatar({ user, large = false }) {
  if (user.photo_url) return <img className={`avatar ${large ? 'avatar-large' : ''}`} src={user.photo_url} alt={`${user.name} 프로필`} />
  return <span className={`avatar ${large ? 'avatar-large' : ''}`} aria-hidden="true">{user.name?.slice(0, 1) || '나'}</span>
}

function SectionHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-section-heading">
      <div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{description && <p>{description}</p>}</div>
      {action}
    </div>
  )
}

function DocumentPreviewModal({ title, subtitle, onClose, children }) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  return <div className="document-preview-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="document-preview-dialog" role="dialog" aria-modal="true" aria-label={`${title} 문서 미리보기`}>
      <header className="document-preview-header">
        <div><span className="eyebrow">DOCUMENT PREVIEW</span><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        <button className="document-preview-close" type="button" onClick={onClose} aria-label="미리보기 닫기">×</button>
      </header>
      <div className="document-preview-body">{children}</div>
    </section>
  </div>
}

function ResourceError({ error, onRetry }) {
  if (!error) return null
  return <div className="resource-error"><Icon name="alert" size={17} /><span>{error}</span>{onRetry && <button type="button" onClick={onRetry}>다시 불러오기</button>}</div>
}

function Overview({ user, data, onSelect }) {
  const metrics = [
    { label: '내 이력서', value: data.resumes.length, icon: 'file', tone: 'orange', section: 'resumes' },
    { label: '분석 결과', value: data.analyses.length, icon: 'chart', tone: 'lavender', section: 'analyses' },
    { label: '면접 연습', value: data.interviews.length, icon: 'mic', tone: 'green', section: 'interviews' },
  ]
  const journey = [
    { label: '이력서 정리', detail: '경험과 역량을 내 자료로 저장', count: data.resumes.length, section: 'resumes', icon: 'file' },
    { label: '요건 분석', detail: '강점과 보완할 역량 확인', count: data.analyses.length, section: 'analyses', icon: 'chart' },
    { label: '면접 연습', detail: '답변을 연습하고 피드백 저장', count: data.interviews.length, section: 'interviews', icon: 'mic' },
  ]
  const completedSteps = journey.filter((step) => step.count > 0).length

  return (
    <>
      <div className="welcome-card">
        <div className="welcome-copy"><span className="eyebrow eyebrow-light">MY RESUMEGAP <i /></span><h2>{user.name}님, 오늘의 준비를 이어가 볼까요?</h2><p>이력서부터 면접 연습까지, 나의 준비 기록을 한곳에서 관리해요.</p><button className="welcome-cta" type="button" onClick={() => onSelect('resumes')}>내 이력서 보기 <Icon name="arrow" size={16} /></button></div>
        <div className="welcome-illustration"><span className="welcome-ring ring-a" /><span className="welcome-ring ring-b" /><Icon name="check" size={31} /></div>
      </div>

      <div className="metric-grid">
        {metrics.map((metric) => <button className="metric-card" type="button" key={metric.label} onClick={() => onSelect(metric.section)}>
          <span className={`metric-icon metric-${metric.tone}`}><Icon name={metric.icon} size={20} /></span><span className="metric-label">{metric.label}</span><b>{metric.value}<small>건</small></b><span className="metric-link">자세히 <Icon name="chevron" size={14} /></span>
        </button>)}
      </div>

      <section className="journey-panel" aria-labelledby="journey-title">
        <div className="journey-heading"><div><span className="eyebrow">YOUR CAREER PATH</span><h3 id="journey-title">취업 준비 흐름</h3><p>필요한 단계를 하나씩 채워 보세요.</p></div><span className="journey-progress-label"><b>{completedSteps}</b> / 3 완료</span></div>
        <div className="journey-steps">
          {journey.map((step, index) => <button className={`journey-step ${step.count ? 'journey-step-done' : ''}`} type="button" key={step.section} onClick={() => onSelect(step.section)}>
            <span className="journey-step-index">{step.count ? <Icon name="check" size={16} /> : `0${index + 1}`}</span>
            <span className="journey-step-icon"><Icon name={step.icon} size={19} /></span>
            <span className="journey-step-copy"><small>STEP 0{index + 1}</small><b>{step.label}</b><span>{step.count ? `${step.count}건 저장됨` : step.detail}</span></span>
            <Icon className="journey-step-arrow" name="chevron" size={18} />
          </button>)}
        </div>
      </section>

      <section className="quick-start-section">
        <div className="quick-start-heading"><span className="eyebrow">KEEP MOVING</span><h3>빠른 작업</h3></div>
        <div className="quick-action-grid">
          <button className="quick-action" type="button" onClick={() => onSelect('resumes')}><span className="quick-action-icon quick-orange"><Icon name="file" /></span><span><b>내 이력서 확인</b><small>저장된 이력서를 보고 내보내기</small></span><Icon name="chevron" size={17} /></button>
          <button className="quick-action" type="button" onClick={() => onSelect('documents')}><span className="quick-action-icon quick-blue"><Icon name="edit" /></span><span><b>자소서 수정본 확인</b><small>원문과 수정 이력을 이어서 보기</small></span><Icon name="chevron" size={17} /></button>
          <button className="quick-action" type="button" onClick={() => onSelect('interviews')}><span className="quick-action-icon quick-lavender"><Icon name="mic" /></span><span><b>면접 연습 이어하기</b><small>저장된 답변과 피드백 확인</small></span><Icon name="chevron" size={17} /></button>
        </div>
      </section>
    </>
  )
}

function ResumeDetails({ resume }) {
  const sections = resume.sections || {}
  const groups = [
    ['학력', sections.education || []],
    ['경력', sections.experience || []],
    ['프로젝트', sections.projects || []],
    ['자격', sections.certifications || []],
    ['교육', sections.training || []],
    ['활동', sections.activities || []],
  ].filter(([, entries]) => entries.length > 0)
  if (!resume.summary && !resume.content && groups.length === 0 && !resume.skills?.length) return <div className="document-preview-empty">아직 등록된 이력서 내용이 없습니다.</div>

  return <div className="resume-detail-body">
      {resume.summary && <section><h4>요약</h4><p>{resume.summary}</p></section>}
      {resume.skills?.length > 0 && <section><h4>핵심 기술</h4><div className="skill-chips">{resume.skills.map((skill) => <span key={skill}>{skill}</span>)}</div></section>}
      {groups.map(([label, entries]) => <section key={label}>
        <h4>{label}</h4>
        <div className="resume-detail-list">{entries.map((entry, index) => {
          const title = entry.school || entry.company || entry.name || '항목'
          const period = [entry.start_date, entry.end_date].filter(Boolean).join(' – ')
          const meta = [entry.degree, entry.field_of_study, entry.role, entry.organization, entry.issuer, entry.institution, period].filter(Boolean).join(' · ')
          const descriptions = [
            entry.description,
            entry.team_result && `팀 성과: ${entry.team_result}`,
            entry.personal_contribution && `내 기여: ${entry.personal_contribution}`,
          ].filter(Boolean)
          const highlights = [...(entry.achievements || []), ...(entry.personal_contributions || []), ...(entry.skills || [])]
          return <article className="resume-detail-entry" key={`${title}-${index}`}>
            <b>{title}</b>
            {meta && <span>{meta}</span>}
            {descriptions.map((description, detailIndex) => <p key={detailIndex}>{description}</p>)}
            {highlights.length > 0 && <ul>{highlights.map((highlight, highlightIndex) => <li key={`${highlightIndex}-${highlight}`}>{highlight}</li>)}</ul>}
          </article>
        })}</div>
      </section>)}
      {resume.content && <section><h4>이력서 원문</h4><p className="resume-original-content">{resume.content}</p></section>}
  </div>
}

function ResumeCreateForm({ onCancel, onCreate }) {
  const initialForm = { name: '', headline: '', summary: '', content: '', skills: '', school: '', degree: '', field_of_study: '', company: '', role: '', experience: '', achievements: '' }
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    const hasCompany = Boolean(form.company.trim())
    const hasRole = Boolean(form.role.trim())
    if (hasCompany !== hasRole) {
      setError('경력을 입력하려면 회사명과 직무를 모두 입력해 주세요.')
      return
    }
    if (!form.school.trim() && (form.degree.trim() || form.field_of_study.trim())) {
      setError('학력 정보를 입력하려면 학교명을 함께 입력해 주세요.')
      return
    }
    if (!hasCompany && (form.experience.trim() || form.achievements.trim())) {
      setError('경력 설명이나 성과를 입력하려면 회사명과 직무를 함께 입력해 주세요.')
      return
    }
    const skills = form.skills.split(/[\n,]/).map((skill) => skill.trim()).filter(Boolean)
    const achievements = form.achievements.split('\n').map((item) => item.trim()).filter(Boolean)
    if (skills.length > 50 || achievements.length > 30) {
      setError('기술은 50개 이하, 성과는 30개 이하로 입력해 주세요.')
      return
    }
    setSaving(true)
    try {
      await onCreate({
        name: form.name.trim(), headline: form.headline.trim(), summary: form.summary,
        content: form.content,
        skills,
        sections: {
          education: form.school.trim() ? [{ school: form.school.trim(), degree: form.degree.trim(), field_of_study: form.field_of_study.trim() }] : [],
          experience: hasCompany ? [{ company: form.company.trim(), role: form.role.trim(), description: form.experience, achievements }] : [],
        },
      })
      setForm(initialForm)
      onCancel()
    } catch (createError) {
      setError(createError.message)
    } finally {
      setSaving(false)
    }
  }

  return <form className="panel add-resume-form" onSubmit={submit}>
    <div className="panel-heading"><div><span className="panel-icon orange-soft"><Icon name="plus" size={18} /></span><div><h3>이력서 등록</h3><p>학력, 경력, 보유 기술과 원문을 입력해 저장합니다.</p></div></div><button className="icon-button" type="button" onClick={onCancel} aria-label="닫기">×</button></div>
    {error && <div className="form-error" role="alert"><Icon name="alert" size={17} />{error}</div>}
    <div className="form-two-columns"><label className="field-label">이름<input name="name" value={form.name} onChange={change} maxLength={100} required /></label><label className="field-label">희망 직무<input name="headline" value={form.headline} onChange={change} maxLength={200} placeholder="예: 백엔드 개발자" /></label></div>
    <label className="field-label">요약<textarea name="summary" value={form.summary} onChange={change} maxLength={2000} rows={3} /></label>
    <div className="form-three-columns"><label className="field-label">학교<input name="school" value={form.school} onChange={change} maxLength={150} /></label><label className="field-label">학위<input name="degree" value={form.degree} onChange={change} maxLength={100} /></label><label className="field-label">전공<input name="field_of_study" value={form.field_of_study} onChange={change} maxLength={150} /></label></div>
    <div className="form-two-columns"><label className="field-label">회사<input name="company" value={form.company} onChange={change} maxLength={150} /></label><label className="field-label">직무<input name="role" value={form.role} onChange={change} maxLength={150} /></label></div>
    <label className="field-label">경력 설명<textarea name="experience" value={form.experience} onChange={change} maxLength={3000} rows={3} /></label>
    <label className="field-label">성과 (한 줄에 하나씩)<textarea name="achievements" value={form.achievements} onChange={change} maxLength={5000} rows={3} /></label>
    <label className="field-label">기술 (쉼표 또는 줄바꿈으로 구분)<input name="skills" value={form.skills} onChange={change} maxLength={2000} placeholder="예: Python, FastAPI, PostgreSQL" /></label>
    <label className="field-label">이력서 원문<textarea name="content" value={form.content} onChange={change} maxLength={20000} rows={6} /></label>
    <div className="form-actions"><button className="button button-outline button-small" type="button" onClick={onCancel}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '이력서 저장'}</button></div>
  </form>
}

function ResumeCard({ resume, onSave, onDownload, downloading, notify }) {
  const [editing, setEditing] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ name: resume.name, headline: resume.headline || '', summary: resume.summary || '', content: resume.content || '', skills: (resume.skills || []).join(', ') })
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      await onSave(resume.id, {
        name: form.name.trim(), headline: form.headline.trim(), summary: form.summary,
        content: form.content,
        skills: form.skills.split(',').map((skill) => skill.trim()).filter(Boolean),
      })
      setEditing(false)
    } catch (saveError) {
      notify(saveError.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  return <>
  <article className="resume-card" key={resume.id}>
    <div className="resume-card-top"><span className="resume-document-icon"><Icon name="file" size={23} /></span><span className="resume-tag">이력서</span></div>
    <h3>{resume.name}</h3><p className="resume-headline">{resume.headline || resume.summary || '제목이 등록되지 않았습니다.'}</p>
    {resume.file_name && <p className="resume-filename">원본 파일 · {resume.file_name}</p>}
    {resume.skills?.length > 0 ? <div className="skill-chips">{resume.skills.slice(0, 5).map((skill) => <span key={skill}>{skill}</span>)}{resume.skills.length > 5 && <span>+{resume.skills.length - 5}</span>}</div> : <div className="resume-no-skills">등록된 기술 정보가 없습니다.</div>}
    <button className="document-preview-button" type="button" onClick={() => setPreviewing(true)}><Icon name="file" size={16} /> 이력서 전체 보기</button>
    <div className="resume-card-footer"><span>{resume.sections?.experience?.length || 0}개 경력 · {resume.sections?.projects?.length || 0}개 프로젝트</span><div><button className="button button-outline button-small" type="button" onClick={() => onDownload(resume, 'pdf')} disabled={downloading.startsWith(resume.id)}>{downloading === `${resume.id}-pdf` ? '준비 중...' : 'PDF'}</button><button className="button button-outline button-small" type="button" onClick={() => onDownload(resume, 'docx')} disabled={downloading.startsWith(resume.id)}>{downloading === `${resume.id}-docx` ? '준비 중...' : 'Word'}</button></div></div>
    {editing ? <form className="resume-editor" onSubmit={submit}>
      <label className="field-label">이름<input name="name" value={form.name} onChange={change} maxLength={100} required /></label>
      <label className="field-label">제목<input name="headline" value={form.headline} onChange={change} maxLength={200} /></label>
      <label className="field-label">요약<textarea name="summary" value={form.summary} onChange={change} maxLength={2000} rows={3} /></label>
      <label className="field-label">기술 목록 <small className="field-help">쉼표로 구분해 입력하세요.</small><input name="skills" value={form.skills} onChange={change} maxLength={2000} /></label>
      <label className="field-label">이력서 원문<textarea name="content" value={form.content} onChange={change} maxLength={20000} rows={7} /></label>
      <div className="form-actions"><button className="button button-quiet button-small" type="button" onClick={() => setEditing(false)}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '이력서 저장'}</button></div>
    </form> : <button className="resume-edit-link" type="button" onClick={() => { setForm({ name: resume.name, headline: resume.headline || '', summary: resume.summary || '', content: resume.content || '', skills: (resume.skills || []).join(', ') }); setEditing(true) }}>이력서 수정 <Icon name="chevron" size={14} /></button>}
  </article>
  {previewing && <DocumentPreviewModal title={resume.name} subtitle={resume.headline || '이력서'} onClose={() => setPreviewing(false)}><ResumeDetails resume={resume} /></DocumentPreviewModal>}
  </>
}

function ResumesView({ resumes, error, onRetry, onSave, onCreate, notify }) {
  const [downloading, setDownloading] = useState('')
  const [adding, setAdding] = useState(false)
  const handleDownload = async (resume, format) => {
    setDownloading(`${resume.id}-${format}`)
    try {
      await downloadResume(resume.id, format)
      notify(`${format.toUpperCase()} 파일을 다운로드했습니다.`)
    } catch (downloadError) {
      notify(downloadError.message, 'error')
    } finally {
      setDownloading('')
    }
  }
  return <>
    <SectionHeading eyebrow="MY RESUMES" title="내 이력서" description="이력서를 등록하고 저장한 내용을 확인해 PDF 또는 Word로 내려받으세요." action={<button className="button button-primary" type="button" onClick={() => setAdding((value) => !value)}><Icon name="plus" size={17} /> 이력서 등록</button>} />
    <ResourceError error={error} onRetry={onRetry} />
    {adding && <ResumeCreateForm onCancel={() => setAdding(false)} onCreate={onCreate} />}
    {resumes.length ? <div className="resume-grid">{resumes.map((resume) => <ResumeCard resume={resume} key={resume.id} onSave={onSave} onDownload={handleDownload} downloading={downloading} notify={notify} />)}</div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="file" size={23} /></span><h3>저장된 이력서가 없습니다</h3><p>이력서를 등록하면 여기서 확인하고 파일로 내려받을 수 있습니다.</p><button className="button button-outline button-small" type="button" onClick={() => setAdding(true)}>첫 이력서 등록</button></div>}
  </>
}

function DocumentItem({ document, onSave, notify }) {
  const [editing, setEditing] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [content, setContent] = useState(document.content || '')
  const [reason, setReason] = useState(document.revision_reason || '')
  const [revisions, setRevisions] = useState(null)
  const [loadingRevisions, setLoadingRevisions] = useState(false)

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      await onSave(document.id, { content, revision_reason: reason })
      setEditing(false)
    } catch (saveError) {
      notify(saveError.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const toggleRevisions = async () => {
    if (revisions) { setRevisions(null); return }
    setLoadingRevisions(true)
    try {
      const result = await apiRequest(`/documents/${encodeURIComponent(document.id)}/revisions`)
      setRevisions(result)
    } catch (loadError) {
      notify(loadError.message, 'error')
    } finally {
      setLoadingRevisions(false)
    }
  }

  const kindLabel = document.kind === 'cover_letter' ? '자기소개서' : document.kind === 'resume_note' ? '이력서 메모' : '기타 문서'
  return <>
  <details className="document-card">
    <summary><span className="document-icon"><Icon name="edit" size={19} /></span><span className="document-summary"><span className="document-title-line"><b>{document.title}</b><em className="document-kind-tag">{kindLabel}</em></span><small>{document.revision_reason ? `수정 메모 · ${document.revision_reason}` : '저장된 문서'}</small><small className="document-excerpt">{shortText(document.content, 150) || '저장된 내용이 없습니다.'}</small></span><span className="document-date">{dateLabel(document.updated_at)}</span><Icon name="chevron" size={17} /></summary>
    <div className="document-detail">
      {editing ? <form className="document-editor" onSubmit={save}>
        <label className="field-label">수정 내용<textarea value={content} onChange={(event) => setContent(event.target.value)} maxLength={20000} rows={9} required /></label>
        <label className="field-label">수정 이유<input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} placeholder="예: 지원 직무에 맞춰 프로젝트 경험을 강조" /></label>
        <div className="form-actions"><button className="button button-quiet button-small" type="button" onClick={() => { setContent(document.content); setReason(document.revision_reason || ''); setEditing(false) }}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '수정 저장'}</button></div>
      </form> : <div className="document-content"><div><h4>현재 내용</h4><p>{document.content}</p></div>{document.original_content !== document.content && <div><h4>원문</h4><p>{document.original_content}</p></div>}<div className="document-actions"><button className="button button-primary button-small" type="button" onClick={() => setPreviewing(true)}>전체 화면으로 보기</button><button className="button button-outline button-small" type="button" onClick={() => { setContent(document.content); setReason(document.revision_reason || ''); setEditing(true) }}>문서 수정</button><button className="button button-quiet button-small" type="button" onClick={toggleRevisions}>{loadingRevisions ? '불러오는 중...' : revisions ? '수정 이력 닫기' : '수정 이력 보기'}</button></div></div>}
      {revisions && <div className="revision-list"><h4>수정 기록 {revisions.length}건</h4>{revisions.length ? revisions.map((revision) => <article className="revision-item" key={revision.id}><div><b>{dateLabel(revision.created_at)}</b><span>{revision.reason || '수정 이유 미입력'}</span></div><p><strong>이전 내용</strong> · {shortText(revision.previous_content, 240)}</p><p><strong>수정본</strong> · {shortText(revision.content, 420)}</p></article>) : <p className="revision-empty">아직 수정 이력이 없습니다.</p>}</div>}
    </div>
  </details>
  {previewing && <DocumentPreviewModal title={document.title} subtitle={document.kind === 'cover_letter' ? '자기소개서' : document.kind === 'resume_note' ? '이력서 메모' : '문서'} onClose={() => setPreviewing(false)}>
    <div className="document-reading-paper"><h3>현재 내용</h3><pre>{document.content}</pre></div>
    {document.original_content !== document.content && <div className="document-reading-paper document-reading-original"><h3>원문</h3><pre>{document.original_content}</pre></div>}
  </DocumentPreviewModal>}
  </>
}

function DocumentCreateForm({ onCreate, onCancel, notify }) {
  const [form, setForm] = useState({ title: '', kind: 'cover_letter', content: '', revision_reason: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onCreate({
        title: form.title.trim(), kind: form.kind,
        content: form.content, revision_reason: form.revision_reason.trim(),
      })
      onCancel()
    } catch (createError) {
      setError(createError.message)
      notify(createError.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  return <form className="panel add-document-form" onSubmit={submit}>
    <div className="panel-heading"><div><span className="panel-icon blue-soft"><Icon name="plus" size={18} /></span><div><h3>새 문서 저장</h3><p>자소서 원문과 수정 사유를 함께 기록합니다.</p></div></div><button className="icon-button" type="button" onClick={onCancel} aria-label="닫기">×</button></div>
    {error && <div className="form-error" role="alert"><Icon name="alert" size={17} />{error}</div>}
    <div className="form-two-columns"><label className="field-label">문서 제목<input name="title" value={form.title} onChange={change} maxLength={200} required placeholder="예: 백엔드 개발자 자기소개서" /></label><label className="field-label">문서 종류<select name="kind" value={form.kind} onChange={change}><option value="cover_letter">자기소개서</option><option value="resume_note">이력서 메모</option><option value="other">기타 문서</option></select></label></div>
    <label className="field-label">문서 내용<textarea name="content" value={form.content} onChange={change} maxLength={20000} rows={9} required /></label>
    <label className="field-label">작성 메모 (선택)<input name="revision_reason" value={form.revision_reason} onChange={change} maxLength={2000} placeholder="예: 지원 직무에 맞춘 첫 초안" /></label>
    <div className="form-actions"><button className="button button-outline button-small" type="button" onClick={onCancel}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '문서 저장'}</button></div>
  </form>
}

function DocumentsView({ documents, error, onRetry, onSave, onCreate, notify }) {
  const [adding, setAdding] = useState(false)
  const [filter, setFilter] = useState('all')
  const filters = [{ id: 'all', label: '전체' }, { id: 'cover_letter', label: '자기소개서' }, { id: 'resume_note', label: '이력서 메모' }, { id: 'other', label: '기타 문서' }]
  const filteredDocuments = filter === 'all' ? documents : documents.filter((document) => document.kind === filter)
  return <>
    <SectionHeading eyebrow="MY DOCUMENTS" title="자소서와 문서" description="원문, 수정본, 수정 이유를 저장된 기록으로 확인하세요." action={<button className="button button-primary" type="button" onClick={() => setAdding((value) => !value)}><Icon name="plus" size={17} /> 문서 추가</button>} />
    <ResourceError error={error} onRetry={onRetry} />
    {adding && <DocumentCreateForm onCreate={onCreate} onCancel={() => setAdding(false)} notify={notify} />}
    {documents.length > 0 && <div className="document-library-bar"><div><b>내 문서 보관함</b><span>총 {documents.length}개</span></div><div className="document-filter-list" role="group" aria-label="문서 종류 필터">{filters.map((item) => <button type="button" key={item.id} className={filter === item.id ? 'active' : ''} onClick={() => setFilter(item.id)}>{item.label}{item.id === 'all' ? ` ${documents.length}` : ` ${documents.filter((document) => document.kind === item.id).length}`}</button>)}</div></div>}
    {documents.length ? filteredDocuments.length ? <div className="document-list">{filteredDocuments.map((document) => <DocumentItem document={document} key={document.id} onSave={onSave} notify={notify} />)}</div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="edit" size={23} /></span><h3>이 종류로 저장된 문서가 없습니다</h3><p>다른 종류를 선택하거나 새 문서를 저장해 보세요.</p></div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="edit" size={23} /></span><h3>저장된 문서가 없습니다</h3><p>자소서 초안을 저장하면 수정 이력과 함께 확인할 수 있습니다.</p><button className="button button-outline button-small" type="button" onClick={() => setAdding(true)}>첫 문서 저장</button></div>}
  </>
}

function AnalysisCreateForm({ resumes, onCreated, onSelectSection, notify }) {
  const initialForm = { resume_id: '', company: '', title: '', content: '', required_skills: '', required_qualifications: '', preferred_qualifications: '', motivation_statement: '' }
  const [form, setForm] = useState(initialForm)
  const [savedJob, setSavedJob] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  const splitList = (value) => value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    const requiredSkills = splitList(form.required_skills)
    const requiredQualifications = splitList(form.required_qualifications)
    const preferredQualifications = splitList(form.preferred_qualifications)
    if (!form.company.trim() || !form.title.trim() || !form.content.trim()) {
      setError('회사명, 직무, 공고 원문을 입력해 주세요.')
      return
    }
    if (requiredSkills.length > 50 || requiredQualifications.length > 100 || preferredQualifications.length > 100) {
      setError('필수 역량은 50개, 필수·우대 요건은 각각 100개 이하로 입력해 주세요.')
      return
    }
    setSaving(true)
    try {
      let job = savedJob
      if (!job) {
        job = await apiRequest('/jobs', {
          method: 'POST',
          body: {
            company: form.company.trim(), title: form.title.trim(),
            description: form.content.slice(0, 5000), content: form.content,
            required_skills: requiredSkills,
            required_qualifications: requiredQualifications,
            preferred_qualifications: preferredQualifications,
          },
        })
        setSavedJob(job)
      }
      await apiRequest('/analyses', {
        method: 'POST',
        body: { resume_id: form.resume_id, job_id: job.id, motivation_statement: form.motivation_statement.trim() || null },
      })
      await onCreated()
      setForm(initialForm)
      setSavedJob(null)
      notify('공고를 저장하고 분석 결과를 만들었습니다.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return <form className="panel add-analysis-form" onSubmit={submit}>
    <div className="panel-heading"><div><span className="panel-icon blue-soft"><Icon name="chart" size={18} /></span><div><h3>공고 등록 및 분석</h3><p>이력서와 공고 내용을 바탕으로 요건별 근거를 확인합니다.</p></div></div></div>
    {error && <div className="form-error" role="alert"><Icon name="alert" size={17} />{error}</div>}
    {savedJob && <div className="form-notice" role="status"><Icon name="check" size={17} /><span>공고를 저장했습니다. 분석 요청을 다시 시도할 수 있어요.</span><button type="button" onClick={() => setSavedJob(null)}>새 공고 입력</button></div>}
    {!resumes.length && <div className="form-notice" role="status"><Icon name="alert" size={17} /><span>분석할 이력서가 먼저 필요합니다.</span><button type="button" onClick={() => onSelectSection('resumes')}>이력서 등록</button></div>}
    <label className="field-label">분석할 이력서<select name="resume_id" value={form.resume_id} onChange={change} required><option value="">이력서를 선택하세요</option>{resumes.map((resume) => <option value={resume.id} key={resume.id}>{resume.name}{resume.headline ? ` · ${resume.headline}` : ''}</option>)}</select></label>
    <div className="form-two-columns"><label className="field-label">회사명<input name="company" value={form.company} onChange={change} maxLength={150} required disabled={Boolean(savedJob)} /></label><label className="field-label">채용 직무<input name="title" value={form.title} onChange={change} maxLength={150} required disabled={Boolean(savedJob)} /></label></div>
    <label className="field-label">공고 원문<textarea name="content" value={form.content} onChange={change} maxLength={20000} rows={6} required disabled={Boolean(savedJob)} /></label>
    <div className="form-two-columns"><label className="field-label">필수 역량 (쉼표 또는 줄바꿈)<textarea name="required_skills" value={form.required_skills} onChange={change} maxLength={5000} rows={3} disabled={Boolean(savedJob)} /></label><label className="field-label">필수 요건 (쉼표 또는 줄바꿈)<textarea name="required_qualifications" value={form.required_qualifications} onChange={change} maxLength={5000} rows={3} disabled={Boolean(savedJob)} /></label></div>
    <label className="field-label">우대 요건 (쉼표 또는 줄바꿈)<textarea name="preferred_qualifications" value={form.preferred_qualifications} onChange={change} maxLength={5000} rows={3} disabled={Boolean(savedJob)} /></label>
    <label className="field-label">지원 동기 초안 (선택)<textarea name="motivation_statement" value={form.motivation_statement} onChange={change} maxLength={5000} rows={3} /></label>
    <div className="form-actions"><button className="button button-primary button-small" type="submit" disabled={saving || !resumes.length}>{saving ? '분석 중...' : '공고 저장 후 분석'}</button></div>
  </form>
}

function AnalysesView({ analyses, jobs, resumes, error, onRetry, onCreated, onSelectSection, notify }) {
  const [adding, setAdding] = useState(false)
  const statusLabels = { matched: '충족', partial: '일부 충족', missing: '미충족', review: '확인 필요' }
  const categoryLabels = { required_skill: '필수 역량', required_qualification: '필수 요건', preferred_qualification: '우대 요건' }
  return <>
    <SectionHeading eyebrow="MATCH HISTORY" title="분석 결과" description="공고를 등록해 이력서와 분석하고, 요건별 근거와 보완 제안을 확인하세요. 점수는 합격 가능성을 뜻하지 않습니다." action={<button className="button button-primary" type="button" onClick={() => setAdding((value) => !value)}><Icon name="plus" size={17} /> 공고 분석</button>} />
    <ResourceError error={error} onRetry={onRetry} />
    {adding && <AnalysisCreateForm resumes={resumes} onCreated={onCreated} onSelectSection={onSelectSection} notify={notify} />}
    {analyses.length ? <div className="analysis-list">{analyses.map((analysis) => {
      const job = jobs.find((item) => item.id === analysis.job_id)
      const resume = resumes.find((item) => item.id === analysis.resume_id)
      return <article className="analysis-card" key={analysis.id}>
      <div className="analysis-score"><b>{analysis.match_score}<small>%</small></b><span>요건 일치 참고값</span></div>
      <div className="analysis-details"><div className="analysis-title-row"><h3>{job ? `${job.company} · ${job.title}` : '이력서 분석'}</h3><span>{analysis.created_at ? dateLabel(analysis.created_at) : '저장된 결과'}</span></div>
        {resume && <p className="analysis-resume-label">분석한 이력서 · {resume.name}</p>}
        <div className="analysis-pills"><span className="pill-positive">일치 {analysis.matched_skills?.length || 0}</span><span className="pill-warning">보완 {analysis.missing_skills?.length || 0}</span><span className="pill-neutral">요건 {analysis.requirement_matches?.length || 0}</span></div>
        {analysis.missing_skills?.length > 0 && <p className="analysis-missing">부족한 역량 · {analysis.missing_skills.join(', ')}</p>}
        {analysis.recommendations?.length > 0 && <ul className="recommendation-list">{analysis.recommendations.slice(0, 3).map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>}
        <div className="fit-line"><span>문화 적합 참고</span><b>{analysis.culture_fit?.status === 'assessed' ? `${analysis.culture_fit.score ?? 0}%` : analysis.culture_fit?.status === 'review' ? '확인 필요' : '정보 부족'}</b><span>지원 동기 참고</span><b>{analysis.motivation_fit?.status === 'assessed' ? `${analysis.motivation_fit.score ?? 0}%` : analysis.motivation_fit?.status === 'review' ? '확인 필요' : '정보 부족'}</b></div>
        {(analysis.requirement_matches?.length > 0 || analysis.evidence?.length > 0) && <details className="analysis-evidence">
          <summary>조건별 판단 근거 보기</summary>
          {analysis.requirement_matches?.length > 0 && <div className="requirement-match-list">{analysis.requirement_matches.map((match, index) => <article className="requirement-match" key={`${index}-${match.criterion}`}>
            <div><b>{match.criterion}</b><span>{categoryLabels[match.category] || '요건'} · <em className={`requirement-status status-${match.status}`}>{statusLabels[match.status] || '확인 필요'}</em></span></div>
            {match.evidence?.length > 0 ? <ul>{match.evidence.map((item, evidenceIndex) => <li key={`${evidenceIndex}-${item}`}>{item}</li>)}</ul> : <p>이력서에서 확인 가능한 근거가 없습니다.</p>}
          </article>)}</div>}
          {analysis.evidence?.length > 0 && <div className="skill-evidence-list"><h4>역량 근거</h4>{analysis.evidence.map((item, index) => <article key={`${index}-${item.skill}`}><b>{item.skill}</b><span>{item.source_section}</span><p>{item.resume_evidence}</p><small>공고 요건 · {item.job_requirement}</small></article>)}</div>}
        </details>}
      </div>
    </article>})}</div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="chart" size={23} /></span><h3>저장된 분석이 없습니다</h3><p>이력서와 공고를 분석하면 결과와 제안이 여기에 저장됩니다.</p><button className="button button-outline button-small" type="button" onClick={() => setAdding(true)}>첫 공고 분석 시작</button></div>}
  </>
}

function InterviewCreateForm({ jobs, resumes, onCreate, onCancel }) {
  const [form, setForm] = useState({ job_id: '', resume_id: '', mode: 'competency' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onCreate({
        job_id: form.job_id,
        resume_id: form.resume_id,
        mode: form.mode,
      })
      onCancel()
    } catch (createError) {
      setError(createError.message)
    } finally {
      setSaving(false)
    }
  }
  return <form className="panel add-interview-form" onSubmit={submit}>
    <div className="panel-heading"><div><span className="panel-icon lavender-soft"><Icon name="mic" size={18} /></span><div><h3>새 면접 연습</h3><p>분석에 사용한 직무 정보와 이력서를 연결해 질문을 만들 수 있습니다.</p></div></div><button className="icon-button" type="button" onClick={onCancel} aria-label="닫기">×</button></div>
    {error && <div className="form-error" role="alert"><Icon name="alert" size={17} />{error}</div>}
    <label className="field-label">채용 공고<select name="job_id" value={form.job_id} onChange={change} required><option value="">저장된 공고 선택</option>{jobs.map((job) => <option value={job.id} key={job.id}>{job.company} · {job.title}</option>)}</select></label>
    <div className="form-two-columns"><label className="field-label">내 이력서<select name="resume_id" value={form.resume_id} onChange={change} required><option value="">저장된 이력서 선택</option>{resumes.map((resume) => <option value={resume.id} key={resume.id}>{resume.name}{resume.headline ? ` · ${resume.headline}` : ''}</option>)}</select></label><label className="field-label">연습 방식<select name="mode" value={form.mode} onChange={change}><option value="competency">직무 역량</option><option value="star">STAR 답변</option><option value="follow_up">역량 갭</option></select></label></div>
    <div className="form-actions"><button className="button button-outline button-small" type="button" onClick={onCancel}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '질문 만드는 중...' : '연습 시작'}</button></div>
  </form>
}

function InterviewSession({ interview, onSave, notify }) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [answers, setAnswers] = useState({})
  const existingAnswer = (questionId) => interview.answers?.find((answer) => answer.question_id === questionId) || {}
  const beginEdit = () => {
    setAnswers(Object.fromEntries((interview.questions || []).map((question) => {
      const answer = existingAnswer(question.id)
      return [question.id, { answer: answer.answer || '', follow_up_answer: answer.follow_up_answer || '', follow_up_prompt: answer.follow_up_prompt || '' }]
    })))
    setEditing(true)
  }
  const changeAnswer = (questionId, field, value) => setAnswers((current) => ({
    ...current,
    [questionId]: { ...(current[questionId] || {}), [field]: value },
  }))
  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      await onSave(interview.id, {
        answers: interview.questions.map((question) => ({
          question_id: question.id,
          answer: answers[question.id]?.answer || '',
          follow_up_answer: answers[question.id]?.follow_up_answer || '',
          follow_up_prompt: answers[question.id]?.follow_up_prompt || null,
        })),
      })
      setEditing(false)
      notify('면접 답변과 피드백을 저장했습니다.')
    } catch (saveError) {
      notify(saveError.message, 'error')
    } finally {
      setSaving(false)
    }
  }
  const modeLabel = { star: 'STAR 면접', competency: '직무 기술 면접', follow_up: '역량 갭 면접' }
  const answersCount = interview.answers?.filter((answer) => answer.answer || answer.follow_up_answer).length || 0
  return <details className="interview-card">
    <summary><span className="interview-icon"><Icon name="mic" size={20} /></span><span className="interview-summary"><b>{modeLabel[interview.mode] || '면접 연습'}</b><small>{dateLabel(interview.updated_at)} · 답변 {answersCount}개</small></span><span className="interview-question-count">질문 {interview.questions?.length || 0}</span><Icon name="chevron" size={17} /></summary>
    {editing ? <form className="interview-answer-list interview-answer-editor" onSubmit={submit}>
      {interview.questions?.map((question, index) => <div className="interview-answer" key={question.id}>
        <b>{index + 1}. {question.prompt}</b>{question.focus_skill && <small>중점 역량 · {question.focus_skill}</small>}
        <label className="field-label">내 답변<textarea value={answers[question.id]?.answer || ''} onChange={(event) => changeAnswer(question.id, 'answer', event.target.value)} maxLength={5000} rows={5} /></label>
        <label className="field-label">후속 질문 · {answers[question.id]?.follow_up_prompt || question.follow_up_prompt}<textarea value={answers[question.id]?.follow_up_answer || ''} onChange={(event) => changeAnswer(question.id, 'follow_up_answer', event.target.value)} maxLength={5000} rows={3} /></label>
      </div>)}
      <div className="form-actions"><button className="button button-quiet button-small" type="button" onClick={() => setEditing(false)}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '답변 저장 및 피드백 받기'}</button></div>
    </form> : <div className="interview-answer-list">
      {interview.questions?.map((question) => {
        const answer = existingAnswer(question.id)
        if (!answer.answer && !answer.follow_up_answer) return <div className="interview-answer" key={question.id}><b>{question.prompt}</b><p className="muted">아직 답변을 저장하지 않았습니다.</p></div>
        return <div className="interview-answer" key={question.id}><b>{question.prompt}</b><p>{answer.answer || '답변이 비어 있습니다.'}</p>{answer.follow_up_prompt && <p><strong>꼬리 질문</strong> · {answer.follow_up_prompt}</p>}{answer.follow_up_answer && <p><strong>후속 답변</strong> · {answer.follow_up_answer}</p>}{answer.feedback && <div className="feedback-tags"><span className={answer.feedback.role_contribution_present ? 'tag-ok' : 'tag-check'}>본인 역할 {answer.feedback.role_contribution_present ? '포함' : '보완'}</span><span className={answer.feedback.measurable_result_present ? 'tag-ok' : 'tag-check'}>수치 결과 {answer.feedback.measurable_result_present ? '포함' : '보완'}</span><span className="tag-neutral">직무 연관성 {answer.feedback.job_relevance === 'high' ? '높음' : answer.feedback.job_relevance === 'some' ? '일부' : '확인 필요'}</span>{answer.feedback.suggestions?.length > 0 && <ul>{answer.feedback.suggestions.slice(0, 3).map((suggestion) => <li key={suggestion}>{suggestion}</li>)}</ul>}</div>}</div>
      })}
      <div className="form-actions"><button className="button button-outline button-small" type="button" onClick={beginEdit}>{answersCount ? '답변 수정' : '답변 작성'}</button></div>
    </div>}
  </details>
}

function InterviewsView({ interviews, jobs, resumes, error, onRetry, onCreate, onSave, notify }) {
  const [adding, setAdding] = useState(false)
  return <>
    <SectionHeading eyebrow="INTERVIEW PRACTICE" title="면접 연습 기록" description="질문에 답하고, 저장된 직무 연관성 및 STAR 피드백을 살펴보세요." action={<button className="button button-primary" type="button" onClick={() => setAdding((value) => !value)}><Icon name="plus" size={17} /> 연습 시작</button>} />
    <ResourceError error={error} onRetry={onRetry} />
    {adding && <InterviewCreateForm jobs={jobs} resumes={resumes} onCreate={onCreate} onCancel={() => setAdding(false)} />}
    {interviews.length ? <div className="interview-list">{interviews.map((interview) => <InterviewSession key={interview.id} interview={interview} onSave={onSave} notify={notify} />)}</div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="mic" size={23} /></span><h3>면접 연습 기록이 없습니다</h3><p>연습 세션을 시작하고 답변을 저장해 피드백을 확인하세요.</p><button className="button button-outline button-small" type="button" onClick={() => setAdding(true)}>첫 연습 시작</button></div>}
  </>
}

function ProfileView({ user, onUserUpdate, notify }) {
  const [form, setForm] = useState({ name: user.name || '', phone: user.phone || '', location: user.location || '', birth_date: user.birth_date || '', photo_url: user.photo_url || '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const updated = await apiRequest('/auth/profile', {
        method: 'PATCH',
        body: {
          name: form.name.trim(), phone: form.phone.trim() || null,
          location: form.location.trim() || null, birth_date: form.birth_date || null,
          photo_url: form.photo_url.trim() || null,
        },
      })
      onUserUpdate(updated)
      notify('프로필을 저장했습니다.')
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }

  return <>
    <SectionHeading eyebrow="ACCOUNT SETTINGS" title="내 프로필" description="계정 정보를 관리합니다. 생년월일과 사진은 선택 입력입니다." />
    {error && <div className="form-error profile-error" role="alert"><Icon name="alert" size={18} />{error}</div>}
    <form className="panel profile-form" onSubmit={submit}>
      <div className="profile-form-top"><Avatar user={user} large /><div><h3>기본 정보</h3><p>회원 계정에 저장되는 프로필 정보입니다.</p></div></div>
      <label className="field-label">이름<input name="name" value={form.name} onChange={change} maxLength={100} required /></label>
      <label className="field-label">이메일<input value={user.email} readOnly disabled /><small className="field-help">이메일 변경은 현재 지원하지 않습니다.</small></label>
      <div className="form-two-columns"><label className="field-label">연락처<input name="phone" type="tel" value={form.phone} onChange={change} maxLength={40} placeholder="선택 입력" /></label><label className="field-label">위치<input name="location" value={form.location} onChange={change} maxLength={150} placeholder="예: 서울" /></label></div>
      <div className="form-two-columns"><label className="field-label">생년월일<input name="birth_date" type="date" value={form.birth_date} onChange={change} /></label><label className="field-label">프로필 사진 URL<input name="photo_url" type="url" value={form.photo_url} onChange={change} placeholder="https://..." /></label></div>
      <div className="privacy-inline"><Icon name="check" size={16} /><span>주민등록번호는 수집하지 않습니다. 생년월일은 선택 항목입니다.</span></div>
      <div className="form-actions"><button className="button button-primary" type="submit" disabled={saving}>{saving ? '저장 중...' : '변경사항 저장'}</button></div>
    </form>
  </>
}

const navItems = [
  ['overview', '한눈에 보기', 'grid'],
  ['resumes', '내 이력서', 'file'], ['documents', '자소서·문서', 'edit'],
  ['analyses', '분석 결과', 'chart'], ['interviews', '면접 연습', 'mic'],
  ['profile', '프로필 설정', 'user'],
]

export default function MyPage({ user, onUserUpdate, onReauth }) {
  const [section, setSection] = useState('overview')
  const [data, setData] = useState(emptyData)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(true)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [toast, setToast] = useState(null)

  const loadData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    const results = await Promise.allSettled(resources.map(([, path]) => apiRequest(path)))
    const nextData = { ...emptyData }
    const nextErrors = {}
    let expired = false
    results.forEach((result, index) => {
      const [key] = resources[index]
      if (result.status === 'fulfilled') nextData[key] = result.value
      else {
        nextErrors[key] = result.reason.message
        if (result.reason.status === 401) expired = true
      }
    })
    setData(nextData)
    setErrors(nextErrors)
    setSessionExpired(expired)
    setLoading(false)
  }, [])

  // The effect starts an asynchronous API sync; state updates happen after the responses settle.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => { void loadData(false) }, [loadData])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(null), 3600)
    return () => window.clearTimeout(timer)
  }, [toast])

  const notify = (message, type = 'success') => setToast({ message, type })
  const retry = () => { void loadData() }
  const createResume = async (payload) => {
    await apiRequest('/resumes', { method: 'POST', body: payload })
    notify('이력서를 저장했습니다.')
    await loadData()
  }
  const updateDocument = async (id, payload) => {
    await apiRequest(`/documents/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload })
    notify('문서를 수정하고 이력을 저장했습니다.')
    await loadData()
  }
  const createDocument = async (payload) => {
    await apiRequest('/documents', { method: 'POST', body: payload })
    notify('문서를 저장했습니다.')
    await loadData()
  }
  const updateResume = async (id, payload) => {
    await apiRequest(`/resumes/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload })
    notify('이력서를 수정했습니다.')
    await loadData()
  }
  const refreshAfterAnalysis = async () => { await loadData() }
  const createInterview = async (payload) => {
    await apiRequest('/interviews', { method: 'POST', body: payload })
    notify('면접 연습 세션을 만들었습니다.')
    await loadData()
  }
  const updateInterview = async (id, payload) => {
    await apiRequest(`/interviews/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload })
    await loadData()
  }

  const selectedNav = navItems.find(([id]) => id === section) || navItems[0]
  return (
    <main className="mypage-shell">
      <div className="mypage-container">
        <aside className="mypage-sidebar">
          <div className="sidebar-profile"><Avatar user={user} large /><div><b>{user.name}</b><span>회원 계정</span></div></div>
          <div className="sidebar-label">MY WORKSPACE</div>
          <nav className="workspace-nav" aria-label="마이페이지 메뉴">{navItems.map(([id, label, icon]) => <button className={`workspace-nav-item ${section === id ? 'selected' : ''}`} type="button" key={id} onClick={() => setSection(id)} aria-current={section === id ? 'page' : undefined}><Icon name={icon} size={19} /><span>{label}</span></button>)}</nav>
          <div className="sidebar-help"><span className="help-spark">✦</span><b>결과는 참고 자료예요</b><p>분석과 피드백은 준비를 돕기 위한 정보이며, 채용 결과를 단정하지 않습니다.</p></div>
        </aside>

        <div className="mypage-content">
          <div className="mypage-topline"><div className="breadcrumb"><span>Workspace</span><Icon name="chevron" size={14} /><b>{selectedNav[1]}</b></div><div className="topline-right"><span className="sync-label"><span /> 저장 계정</span><button className="icon-button refresh-button" type="button" onClick={retry} disabled={loading} aria-label="자료 새로고침" title="새로고침"><span className={loading ? 'refresh-spinning' : ''}>↻</span></button></div></div>
          {sessionExpired && <div className="session-alert" role="alert"><Icon name="alert" size={18} /><span>로그인 정보가 만료되었습니다. 다시 로그인해 주세요.</span><button type="button" onClick={onReauth}>다시 로그인</button></div>}
          {loading && <div className="loading-line"><span className="loader loader-small" /> 저장한 자료를 불러오는 중...</div>}

          {section === 'overview' && <Overview user={user} data={data} onSelect={setSection} />}
          {section === 'resumes' && <ResumesView resumes={data.resumes} error={errors.resumes} onRetry={retry} onSave={updateResume} onCreate={createResume} notify={notify} />}
          {section === 'documents' && <DocumentsView documents={data.documents} error={errors.documents} onRetry={retry} onSave={updateDocument} onCreate={createDocument} notify={notify} />}
          {section === 'analyses' && <AnalysesView analyses={data.analyses} jobs={data.jobs} resumes={data.resumes} error={errors.analyses} onRetry={retry} onCreated={refreshAfterAnalysis} onSelectSection={setSection} notify={notify} />}
          {section === 'interviews' && <InterviewsView interviews={data.interviews} jobs={data.jobs} resumes={data.resumes} error={errors.interviews} onRetry={retry} onCreate={createInterview} onSave={updateInterview} notify={notify} />}
          {section === 'profile' && <ProfileView user={user} onUserUpdate={onUserUpdate} notify={notify} />}
        </div>
      </div>
      {toast && <div className={`toast toast-${toast.type}`} role="status"><Icon name={toast.type === 'error' ? 'alert' : 'check'} size={18} />{toast.message}</div>}
    </main>
  )
}
