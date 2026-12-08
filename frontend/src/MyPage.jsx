import { useCallback, useEffect, useState } from 'react'
import { apiRequest, downloadResume } from './api'
import Icon from './Icons.jsx'

const stages = [
  ['saved', '저장'], ['interest', '관심'], ['applied', '지원 완료'],
  ['document_passed', '서류 합격'], ['interview_scheduled', '면접 예정'],
  ['interview', '면접 진행'], ['awaiting_result', '결과 대기'],
  ['offer', '최종 제안'], ['rejected', '불합격'], ['withdrawn', '지원 취소'],
]
const stageLabel = Object.fromEntries(stages)
const emptyData = { dashboard: null, applications: [], resumes: [], jobs: [], documents: [], analyses: [], interviews: [] }
const resources = [
  ['dashboard', '/dashboard?within_days=14'],
  ['applications', '/applications'],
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

function ResourceError({ error, onRetry }) {
  if (!error) return null
  return <div className="resource-error"><Icon name="alert" size={17} /><span>{error}</span>{onRetry && <button type="button" onClick={onRetry}>다시 불러오기</button>}</div>
}

function Overview({ user, data, errors, onSelect }) {
  const dashboard = data.dashboard
  const deadlineAlerts = dashboard?.deadline_alerts || []
  const upcoming = dashboard?.upcoming_actions || []
  const metrics = [
    { label: '지원 중인 공고', value: dashboard?.application_count ?? data.applications.length, icon: 'briefcase', tone: 'blue' },
    { label: '내 이력서', value: data.resumes.length, icon: 'file', tone: 'orange' },
    { label: '분석 결과', value: data.analyses.length, icon: 'chart', tone: 'lavender' },
    { label: '면접 연습', value: data.interviews.length, icon: 'mic', tone: 'green' },
  ]
  const counts = dashboard?.stage_counts || {}
  const activeStages = stages.slice(0, 8).filter(([key]) => (counts[key] || 0) > 0)

  return (
    <>
      <div className="welcome-card">
        <div><span className="eyebrow eyebrow-light">MY RESUMEGAP</span><h2>{user.name}님, 준비 현황을 확인해 보세요.</h2><p>저장한 자료와 다음 할 일을 한곳에서 이어갈 수 있어요.</p></div>
        <div className="welcome-illustration"><span className="welcome-ring ring-a" /><span className="welcome-ring ring-b" /><Icon name="check" size={31} /></div>
      </div>

      <ResourceError error={errors.dashboard} />
      <div className="metric-grid">
        {metrics.map((metric) => <button className="metric-card" type="button" key={metric.label} onClick={() => onSelect(metric.label === '지원 중인 공고' ? 'applications' : metric.label === '내 이력서' ? 'resumes' : metric.label === '분석 결과' ? 'analyses' : 'interviews')}>
          <span className={`metric-icon metric-${metric.tone}`}><Icon name={metric.icon} size={20} /></span><span className="metric-label">{metric.label}</span><b>{metric.value}<small>건</small></b><span className="metric-link">자세히 <Icon name="chevron" size={14} /></span>
        </button>)}
      </div>

      <div className="overview-grid">
        <section className="panel deadline-panel">
          <div className="panel-heading"><div><span className="panel-icon orange-soft"><Icon name="calendar" size={18} /></span><div><h3>다가오는 일정</h3><p>마감일과 다음 할 일을 놓치지 않도록</p></div></div><button className="text-link" type="button" onClick={() => onSelect('applications')}>지원 관리 <Icon name="arrow" size={15} /></button></div>
          {deadlineAlerts.length === 0 && upcoming.length === 0 ? (
            <div className="empty-state compact"><span className="empty-icon"><Icon name="check" size={20} /></span><b>등록된 임박 일정이 없어요</b><p>지원 건을 추가하면 여기서 마감일을 확인할 수 있습니다.</p></div>
          ) : (
            <div className="schedule-list">
              {[...deadlineAlerts.map((item) => ({ ...item, scheduleKind: '마감일', scheduleDate: item.deadline_at })), ...upcoming.map((item) => ({ ...item, scheduleKind: '다음 할 일', scheduleDate: item.next_action_at, scheduleAction: item.next_action }))]
                .slice(0, 5).map((item) => <div className="schedule-item" key={`${item.id}-${item.scheduleKind}`}>
                  <span className={`schedule-marker ${item.scheduleKind === '마감일' ? 'marker-orange' : ''}`} />
                  <div className="schedule-main"><b>{item.company} · {item.title}</b><span>{item.scheduleKind}{item.scheduleAction ? ` · ${item.scheduleAction}` : ''}</span></div>
                  <time>{dateLabel(item.scheduleDate)}</time>
                </div>)}
            </div>
          )}
        </section>

        <section className="panel stage-panel">
          <div className="panel-heading"><div><span className="panel-icon blue-soft"><Icon name="chart" size={18} /></span><div><h3>지원 단계</h3><p>지원 흐름을 간단히 살펴보세요</p></div></div></div>
          {activeStages.length ? <div className="stage-bars">{activeStages.map(([key, label]) => {
            const count = counts[key] || 0
            const total = Math.max(dashboard?.application_count || 0, 1)
            return <div className="stage-bar-row" key={key}><span>{label}</span><div className="stage-track"><i style={{ width: `${Math.max(8, (count / total) * 100)}%` }} /></div><b>{count}</b></div>
          })}</div> : <div className="empty-state compact"><b>아직 지원 현황이 없어요</b><p>지원 건을 등록하면 단계별 현황을 볼 수 있습니다.</p></div>}
        </section>
      </div>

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

function ApplicationCard({ application, resumes, documents, onSave, notify }) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState({})
  const beginEdit = () => {
    setDraft({ stage: application.stage, deadline_at: application.deadline_at || '', next_action: application.next_action || '', next_action_at: application.next_action_at || '', notes: application.notes || '', resume_id: application.resume_id || '', cover_letter_id: application.cover_letter_id || '' })
    setEditing(true)
  }
  const updateDraft = (event) => setDraft((current) => ({ ...current, [event.target.name]: event.target.value }))
  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      await onSave(application.id, {
        stage: draft.stage,
        deadline_at: draft.deadline_at || null,
        next_action: draft.next_action.trim() || null,
        next_action_at: draft.next_action_at || null,
        notes: draft.notes,
        resume_id: draft.resume_id || null,
        cover_letter_id: draft.cover_letter_id || null,
      })
      setEditing(false)
    } catch (saveError) {
      notify(saveError.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="application-card">
      <div className="application-card-top"><div className="company-avatar">{application.company?.slice(0, 1) || '회'}</div><div className="application-title"><b>{application.company}</b><span>{application.title}</span></div><span className={`stage-pill stage-${application.stage}`}>{stageLabel[application.stage] || application.stage}</span></div>
      <div className="application-meta"><span><Icon name="calendar" size={15} /> 마감 {dateLabel(application.deadline_at)}</span><span><Icon name="check" size={15} /> 다음 할 일 {application.next_action || '미정'}</span></div>
      {(application.resume_id || application.cover_letter_id) && <div className="application-linked">제출 자료 · {resumes.find((item) => item.id === application.resume_id)?.name || (application.resume_id ? '이력서 연결' : '')}{application.resume_id && application.cover_letter_id ? ' · ' : ''}{documents.find((item) => item.id === application.cover_letter_id)?.title || (application.cover_letter_id ? '자소서 연결' : '')}</div>}
      {application.next_action_at && <div className="next-action-date">예정일 · {dateLabel(application.next_action_at)}</div>}
      {editing ? <form className="inline-edit-form" onSubmit={submit}>
        <label className="field-label">지원 단계<select name="stage" value={draft.stage} onChange={updateDraft}>{stages.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <div className="form-two-columns"><label className="field-label">마감일<input name="deadline_at" type="date" value={draft.deadline_at} onChange={updateDraft} /></label><label className="field-label">다음 할 일 날짜<input name="next_action_at" type="date" value={draft.next_action_at} onChange={updateDraft} /></label></div>
        <label className="field-label">다음 할 일<input name="next_action" value={draft.next_action} onChange={updateDraft} maxLength={500} placeholder="예: 포트폴리오 보완" /></label>
        <div className="form-two-columns"><label className="field-label">제출 이력서<select name="resume_id" value={draft.resume_id} onChange={updateDraft}><option value="">연결 안 함</option>{resumes.map((resume) => <option value={resume.id} key={resume.id}>{resume.name}{resume.headline ? ` · ${resume.headline}` : ''}</option>)}</select></label><label className="field-label">제출 자소서<select name="cover_letter_id" value={draft.cover_letter_id} onChange={updateDraft}><option value="">연결 안 함</option>{documents.filter((document) => document.kind === 'cover_letter').map((document) => <option value={document.id} key={document.id}>{document.title}</option>)}</select></label></div>
        <label className="field-label">메모<textarea name="notes" value={draft.notes} onChange={updateDraft} maxLength={5000} rows={3} /></label>
        <div className="form-actions"><button className="button button-quiet button-small" type="button" onClick={() => setEditing(false)}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '변경 저장'}</button></div>
      </form> : <button className="application-edit-link" type="button" onClick={beginEdit}>단계와 일정 수정 <Icon name="chevron" size={15} /></button>}
    </article>
  )
}

function ApplicationsView({ applications, resumes, documents, error, onRetry, onCreate, onUpdate, notify }) {
  const [adding, setAdding] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ company: '', title: '', stage: 'saved', deadline_at: '', next_action: '', next_action_at: '', notes: '', resume_id: '', cover_letter_id: '' })
  const updateForm = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  const submit = async (event) => {
    event.preventDefault()
    setCreating(true)
    try {
      await onCreate({
        company: form.company.trim(), title: form.title.trim(), stage: form.stage,
        deadline_at: form.deadline_at || null, next_action: form.next_action.trim() || null,
        next_action_at: form.next_action_at || null, notes: form.notes,
        resume_id: form.resume_id || null, cover_letter_id: form.cover_letter_id || null,
      })
      setForm({ company: '', title: '', stage: 'saved', deadline_at: '', next_action: '', next_action_at: '', notes: '', resume_id: '', cover_letter_id: '' })
      setAdding(false)
    } catch (createError) {
      notify(createError.message, 'error')
    } finally {
      setCreating(false)
    }
  }

  return (
    <>
      <SectionHeading eyebrow="APPLICATION TRACKER" title="지원 관리" description="지원 단계, 마감일, 다음 할 일을 한곳에서 정리하세요." action={<button className="button button-primary" type="button" onClick={() => setAdding((value) => !value)}><Icon name="plus" size={17} /> 지원 건 추가</button>} />
      <ResourceError error={error} onRetry={onRetry} />
      {adding && <form className="panel add-application-form" onSubmit={submit}>
        <div className="panel-heading"><div><span className="panel-icon orange-soft"><Icon name="plus" size={18} /></span><div><h3>새 지원 건</h3><p>회사와 직무를 입력하고 관리할 일정을 추가하세요.</p></div></div><button className="icon-button" type="button" onClick={() => setAdding(false)} aria-label="닫기">×</button></div>
        <div className="form-two-columns"><label className="field-label">회사명<input name="company" value={form.company} onChange={updateForm} maxLength={150} required placeholder="예: 좋은회사" /></label><label className="field-label">지원 직무<input name="title" value={form.title} onChange={updateForm} maxLength={150} required placeholder="예: 백엔드 개발자" /></label></div>
        <div className="form-three-columns"><label className="field-label">지원 단계<select name="stage" value={form.stage} onChange={updateForm}>{stages.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="field-label">마감일<input name="deadline_at" type="date" value={form.deadline_at} onChange={updateForm} /></label><label className="field-label">다음 할 일 날짜<input name="next_action_at" type="date" value={form.next_action_at} onChange={updateForm} /></label></div>
        <div className="form-two-columns"><label className="field-label">다음 할 일<input name="next_action" value={form.next_action} onChange={updateForm} maxLength={500} placeholder="예: 과제 제출" /></label><label className="field-label">메모<input name="notes" value={form.notes} onChange={updateForm} maxLength={5000} placeholder="기억할 내용을 적어 주세요" /></label></div>
        <div className="form-two-columns"><label className="field-label">제출 이력서<select name="resume_id" value={form.resume_id} onChange={updateForm}><option value="">연결 안 함</option>{resumes.map((resume) => <option value={resume.id} key={resume.id}>{resume.name}{resume.headline ? ` · ${resume.headline}` : ''}</option>)}</select></label><label className="field-label">제출 자소서<select name="cover_letter_id" value={form.cover_letter_id} onChange={updateForm}><option value="">연결 안 함</option>{documents.filter((document) => document.kind === 'cover_letter').map((document) => <option value={document.id} key={document.id}>{document.title}</option>)}</select></label></div>
        <div className="form-actions"><button className="button button-outline button-small" type="button" onClick={() => setAdding(false)}>취소</button><button className="button button-primary button-small" type="submit" disabled={creating}>{creating ? '저장 중...' : '지원 건 저장'}</button></div>
      </form>}
      {applications.length ? <div className="application-list">{applications.map((application) => <ApplicationCard key={application.id} application={application} resumes={resumes} documents={documents} onSave={onUpdate} notify={notify} />)}</div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="briefcase" size={23} /></span><h3>아직 등록된 지원 건이 없어요</h3><p>지원 건을 추가하면 단계와 마감일, 다음 할 일을 관리할 수 있습니다.</p><button className="button button-outline button-small" type="button" onClick={() => setAdding(true)}>첫 지원 건 추가</button></div>}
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
  if (!resume.summary && !resume.content && groups.length === 0) return null

  return <details className="resume-details">
    <summary>이력서 내용 보기</summary>
    <div className="resume-detail-body">
      {resume.summary && <section><h4>요약</h4><p>{resume.summary}</p></section>}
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
  </details>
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

  return <article className="resume-card" key={resume.id}>
    <div className="resume-card-top"><span className="resume-document-icon"><Icon name="file" size={23} /></span><span className="resume-tag">이력서</span></div>
    <h3>{resume.name}</h3><p className="resume-headline">{resume.headline || resume.summary || '제목이 등록되지 않았습니다.'}</p>
    {resume.file_name && <p className="resume-filename">원본 파일 · {resume.file_name}</p>}
    {resume.skills?.length > 0 ? <div className="skill-chips">{resume.skills.slice(0, 5).map((skill) => <span key={skill}>{skill}</span>)}{resume.skills.length > 5 && <span>+{resume.skills.length - 5}</span>}</div> : <div className="resume-no-skills">등록된 기술 정보가 없습니다.</div>}
    <ResumeDetails resume={resume} />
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
  const [saving, setSaving] = useState(false)
  const [content, setContent] = useState(document.content)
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

  return <details className="document-card">
    <summary><span className="document-icon"><Icon name="edit" size={19} /></span><span className="document-summary"><b>{document.title}</b><small>{document.kind === 'cover_letter' ? '자기소개서' : document.kind === 'resume_note' ? '이력서 메모' : '문서'}{document.revision_reason ? ` · ${document.revision_reason}` : ''}</small></span><span className="document-date">{dateLabel(document.updated_at)}</span><Icon name="chevron" size={17} /></summary>
    <div className="document-detail">
      {editing ? <form className="document-editor" onSubmit={save}>
        <label className="field-label">수정 내용<textarea value={content} onChange={(event) => setContent(event.target.value)} maxLength={20000} rows={9} required /></label>
        <label className="field-label">수정 이유<input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} placeholder="예: 지원 직무에 맞춰 프로젝트 경험을 강조" /></label>
        <div className="form-actions"><button className="button button-quiet button-small" type="button" onClick={() => { setContent(document.content); setReason(document.revision_reason || ''); setEditing(false) }}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '수정 저장'}</button></div>
      </form> : <div className="document-content"><div><h4>현재 내용</h4><p>{document.content}</p></div>{document.original_content !== document.content && <div><h4>원문</h4><p>{document.original_content}</p></div>}<div className="document-actions"><button className="button button-outline button-small" type="button" onClick={() => { setContent(document.content); setReason(document.revision_reason || ''); setEditing(true) }}>문서 수정</button><button className="button button-quiet button-small" type="button" onClick={toggleRevisions}>{loadingRevisions ? '불러오는 중...' : revisions ? '수정 이력 닫기' : '수정 이력 보기'}</button></div></div>}
      {revisions && <div className="revision-list"><h4>수정 기록 {revisions.length}건</h4>{revisions.length ? revisions.map((revision) => <article className="revision-item" key={revision.id}><div><b>{dateLabel(revision.created_at)}</b><span>{revision.reason || '수정 이유 미입력'}</span></div><p><strong>이전 내용</strong> · {shortText(revision.previous_content, 240)}</p><p><strong>수정본</strong> · {shortText(revision.content, 420)}</p></article>) : <p className="revision-empty">아직 수정 이력이 없습니다.</p>}</div>}
    </div>
  </details>
}

function DocumentCreateForm({ applications, onCreate, onCancel, notify }) {
  const [form, setForm] = useState({ title: '', kind: 'cover_letter', application_id: '', content: '', revision_reason: '' })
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
        application_id: form.application_id || null,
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
    <label className="field-label">연결할 지원 건 (선택)<select name="application_id" value={form.application_id} onChange={change}><option value="">연결 안 함</option>{applications.map((application) => <option value={application.id} key={application.id}>{application.company} · {application.title}</option>)}</select></label>
    <label className="field-label">문서 내용<textarea name="content" value={form.content} onChange={change} maxLength={20000} rows={9} required /></label>
    <label className="field-label">작성 메모 (선택)<input name="revision_reason" value={form.revision_reason} onChange={change} maxLength={2000} placeholder="예: 지원 직무에 맞춘 첫 초안" /></label>
    <div className="form-actions"><button className="button button-outline button-small" type="button" onClick={onCancel}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '문서 저장'}</button></div>
  </form>
}

function DocumentsView({ documents, applications, error, onRetry, onSave, onCreate, notify }) {
  const [adding, setAdding] = useState(false)
  return <>
    <SectionHeading eyebrow="MY DOCUMENTS" title="자소서와 문서" description="원문, 수정본, 수정 이유를 저장된 기록으로 확인하세요." action={<button className="button button-primary" type="button" onClick={() => setAdding((value) => !value)}><Icon name="plus" size={17} /> 문서 추가</button>} />
    <ResourceError error={error} onRetry={onRetry} />
    {adding && <DocumentCreateForm applications={applications} onCreate={onCreate} onCancel={() => setAdding(false)} notify={notify} />}
    {documents.length ? <div className="document-list">{documents.map((document) => <DocumentItem document={document} key={document.id} onSave={onSave} notify={notify} />)}</div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="edit" size={23} /></span><h3>저장된 문서가 없습니다</h3><p>자소서 초안을 저장하면 수정 이력과 함께 확인할 수 있습니다.</p></div>}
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

function InterviewCreateForm({ applications, jobs, resumes, onCreate, onCancel }) {
  const [form, setForm] = useState({ application_id: '', job_id: '', resume_id: '', mode: 'competency' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onCreate({
        application_id: form.application_id || null,
        job_id: form.application_id ? null : form.job_id || null,
        resume_id: form.resume_id || null,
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
    <div className="panel-heading"><div><span className="panel-icon lavender-soft"><Icon name="mic" size={18} /></span><div><h3>새 면접 연습</h3><p>공고와 이력서를 연결하면 직무에 맞는 질문을 만들 수 있습니다.</p></div></div><button className="icon-button" type="button" onClick={onCancel} aria-label="닫기">×</button></div>
    {error && <div className="form-error" role="alert"><Icon name="alert" size={17} />{error}</div>}
    <label className="field-label">지원 건 (선택)<select name="application_id" value={form.application_id} onChange={change}><option value="">연결 안 함</option>{applications.map((application) => <option value={application.id} key={application.id}>{application.company} · {application.title}</option>)}</select></label>
    {!form.application_id && <label className="field-label">채용 공고 (선택)<select name="job_id" value={form.job_id} onChange={change}><option value="">연결 안 함</option>{jobs.map((job) => <option value={job.id} key={job.id}>{job.company} · {job.title}</option>)}</select></label>}
    <div className="form-two-columns"><label className="field-label">이력서 (선택)<select name="resume_id" value={form.resume_id} onChange={change}><option value="">연결 안 함</option>{resumes.map((resume) => <option value={resume.id} key={resume.id}>{resume.name}{resume.headline ? ` · ${resume.headline}` : ''}</option>)}</select></label><label className="field-label">연습 방식<select name="mode" value={form.mode} onChange={change}><option value="competency">직무 역량</option><option value="star">STAR 답변</option><option value="follow_up">후속 질문</option></select></label></div>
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
      return [question.id, { answer: answer.answer || '', follow_up_answer: answer.follow_up_answer || '' }]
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
  const modeLabel = { star: 'STAR 연습', competency: '직무 역량 연습', follow_up: '후속 질문 연습' }
  const answersCount = interview.answers?.filter((answer) => answer.answer || answer.follow_up_answer).length || 0
  return <details className="interview-card">
    <summary><span className="interview-icon"><Icon name="mic" size={20} /></span><span className="interview-summary"><b>{modeLabel[interview.mode] || '면접 연습'}</b><small>{dateLabel(interview.updated_at)} · 답변 {answersCount}개</small></span><span className="interview-question-count">질문 {interview.questions?.length || 0}</span><Icon name="chevron" size={17} /></summary>
    {editing ? <form className="interview-answer-list interview-answer-editor" onSubmit={submit}>
      {interview.questions?.map((question, index) => <div className="interview-answer" key={question.id}>
        <b>{index + 1}. {question.prompt}</b>{question.focus_skill && <small>중점 역량 · {question.focus_skill}</small>}
        <label className="field-label">내 답변<textarea value={answers[question.id]?.answer || ''} onChange={(event) => changeAnswer(question.id, 'answer', event.target.value)} maxLength={5000} rows={5} /></label>
        <label className="field-label">후속 질문 · {question.follow_up_prompt}<textarea value={answers[question.id]?.follow_up_answer || ''} onChange={(event) => changeAnswer(question.id, 'follow_up_answer', event.target.value)} maxLength={5000} rows={3} /></label>
      </div>)}
      <div className="form-actions"><button className="button button-quiet button-small" type="button" onClick={() => setEditing(false)}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '답변 저장 및 피드백 받기'}</button></div>
    </form> : <div className="interview-answer-list">
      {interview.questions?.map((question) => {
        const answer = existingAnswer(question.id)
        if (!answer.answer && !answer.follow_up_answer) return <div className="interview-answer" key={question.id}><b>{question.prompt}</b><p className="muted">아직 답변을 저장하지 않았습니다.</p></div>
        return <div className="interview-answer" key={question.id}><b>{question.prompt}</b><p>{answer.answer || '답변이 비어 있습니다.'}</p>{answer.follow_up_answer && <p><strong>후속 답변</strong> · {answer.follow_up_answer}</p>}{answer.feedback && <div className="feedback-tags"><span className={answer.feedback.role_contribution_present ? 'tag-ok' : 'tag-check'}>본인 역할 {answer.feedback.role_contribution_present ? '포함' : '보완'}</span><span className={answer.feedback.measurable_result_present ? 'tag-ok' : 'tag-check'}>수치 결과 {answer.feedback.measurable_result_present ? '포함' : '보완'}</span><span className="tag-neutral">직무 연관성 {answer.feedback.job_relevance === 'high' ? '높음' : answer.feedback.job_relevance === 'some' ? '일부' : '확인 필요'}</span>{answer.feedback.suggestions?.length > 0 && <ul>{answer.feedback.suggestions.slice(0, 3).map((suggestion) => <li key={suggestion}>{suggestion}</li>)}</ul>}</div>}</div>
      })}
      <div className="form-actions"><button className="button button-outline button-small" type="button" onClick={beginEdit}>{answersCount ? '답변 수정' : '답변 작성'}</button></div>
    </div>}
  </details>
}

function InterviewsView({ interviews, applications, jobs, resumes, error, onRetry, onCreate, onSave, notify }) {
  const [adding, setAdding] = useState(false)
  return <>
    <SectionHeading eyebrow="INTERVIEW PRACTICE" title="면접 연습 기록" description="질문에 답하고, 저장된 직무 연관성 및 STAR 피드백을 살펴보세요." action={<button className="button button-primary" type="button" onClick={() => setAdding((value) => !value)}><Icon name="plus" size={17} /> 연습 시작</button>} />
    <ResourceError error={error} onRetry={onRetry} />
    {adding && <InterviewCreateForm applications={applications} jobs={jobs} resumes={resumes} onCreate={onCreate} onCancel={() => setAdding(false)} />}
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
  ['overview', '한눈에 보기', 'grid'], ['applications', '지원 관리', 'briefcase'],
  ['resumes', '내 이력서', 'file'], ['documents', '자소서·문서', 'edit'],
  ['analyses', '분석 결과', 'chart'], ['interviews', '면접 연습', 'mic'],
  ['profile', '프로필 설정', 'user'],
]

export default function MyPage({ user, onUserUpdate, onLogout, onReauth }) {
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
  const createApplication = async (payload) => {
    await apiRequest('/applications', { method: 'POST', body: payload })
    notify('지원 건을 저장했습니다.')
    await loadData()
  }
  const updateApplication = async (id, payload) => {
    await apiRequest(`/applications/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload })
    notify('지원 현황을 업데이트했습니다.')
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
          <nav className="workspace-nav" aria-label="마이페이지 메뉴">{navItems.map(([id, label, icon]) => <button className={`workspace-nav-item ${section === id ? 'selected' : ''}`} type="button" key={id} onClick={() => setSection(id)} aria-current={section === id ? 'page' : undefined}><Icon name={icon} size={19} /><span>{label}</span>{id === 'applications' && data.applications.length > 0 && <small>{data.applications.length}</small>}</button>)}</nav>
          <div className="sidebar-help"><span className="help-spark">✦</span><b>결과는 참고 자료예요</b><p>분석과 피드백은 준비를 돕기 위한 정보이며, 채용 결과를 단정하지 않습니다.</p></div>
          <button className="sidebar-logout" type="button" onClick={onLogout}><Icon name="logout" size={17} /> 로그아웃</button>
        </aside>

        <div className="mypage-content">
          <div className="mypage-topline"><div className="breadcrumb"><span>Workspace</span><Icon name="chevron" size={14} /><b>{selectedNav[1]}</b></div><div className="topline-right"><span className="sync-label"><span /> 저장 계정</span><button className="icon-button refresh-button" type="button" onClick={retry} disabled={loading} aria-label="자료 새로고침" title="새로고침"><span className={loading ? 'refresh-spinning' : ''}>↻</span></button><button className="mobile-logout" type="button" onClick={onLogout} aria-label="로그아웃"><Icon name="logout" size={17} /></button></div></div>
          {sessionExpired && <div className="session-alert" role="alert"><Icon name="alert" size={18} /><span>로그인 정보가 만료되었습니다. 다시 로그인해 주세요.</span><button type="button" onClick={onReauth}>다시 로그인</button></div>}
          {loading && <div className="loading-line"><span className="loader loader-small" /> 저장한 자료를 불러오는 중...</div>}

          {section === 'overview' && <Overview user={user} data={data} errors={errors} onSelect={setSection} />}
          {section === 'applications' && <ApplicationsView applications={data.applications} resumes={data.resumes} documents={data.documents} error={errors.applications} onRetry={retry} onCreate={createApplication} onUpdate={updateApplication} notify={notify} />}
          {section === 'resumes' && <ResumesView resumes={data.resumes} error={errors.resumes} onRetry={retry} onSave={updateResume} onCreate={createResume} notify={notify} />}
          {section === 'documents' && <DocumentsView documents={data.documents} applications={data.applications} error={errors.documents} onRetry={retry} onSave={updateDocument} onCreate={createDocument} notify={notify} />}
          {section === 'analyses' && <AnalysesView analyses={data.analyses} jobs={data.jobs} resumes={data.resumes} error={errors.analyses} onRetry={retry} onCreated={refreshAfterAnalysis} onSelectSection={setSection} notify={notify} />}
          {section === 'interviews' && <InterviewsView interviews={data.interviews} applications={data.applications} jobs={data.jobs} resumes={data.resumes} error={errors.interviews} onRetry={retry} onCreate={createInterview} onSave={updateInterview} notify={notify} />}
          {section === 'profile' && <ProfileView user={user} onUserUpdate={onUserUpdate} notify={notify} />}
        </div>
      </div>
      {toast && <div className={`toast toast-${toast.type}`} role="status"><Icon name={toast.type === 'error' ? 'alert' : 'check'} size={18} />{toast.message}</div>}
    </main>
  )
}
