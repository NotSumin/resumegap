import { useCallback, useEffect, useRef, useState } from 'react'
import { apiRequest, downloadResume } from './api'
import Icon from './Icons.jsx'
import { deduplicateJobs } from './utils/jobDuplicates.js'

const emptyData = { resumes: [], jobs: [], documents: [], analyses: [], interviews: [], trash: [] }
const resources = [
  ['resumes', '/resumes'],
  ['jobs', '/jobs'],
  ['documents', '/documents'],
  ['analyses', '/analyses'],
  ['interviews', '/interviews'],
  ['trash', '/trash'],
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

function DocumentPreviewModal({ title, subtitle, onClose, children, variant = '' }) {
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
    <section className={`document-preview-dialog ${variant}`} role="dialog" aria-modal="true" aria-label={`${title} 문서 미리보기`}>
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

function BulkDeleteToolbar({ items, selectedIds, setSelectedIds, onDeleteMany, label }) {
  if (!items.length) return null
  const allSelected = items.length > 0 && items.every((item) => selectedIds.includes(item.id))
  const deleteSelected = async () => {
    if (await onDeleteMany(selectedIds, label)) setSelectedIds([])
  }
  const deleteAll = async () => {
    if (await onDeleteMany(items.map((item) => item.id), label)) setSelectedIds([])
  }
  return <div className="bulk-delete-toolbar">
    <label className="bulk-select-all"><input type="checkbox" checked={allSelected} onChange={(event) => setSelectedIds(event.target.checked ? items.map((item) => item.id) : [])} /><span>모두 선택</span></label>
    <span className="bulk-delete-count">{selectedIds.length ? `선택된 항목 ${selectedIds.length}개` : '항목을 선택해 관리하세요'}</span>
    <div className="bulk-delete-actions"><button type="button" disabled={!selectedIds.length} onClick={() => void deleteSelected()}>선택 삭제</button>
    <button type="button" className="bulk-delete-all" onClick={() => void deleteAll()}>전체 삭제</button></div>
  </div>
}

function Overview({ user, data, onSelect }) {
  const metrics = [
    { label: '내 이력서', value: data.resumes.length, icon: 'file', tone: 'orange' },
    { label: '저장한 공고', value: data.jobs.length, icon: 'briefcase', tone: 'blue' },
    { label: '자소서·문서', value: data.documents.length, icon: 'edit', tone: 'green' },
    { label: '분석 결과', value: data.analyses.length, icon: 'chart', tone: 'lavender' },
    { label: '면접 연습', value: data.interviews.length, icon: 'mic', tone: 'green' },
    { label: '휴지통', value: data.trash.length, icon: 'trash', tone: 'neutral' },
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

      <div className="metric-grid" aria-label="저장 자료 현황">
        {metrics.map((metric) => <article className="metric-card metric-card-static" key={metric.label}>
          <span className={`metric-icon metric-${metric.tone}`}><Icon name={metric.icon} size={20} /></span><span className="metric-label">{metric.label}</span><b>{metric.value}<small>건</small></b>
        </article>)}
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

    </>
  )
}

function readResumeTag(content, tag) {
  const match = String(content || '').match(new RegExp(`(?:^|\\n)\\[${tag}\\]\\s*([^\\n]*)`, 'm'))
  return match?.[1]?.trim() || ''
}

function ResumeTableSection({ title, columns, rows }) {
  if (!rows.length) return null
  return <section className="resume-template-section">
    <h3><i />{title}</h3>
    <div className="resume-template-table-wrap"><table className="resume-template-table"><thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>
      {rows.map((row, index) => <tr key={`${title}-${index}`}>{row.map((cell, cellIndex) => <td key={`${index}-${cellIndex}`}>{cell || '-'}</td>)}</tr>)}
    </tbody></table></div>
  </section>
}

function ResumeDetails({ resume }) {
  const sections = resume.sections || {}
  const education = sections.education || []
  const experience = sections.experience || []
  const projects = sections.projects || []
  const trainingAndActivities = [...(sections.training || []), ...(sections.activities || [])]
  const certificates = sections.certifications || []
  const skills = resume.skills || []
  const military = readResumeTag(resume.content, '병역').split('|').map((value) => value.trim())
  const targetCompany = readResumeTag(resume.content, '지원기업')
  const targetRole = readResumeTag(resume.content, '희망직무') || resume.headline
  const contact = {
    birth: readResumeTag(resume.content, '생년월일'),
    phone: readResumeTag(resume.content, '연락처'),
    email: readResumeTag(resume.content, '이메일'),
    address: readResumeTag(resume.content, '주소'),
  }
  const skillRows = Array.from({ length: Math.ceil(skills.length / 2) }, (_, index) => [skills[index * 2], '중', skills[index * 2 + 1], skills[index * 2 + 1] ? '중' : '-'])
  const dateRange = (entry) => [entry.start_date, entry.end_date].filter(Boolean).join(' ~ ')

  return <article className="resume-template-paper">
    <header className="resume-template-heading"><h2>이 력 서</h2><p>지원 업체 및 분야 : {targetCompany || targetRole || '-'}</p></header>
    <table className="resume-template-contact"><tbody>
      <tr><th className="resume-template-photo" rowSpan="3">증명사진<br />(3×4)</th><th>이 름</th><td>{resume.name || '-'}</td><th>생년월일</th><td>{contact.birth || '-'}</td></tr>
      <tr><th>휴대폰</th><td>{contact.phone || '-'}</td><th>E-mail</th><td>{contact.email || '-'}</td></tr>
      <tr><th>주 소</th><td colSpan="3">{contact.address || '-'}</td></tr>
    </tbody></table>
    <ResumeTableSection title="학력사항" columns={['재학기간', '학교명', '전공', '졸업구분']} rows={education.map((entry) => [dateRange(entry), entry.school, entry.field_of_study, entry.degree])} />
    <ResumeTableSection title="경력사항" columns={['근무기간', '회사명', '직위', '담당 업무']} rows={experience.map((entry) => [dateRange(entry), entry.company, entry.role, entry.description])} />
    <ResumeTableSection title="주요 프로젝트" columns={['수행기간', '프로젝트명', '소속', '수행 내용']} rows={projects.map((entry) => [dateRange(entry), entry.name, entry.organization, entry.description])} />
    <ResumeTableSection title="대외 활동 및 교육사항" columns={['교육기간', '교육명', '교육내용', '교육기관']} rows={trainingAndActivities.map((entry) => [dateRange(entry), entry.name, entry.description, entry.institution || entry.organization])} />
    <ResumeTableSection title="자격증 및 수상경력" columns={['자격증명', '취득일', '자격증 번호', '발행기관']} rows={certificates.map((entry) => [entry.name, entry.issued_at, '', entry.issuer])} />
    {military.length > 1 && <ResumeTableSection title="병역사항" columns={['복무기간', '군별', '병과', '계급', '전역유무']} rows={[[...military.slice(0, 4), military[4] || '']]} />}
    <ResumeTableSection title="프로그램 활용 능력" columns={['프로그램명', '수준', '프로그램명', '수준']} rows={skillRows} />
    {resume.summary && <section className="resume-template-summary"><b>[핵심 역량 요약]</b><p>{resume.summary}</p></section>}
    <footer className="resume-template-footer">위의 기재사항은 사실과 다름이 없음을 확인합니다.<br /><b>작성자 : {resume.name || '-'} (인)</b></footer>
    {resume.content && <details className="resume-template-original"><summary>이력서 원문 보기</summary><pre>{resume.content}</pre></details>}
  </article>
}

function CoverLetterPreview({ documents, applicantName }) {
  const order = ['성장과정', '직무 경험 및 역량', '지원 동기']
  const sorted = [...documents].sort((left, right) => {
    const cleanTitle = (document) => (document.title || '').replace(/^자소서[:：]\s*/, '')
    const leftIndex = order.indexOf(cleanTitle(left))
    const rightIndex = order.indexOf(cleanTitle(right))
    return (leftIndex < 0 ? order.length : leftIndex) - (rightIndex < 0 ? order.length : rightIndex)
  })
  return <article className="cover-letter-template-paper">
    <header className="cover-letter-template-meta"><span>{dateLabel(new Date().toISOString())}</span><span>goodvibe · AI 커리어 코치</span></header>
    <header className="cover-letter-template-heading"><div><p>지원 문서 : 자기소개서</p><h2>자 기 소 개 서</h2></div><strong>지원자 : {applicantName || '-'}</strong></header>
    <div className="cover-letter-template-sections">
      {sorted.length ? sorted.map((document, index) => {
        const title = (document.title || '').replace(/^자소서[:：]\s*/, '') || '자기소개서'
        const knownIndex = order.indexOf(title)
        return <section className="cover-letter-template-section" key={document.id || `${title}-${index}`}>
          <header><b>{knownIndex >= 0 ? knownIndex + 1 : index + 1}. {title}</b><span>({Array.from(document.content || '').length}자)</span></header>
          <p>{document.content || '작성된 내용이 없습니다.'}</p>
        </section>
      }) : <p className="cover-letter-template-empty">저장된 자기소개서 내용이 없습니다.</p>}
    </div>
  </article>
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

function ResumeCard({ resume, onSave, onDownload, downloading, notify, onDelete, selected, onToggleSelect }) {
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
    <div className="resume-card-top"><span className="resume-document-icon"><Icon name="file" size={23} /></span><span className="resume-tag">이력서</span><label className="resource-select"><input aria-label={`${resume.name} 선택`} type="checkbox" checked={selected} onChange={(event) => onToggleSelect(resume.id, event.target.checked)} /></label><button className="record-delete-button" type="button" onClick={() => void onDelete(resume.id, '이력서')} aria-label="이력서를 휴지통으로 이동"><Icon name="trash" size={16} /></button></div>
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
  {previewing && <DocumentPreviewModal title={resume.name} subtitle={resume.headline || '이력서'} onClose={() => setPreviewing(false)} variant="resume-template-modal"><ResumeDetails resume={resume} /></DocumentPreviewModal>}
  </>
}

function ResumesView({ resumes, error, onRetry, onSave, onCreate, onDelete, onDeleteMany, onTrash, notify }) {
  const [downloading, setDownloading] = useState('')
  const [adding, setAdding] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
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
    <SectionHeading eyebrow="MY RESUMES" title="내 이력서" description="이력서를 등록하고 저장한 내용을 확인해 PDF 또는 Word로 내려받으세요." action={<div className="section-heading-actions"><button className="button button-primary" type="button" onClick={() => setAdding((value) => !value)}><Icon name="plus" size={17} /> 이력서 등록</button><button className="button button-soft" type="button" onClick={onTrash}><Icon name="trash" size={16} /> 휴지통</button></div>} />
    <ResourceError error={error} onRetry={onRetry} />
    {adding && <ResumeCreateForm onCancel={() => setAdding(false)} onCreate={onCreate} />}
    <BulkDeleteToolbar items={resumes} selectedIds={selectedIds} setSelectedIds={setSelectedIds} onDeleteMany={onDeleteMany} label="이력서" />
    {resumes.length ? <div className="resume-grid">{resumes.map((resume) => <ResumeCard resume={resume} key={resume.id} onSave={onSave} onDownload={handleDownload} downloading={downloading} notify={notify} onDelete={onDelete} selected={selectedIds.includes(resume.id)} onToggleSelect={(id, checked) => setSelectedIds((current) => checked ? [...current, id] : current.filter((item) => item !== id))} />)}</div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="file" size={23} /></span><h3>저장된 이력서가 없습니다</h3><p>이력서를 등록하면 여기서 확인하고 파일로 내려받을 수 있습니다.</p><button className="button button-outline button-small" type="button" onClick={() => setAdding(true)}>첫 이력서 등록</button></div>}
  </>
}

function DocumentItem({ document, onSave, onDelete, notify, user, selected, onToggleSelect }) {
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
    <summary><label className="resource-select document-select" onClick={(event) => event.stopPropagation()}><input aria-label={`${document.title} 선택`} type="checkbox" checked={selected} onChange={(event) => onToggleSelect(document.id, event.target.checked)} /></label><span className="document-icon"><Icon name="edit" size={19} /></span><span className="document-summary"><span className="document-title-line"><b>{document.title}</b><em className="document-kind-tag">{kindLabel}</em></span><small>{document.revision_reason ? `수정 메모 · ${document.revision_reason}` : '저장된 문서'}</small><small className="document-excerpt">{shortText(document.content, 150) || '저장된 내용이 없습니다.'}</small></span><span className="document-date">{dateLabel(document.updated_at)}</span><Icon name="chevron" size={17} /></summary>
    <div className="document-detail">
      {editing ? <form className="document-editor" onSubmit={save}>
        <label className="field-label">수정 내용<textarea value={content} onChange={(event) => setContent(event.target.value)} maxLength={20000} rows={9} required /></label>
        <label className="field-label">수정 이유<input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} placeholder="예: 지원 직무에 맞춰 프로젝트 경험을 강조" /></label>
        <div className="form-actions"><button className="button button-quiet button-small" type="button" onClick={() => { setContent(document.content); setReason(document.revision_reason || ''); setEditing(false) }}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '수정 저장'}</button></div>
      </form> : <div className="document-content"><div><h4>현재 내용</h4><p>{document.content}</p></div>{document.original_content !== document.content && <div><h4>원문</h4><p>{document.original_content}</p></div>}<div className="document-actions"><button className="button button-primary button-small" type="button" onClick={() => setPreviewing(true)}>전체 화면으로 보기</button><button className="button button-outline button-small" type="button" onClick={() => { setContent(document.content); setReason(document.revision_reason || ''); setEditing(true) }}>문서 수정</button><button className="button button-quiet button-small" type="button" onClick={toggleRevisions}>{loadingRevisions ? '불러오는 중...' : revisions ? '수정 이력 닫기' : '수정 이력 보기'}</button><button className="button button-quiet button-small" type="button" onClick={() => void onDelete(document.id, '문서')}>휴지통으로 이동</button></div></div>}
      {revisions && <div className="revision-list"><h4>수정 기록 {revisions.length}건</h4>{revisions.length ? revisions.map((revision) => <article className="revision-item" key={revision.id}><div><b>{dateLabel(revision.created_at)}</b><span>{revision.reason || '수정 이유 미입력'}</span></div><p><strong>이전 내용</strong> · {shortText(revision.previous_content, 240)}</p><p><strong>수정본</strong> · {shortText(revision.content, 420)}</p></article>) : <p className="revision-empty">아직 수정 이력이 없습니다.</p>}</div>}
    </div>
  </details>
  {previewing && <DocumentPreviewModal title={document.title} subtitle={document.kind === 'cover_letter' ? '자기소개서' : document.kind === 'resume_note' ? '이력서 메모' : '문서'} onClose={() => setPreviewing(false)} variant={document.kind === 'cover_letter' ? 'cover-letter-template-modal' : ''}>
    {document.kind === 'cover_letter' ? <CoverLetterPreview documents={[document]} applicantName={user?.name} /> : <>
      <div className="document-reading-paper"><h3>현재 내용</h3><pre>{document.content}</pre></div>
      {document.original_content !== document.content && <div className="document-reading-paper document-reading-original"><h3>원문</h3><pre>{document.original_content}</pre></div>}
    </>}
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

function DocumentsView({ documents, error, onRetry, onSave, onCreate, onDelete, onDeleteMany, onTrash, notify, user }) {
  const [adding, setAdding] = useState(false)
  const [filter, setFilter] = useState('all')
  const [selectedIds, setSelectedIds] = useState([])
  const [previewingAll, setPreviewingAll] = useState(false)
  const coverLetters = documents.filter((document) => document.kind === 'cover_letter')
  const filters = [{ id: 'all', label: '전체' }, { id: 'cover_letter', label: '자기소개서' }, { id: 'resume_note', label: '이력서 메모' }, { id: 'other', label: '기타 문서' }]
  const filteredDocuments = filter === 'all' ? documents : documents.filter((document) => document.kind === filter)
  const changeFilter = (nextFilter) => { setFilter(nextFilter); setSelectedIds([]) }
  return <>
    <SectionHeading eyebrow="MY DOCUMENTS" title="자소서와 문서" description="원문, 수정본, 수정 이유를 저장된 기록으로 확인하세요." action={<div className="section-heading-actions"><button className="button button-primary" type="button" onClick={() => setAdding((value) => !value)}><Icon name="plus" size={17} /> 문서 추가</button><button className="button button-soft" type="button" onClick={onTrash}><Icon name="trash" size={16} /> 휴지통</button></div>} />
    <ResourceError error={error} onRetry={onRetry} />
    {adding && <DocumentCreateForm onCreate={onCreate} onCancel={() => setAdding(false)} notify={notify} />}
    <BulkDeleteToolbar items={documents} selectedIds={selectedIds} setSelectedIds={setSelectedIds} onDeleteMany={onDeleteMany} label="문서" />
    {documents.length > 0 && <div className="document-library-bar"><div><b>내 문서 보관함</b><span>총 {documents.length}개</span></div><div className="document-filter-list" role="group" aria-label="문서 종류 필터">{filters.map((item) => <button type="button" key={item.id} className={filter === item.id ? 'active' : ''} onClick={() => changeFilter(item.id)}>{item.label}{item.id === 'all' ? ` ${documents.length}` : ` ${documents.filter((document) => document.kind === item.id).length}`}</button>)}{coverLetters.length > 0 && <button type="button" onClick={() => setPreviewingAll(true)}>자기소개서 전체 보기</button>}</div></div>}
    {documents.length ? filteredDocuments.length ? <div className="document-list">{filteredDocuments.map((document) => <DocumentItem document={document} key={document.id} onSave={onSave} onDelete={onDelete} notify={notify} user={user} selected={selectedIds.includes(document.id)} onToggleSelect={(id, checked) => setSelectedIds((current) => checked ? [...current, id] : current.filter((item) => item !== id))} />)}</div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="edit" size={23} /></span><h3>이 종류로 저장된 문서가 없습니다</h3><p>다른 종류를 선택하거나 새 문서를 저장해 보세요.</p></div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="edit" size={23} /></span><h3>저장된 문서가 없습니다</h3><p>자소서 초안을 저장하면 수정 이력과 함께 확인할 수 있습니다.</p><button className="button button-outline button-small" type="button" onClick={() => setAdding(true)}>첫 문서 저장</button></div>}
    {previewingAll && <DocumentPreviewModal title="자기소개서" subtitle="저장된 문항 모아보기" onClose={() => setPreviewingAll(false)} variant="cover-letter-template-modal"><CoverLetterPreview documents={coverLetters} applicantName={user?.name} /></DocumentPreviewModal>}
  </>
}

function JobCreateForm({ onCreate, onCancel }) {
  const [form, setForm] = useState({ company: '', title: '', source_url: '', description: '', required_skills: '' })
  const [saving, setSaving] = useState(false)
  const [loadingUrl, setLoadingUrl] = useState(false)
  const [error, setError] = useState('')
  const fetchUrl = async () => {
    if (!form.source_url.trim()) { setError('먼저 공고 URL을 입력해 주세요.'); return }
    setLoadingUrl(true)
    setError('')
    try {
      const extracted = await apiRequest('/jobs/extract-url', { method: 'POST', body: { url: form.source_url.trim() } })
      setForm((current) => ({ ...current, company: extracted.company || current.company, title: extracted.title || current.title, source_url: extracted.source_url || current.source_url, description: (extracted.description || current.description).slice(0, 5_000) }))
    } catch (requestError) {
      setError(requestError.message || '공고 URL에서 내용을 가져오지 못했습니다.')
    } finally {
      setLoadingUrl(false)
    }
  }
  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const skills = form.required_skills.split(/[\n,]/).map((item) => item.trim()).filter(Boolean)
      await onCreate({ company: form.company.trim(), title: form.title.trim(), source_url: form.source_url.trim() || null, description: form.description.trim(), content: form.description.trim(), required_skills: skills })
      onCancel()
    } catch (createError) {
      setError(createError.message)
    } finally {
      setSaving(false)
    }
  }
  return <form className="panel add-job-form" onSubmit={submit}>
    <div className="panel-heading"><div><span className="panel-icon blue-soft"><Icon name="briefcase" size={18} /></span><div><h3>채용 공고 등록</h3><p>저장한 공고를 면접 조건과 분석에서 다시 선택할 수 있습니다.</p></div></div><button className="icon-button" type="button" onClick={onCancel} aria-label="닫기">×</button></div>
    {error && <div className="form-error" role="alert"><Icon name="alert" size={17} />{error}</div>}
    <div className="form-two-columns"><label className="field-label">회사명<input value={form.company} onChange={(event) => setForm((current) => ({ ...current, company: event.target.value }))} maxLength={150} required /></label><label className="field-label">모집 직무<input value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} maxLength={150} required /></label></div>
    <label className="field-label">공고 URL<div className="form-two-columns"><input type="url" value={form.source_url} onChange={(event) => setForm((current) => ({ ...current, source_url: event.target.value }))} maxLength={2000} placeholder="https://..." /><button className="button button-outline button-small" type="button" onClick={() => void fetchUrl()} disabled={loadingUrl || !form.source_url.trim()}>{loadingUrl ? '공고 읽는 중…' : 'URL에서 내용 불러오기'}</button></div></label>
    <label className="field-label">공고 내용<textarea value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} maxLength={5000} rows={5} /></label>
    <label className="field-label">필수 역량 (쉼표 또는 줄바꿈)<textarea value={form.required_skills} onChange={(event) => setForm((current) => ({ ...current, required_skills: event.target.value }))} maxLength={5000} rows={2} /></label>
    <div className="form-actions"><button className="button button-outline button-small" type="button" onClick={onCancel}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '공고 저장'}</button></div>
  </form>
}

function SavedJobCard({ job, resumes, analyses, onAnalyze, onDelete, selected, onToggleSelect, onOpenResumes }) {
  const [resumeId, setResumeId] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState('')
  const description = job.content || job.description || ''
  const requiredSkills = job.required_skills || []
  const requiredQualifications = job.required_qualifications || []
  const preferredQualifications = job.preferred_qualifications || []
  const totalRequirements = [...requiredSkills, ...requiredQualifications, ...preferredQualifications]
  const latestForJob = analyses.find((item) => item.job_id === job.id)
  const effectiveResumeId = resumeId || latestForJob?.resume_id || resumes[0]?.id || ''
  const resume = resumes.find((item) => item.id === effectiveResumeId)
  const analysis = analyses.find((item) => item.job_id === job.id && item.resume_id === effectiveResumeId)
  const resumeSkills = resume?.skills || []
  const certifications = resume?.sections?.certifications || []
  const matchedRequirements = analysis?.requirement_matches?.filter((item) => item.status === 'matched' || item.status === 'partial') || []
  const improvementRequirements = analysis?.requirement_matches?.filter((item) => item.status === 'missing' || item.status === 'review') || []

  const runAnalysis = async () => {
    if (!effectiveResumeId) { onOpenResumes(); return }
    setAnalyzing(true)
    setAnalysisError('')
    try { await onAnalyze(job.id, effectiveResumeId) }
    catch (error) { setAnalysisError(error.message || '분석 결과를 불러오지 못했습니다.') }
    finally { setAnalyzing(false) }
  }

  const requirementChips = (values, tone = '') => values.length
    ? <div className={`saved-job-chips ${tone}`}>{values.slice(0, 6).map((value, index) => <span key={`${job.id}-${value}-${index}`}>{value}</span>)}{values.length > 6 && <small>+{values.length - 6}</small>}</div>
    : <p className="saved-job-no-data">등록된 정보가 없습니다.</p>

  return <article className="saved-job-card">
    <div className="saved-job-card-top"><label className="resource-select"><input aria-label={`${job.company} ${job.title} 선택`} type="checkbox" checked={selected} onChange={(event) => onToggleSelect(job.id, event.target.checked)} /></label><span className="saved-job-card-icon"><Icon name="briefcase" size={19} /></span><div className="saved-job-heading"><span>{job.company || '회사명 미입력'}</span><h3>{job.title || '모집 직무 미입력'}</h3></div><button className="record-delete-button" type="button" onClick={() => void onDelete(job.id, '공고')} aria-label="공고를 휴지통으로 이동" title="휴지통으로 이동"><Icon name="trash" size={16} /></button></div>
    <div className="saved-job-requirements"><h4>기업 요구 자격 · 역량 · 스킬</h4><div className="saved-job-requirement-grid"><section><b>필수 스킬</b>{requirementChips(requiredSkills, 'saved-job-chips-company')}</section><section><b>필수 자격</b>{requirementChips(requiredQualifications, 'saved-job-chips-company')}</section><section><b>우대 사항</b>{requirementChips(preferredQualifications, 'saved-job-chips-company')}</section></div></div>
    <p className="saved-job-description">{shortText(description, 210) || '등록된 공고 내용이 없습니다.'}</p>
    {description.length > 210 && <details className="saved-job-full-text"><summary>공고 내용 전체 보기</summary><p>{description}</p></details>}
    {resumes.length > 0 ? <div className="saved-job-analysis-control"><label className="field-label">비교할 내 이력서<select value={effectiveResumeId} onChange={(event) => setResumeId(event.target.value)}><option value="">이력서를 선택하세요</option>{resumes.map((item) => <option value={item.id} key={item.id}>{item.name}{item.headline ? ` · ${item.headline}` : ''}</option>)}</select></label><button className="button button-primary button-small" type="button" onClick={() => void runAnalysis()} disabled={analyzing || !effectiveResumeId}>{analyzing ? '비교 중…' : analysis ? '다시 분석' : '이력서와 분석'}</button></div> : <div className="saved-job-no-resume"><span>내 이력서가 있어야 공고 요건과 역량을 비교할 수 있습니다.</span><button type="button" onClick={onOpenResumes}>이력서 등록</button></div>}
    {analysisError && <p className="saved-job-analysis-error" role="alert">{analysisError}</p>}
    {resume && <section className="saved-job-analysis-panel">
      <div className="saved-job-resume-skills"><h4>내가 가진 자격 · 스킬 <small>{resume.name}</small></h4><div className="saved-job-chips saved-job-chips-mine">{[...resumeSkills, ...certifications.map((item) => item.name).filter(Boolean)].slice(0, 8).map((value, index) => <span key={`${resume.id}-${value}-${index}`}>{value}</span>)}{!resumeSkills.length && !certifications.length && <span className="saved-job-no-data">저장 이력서에 기술·자격 정보가 없습니다.</span>}</div></div>
      {analysis ? <div className="saved-job-result"><header><h4>강점과 보완할 점</h4><span>요건 일치 참고치 <b>{analysis.match_score}%</b></span></header>
        <div className="saved-job-result-columns"><div><b className="saved-job-strength-title">강점</b>{analysis.matched_skills?.length || matchedRequirements.length ? <ul>{(analysis.matched_skills?.length ? analysis.matched_skills : matchedRequirements.map((item) => item.criterion)).slice(0, 5).map((item, index) => <li key={`strength-${index}-${item}`}>{item}</li>)}</ul> : <p>일치하는 근거가 확인되지 않았습니다.</p>}</div><div><b className="saved-job-gap-title">보완할 점</b>{analysis.missing_skills?.length || improvementRequirements.length ? <ul>{(analysis.missing_skills?.length ? analysis.missing_skills : improvementRequirements.map((item) => item.criterion)).slice(0, 5).map((item, index) => <li key={`gap-${index}-${item}`}>{item}</li>)}</ul> : <p>현재 등록된 필수 역량에서 큰 공백이 확인되지 않았습니다.</p>}</div></div>
        {analysis.recommendations?.length > 0 && <p className="saved-job-recommendation">보완 제안 · {analysis.recommendations[0]}</p>}
        {analysis.evidence?.length > 0 && <details className="saved-job-evidence"><summary>이력서에서 확인한 근거 보기</summary><ul>{analysis.evidence.slice(0, 5).map((item, index) => <li key={`${item.skill}-${index}`}><b>{item.skill}</b><span>{item.resume_evidence}</span></li>)}</ul></details>}
      </div> : <p className="saved-job-analysis-prompt">이력서를 선택하고 분석하면 강점과 보완할 점을 여기서 확인할 수 있습니다.</p>}
    </section>}
    <div className="saved-job-card-footer"><span>{totalRequirements.length ? `요건 ${totalRequirements.length}개` : '요건 정보 없음'}</span>{job.source_url ? <a href={job.source_url} target="_blank" rel="noreferrer">공고 원문 보기 <Icon name="arrow" size={14} /></a> : <span>원문 URL 미등록</span>}</div>
  </article>
}

function JobsView({ jobs, resumes, analyses, error, onRetry, onCreate, onDelete, onDeleteMany, onAnalyze, onOpenResumes, onTrash }) {
  const [adding, setAdding] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [query, setQuery] = useState('')
  const filteredJobs = jobs.filter((job) => [job.company, job.title, job.description, job.content, ...(job.required_skills || []), ...(job.required_qualifications || []), ...(job.preferred_qualifications || [])].join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  const updateQuery = (value) => { setQuery(value); setSelectedIds([]) }
  return <>
    <SectionHeading eyebrow="SAVED JOBS" title="저장한 공고" description="면접 연습과 분석에 사용할 공고를 찾고 관리하세요." action={<div className="section-heading-actions"><button className="button button-primary" type="button" onClick={() => setAdding((value) => !value)}><Icon name="plus" size={17} /> 공고 등록</button><button className="button button-soft" type="button" onClick={onTrash}><Icon name="trash" size={16} /> 휴지통</button></div>} />
    <ResourceError error={error} onRetry={onRetry} />
    {adding && <JobCreateForm onCreate={onCreate} onCancel={() => setAdding(false)} />}
    {jobs.length > 0 && <div className="saved-job-library-bar"><div className="saved-job-count"><span className="saved-job-count-icon"><Icon name="briefcase" size={17} /></span><span><b>내 공고 보관함</b><small>{jobs.length}건 저장됨</small></span></div><label className="saved-job-search"><Icon name="search" size={17} /><input value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="회사명, 직무, 역량 검색" aria-label="저장한 공고 검색" />{query && <button type="button" onClick={() => updateQuery('')} aria-label="검색어 지우기">×</button>}</label></div>}
    <BulkDeleteToolbar items={filteredJobs} selectedIds={selectedIds} setSelectedIds={setSelectedIds} onDeleteMany={onDeleteMany} label="공고" />
    {jobs.length ? filteredJobs.length ? <div className="saved-job-list">{filteredJobs.map((job) => <SavedJobCard key={job.id} job={job} resumes={resumes} analyses={analyses} onAnalyze={onAnalyze} onDelete={onDelete} selected={selectedIds.includes(job.id)} onToggleSelect={(id, checked) => setSelectedIds((current) => checked ? [...current, id] : current.filter((item) => item !== id))} onOpenResumes={onOpenResumes} />)}</div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="search" size={23} /></span><h3>검색 결과가 없습니다</h3><p>회사명, 직무 또는 요건을 바꿔 다시 검색해 보세요.</p><button className="button button-outline button-small" type="button" onClick={() => updateQuery('')}>검색어 지우기</button></div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="briefcase" size={23} /></span><h3>저장한 공고가 없습니다</h3><p>공고를 등록하면 면접과 분석에서 선택할 수 있습니다.</p><button className="button button-outline button-small" type="button" onClick={() => setAdding(true)}>첫 공고 등록</button></div>}
  </>
}

function AnalysisCreateForm({ resumes, jobs, onCreated, onSelectSection, notify }) {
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

function AnalysesView({ analyses, jobs, resumes, error, onRetry, onCreated, onSelectSection, onDelete, onDeleteMany, notify }) {
  const [adding, setAdding] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const statusLabels = { matched: '충족', partial: '일부 충족', missing: '미충족', review: '확인 필요' }
  const categoryLabels = { required_skill: '필수 역량', required_qualification: '필수 요건', preferred_qualification: '우대 요건' }
  return <>
    <SectionHeading eyebrow="MATCH HISTORY" title="분석 결과" description="공고를 등록해 이력서와 분석하고, 요건별 근거와 보완 제안을 확인하세요. 점수는 합격 가능성을 뜻하지 않습니다." action={<button className="button button-primary" type="button" onClick={() => setAdding((value) => !value)}><Icon name="plus" size={17} /> 공고 분석</button>} />
    <ResourceError error={error} onRetry={onRetry} />
    {adding && <AnalysisCreateForm resumes={resumes} onCreated={onCreated} onSelectSection={onSelectSection} notify={notify} />}
    <BulkDeleteToolbar items={analyses} selectedIds={selectedIds} setSelectedIds={setSelectedIds} onDeleteMany={onDeleteMany} label="분석 결과" />
    {analyses.length ? <div className="analysis-list">{analyses.map((analysis) => {
      const job = jobs.find((item) => item.id === analysis.job_id)
      const resume = resumes.find((item) => item.id === analysis.resume_id)
      return <article className="analysis-card" key={analysis.id}>
      <div className="analysis-score"><b>{analysis.match_score}<small>%</small></b><span>요건 일치 참고값</span><small>합격 가능성 점수가 아닙니다</small></div>
      <div className="analysis-details"><div className="analysis-title-row"><div className="analysis-heading"><h3>{job ? `${job.company} · ${job.title}` : '이력서 분석'}</h3><span>{analysis.created_at ? dateLabel(analysis.created_at) : '저장된 결과'}</span></div><label className="resource-select"><input type="checkbox" checked={selectedIds.includes(analysis.id)} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...current, analysis.id] : current.filter((id) => id !== analysis.id))} /><span>선택</span></label><button className="record-delete-button" type="button" onClick={() => void onDelete(analysis.id, '분석 결과')} aria-label="분석 결과 삭제"><Icon name="trash" size={16} /></button></div>
        {resume && <p className="analysis-resume-label">분석한 이력서 <b>{resume.name}</b></p>}
        <div className="analysis-pills"><span className="pill-positive">일치 역량 <b>{analysis.matched_skills?.length || 0}</b></span><span className="pill-warning">보완 역량 <b>{analysis.missing_skills?.length || 0}</b></span><span className="pill-neutral">확인 요건 <b>{analysis.requirement_matches?.length || 0}</b></span></div>
        <div className="analysis-insight-grid"><section className="analysis-insight analysis-insight-strength"><h4>확인된 강점</h4><p>{analysis.matched_skills?.length ? analysis.matched_skills.join(' · ') : '공고 요건과 직접 맞닿은 역량이 아직 확인되지 않았습니다.'}</p></section><section className="analysis-insight analysis-insight-gap"><h4>보완할 역량</h4><p>{analysis.missing_skills?.length ? analysis.missing_skills.join(' · ') : '분석된 기술 역량 중 보완 항목이 없습니다.'}</p></section></div>
        {analysis.recommendations?.length > 0 && <section className="analysis-recommendations"><h4>다음 보완 제안</h4><ul className="recommendation-list">{analysis.recommendations.slice(0, 3).map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></section>}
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

function InterviewSession({ interview, job, resume, onSave, onDelete, notify }) {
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
  const questionList = interview.questions || []
  const answersCount = questionList.filter((question) => {
    const answer = existingAnswer(question.id)
    return Boolean(answer.answer?.trim() || answer.follow_up_answer?.trim())
  }).length
  const answerProgress = questionList.length ? Math.round((answersCount / questionList.length) * 100) : 0
  const updatedDate = dateLabel(interview.updated_at || interview.created_at)
  return <details className="interview-card">
    <summary className="interview-card-summary">
      <span className="interview-icon"><Icon name="mic" size={20} /></span>
      <span className="interview-summary"><span className="interview-title-row"><b>{modeLabel[interview.mode] || '면접 연습'}</b><em>{answersCount === questionList.length && questionList.length ? '완료' : answersCount ? '진행 중' : '시작 전'}</em></span><small>{job ? `${job.company} · ${job.title}` : '채용 공고 정보 없음'}{resume ? `　·　${resume.name}` : ''}</small><small>{updatedDate} · 질문 {questionList.length}개 · 답변 {answersCount}개</small></span>
      <span className="interview-progress"><span><i style={{ width: `${answerProgress}%` }} /></span><b>{answersCount}/{questionList.length}</b></span><Icon className="interview-card-chevron" name="chevron" size={18} />
    </summary>
    {editing ? <form className="interview-answer-list interview-answer-editor" onSubmit={submit}>
      {questionList.map((question, index) => <div className="interview-answer" key={question.id}>
        <div className="interview-question-heading"><span>{String(index + 1).padStart(2, '0')}</span><b>{question.prompt}</b></div>{question.focus_skill && <small className="interview-focus-skill">중점 역량 · {question.focus_skill}</small>}
        <label className="field-label">내 답변<textarea value={answers[question.id]?.answer || ''} onChange={(event) => changeAnswer(question.id, 'answer', event.target.value)} maxLength={5000} rows={5} /></label>
        <label className="field-label">후속 질문 · {answers[question.id]?.follow_up_prompt || question.follow_up_prompt}<textarea value={answers[question.id]?.follow_up_answer || ''} onChange={(event) => changeAnswer(question.id, 'follow_up_answer', event.target.value)} maxLength={5000} rows={3} /></label>
      </div>)}
      <div className="form-actions"><button className="button button-quiet button-small" type="button" onClick={() => setEditing(false)}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '답변 저장 및 피드백 받기'}</button></div>
    </form> : <div className="interview-answer-list">
      {questionList.map((question, index) => {
        const answer = existingAnswer(question.id)
        const answered = Boolean(answer.answer?.trim() || answer.follow_up_answer?.trim())
        return <article className={`interview-answer ${answered ? '' : 'interview-answer-empty'}`} key={question.id}>
          <div className="interview-question-heading"><span>{String(index + 1).padStart(2, '0')}</span><b>{question.prompt}</b></div>
          {question.focus_skill && <small className="interview-focus-skill">중점 역량 · {question.focus_skill}</small>}
          {answered ? <div className="interview-answer-copy"><h4>내 답변</h4><p>{answer.answer || '기본 답변 없음'}</p>{answer.follow_up_prompt && <div className="interview-follow-up"><b>꼬리 질문</b><p>{answer.follow_up_prompt}</p></div>}{answer.follow_up_answer && <div className="interview-follow-up"><b>후속 답변</b><p>{answer.follow_up_answer}</p></div>}</div> : <p className="interview-not-answered">아직 답변을 작성하지 않았습니다.</p>}
          {answer.feedback && <div className="interview-feedback"><h4>답변 피드백</h4><div className="feedback-tags"><span className={answer.feedback.role_contribution_present ? 'tag-ok' : 'tag-check'}>본인 역할 {answer.feedback.role_contribution_present ? '포함' : '보완'}</span><span className={answer.feedback.measurable_result_present ? 'tag-ok' : 'tag-check'}>수치 근거 {answer.feedback.measurable_result_present ? '포함' : '보완'}</span><span className="tag-neutral">직무 연관성 {answer.feedback.job_relevance === 'high' ? '높음' : answer.feedback.job_relevance === 'some' ? '일부' : '확인 필요'}</span></div>{answer.feedback.suggestions?.length > 0 && <ul>{answer.feedback.suggestions.slice(0, 3).map((suggestion, suggestionIndex) => <li key={`${suggestionIndex}-${suggestion}`}>{suggestion}</li>)}</ul>}</div>}
        </article>
      })}
      {questionList.length === 0 && <div className="interview-no-questions">이 연습에 저장된 질문이 없습니다.</div>}
      <div className="interview-record-actions"><button className="button button-outline button-small" type="button" onClick={beginEdit}>{answersCount ? '답변 수정' : '답변 작성'}</button><button className="record-delete-button" type="button" aria-label="면접 기록을 휴지통으로 이동" title="휴지통으로 이동" onClick={() => void onDelete(interview.id, '면접 연습')}><Icon name="trash" size={16} /></button></div>
    </div>}
  </details>
}

function InterviewsView({ interviews, jobs, resumes, error, onRetry, onCreate, onSave, onDelete, onDeleteMany, notify }) {
  const [adding, setAdding] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  return <>
    <SectionHeading eyebrow="INTERVIEW PRACTICE" title="면접 연습 기록" description="질문에 답하고, 저장된 직무 연관성 및 STAR 피드백을 살펴보세요." action={<button className="button button-primary" type="button" onClick={() => setAdding((value) => !value)}><Icon name="plus" size={17} /> 연습 시작</button>} />
    <ResourceError error={error} onRetry={onRetry} />
    {adding && <InterviewCreateForm jobs={jobs} resumes={resumes} onCreate={onCreate} onCancel={() => setAdding(false)} />}
    <BulkDeleteToolbar items={interviews} selectedIds={selectedIds} setSelectedIds={setSelectedIds} onDeleteMany={onDeleteMany} label="면접 연습" />
    {interviews.length ? <div className="interview-list">{interviews.map((interview) => <div className="interview-select-row" key={interview.id}><label className="resource-select"><input type="checkbox" checked={selectedIds.includes(interview.id)} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...current, interview.id] : current.filter((id) => id !== interview.id))} /><span>선택</span></label><InterviewSession interview={interview} job={jobs.find((item) => item.id === interview.job_id)} resume={resumes.find((item) => item.id === interview.resume_id)} onSave={onSave} onDelete={onDelete} notify={notify} /></div>)}</div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="mic" size={23} /></span><h3>면접 연습 기록이 없습니다</h3><p>연습 세션을 시작하고 답변을 저장해 피드백을 확인하세요.</p><button className="button button-outline button-small" type="button" onClick={() => setAdding(true)}>첫 연습 시작</button></div>}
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
      <div className="profile-form-top"><Avatar user={{ ...user, photo_url: form.photo_url.trim() }} large /><div><h3>기본 정보</h3><p>회원 계정에 저장되는 프로필 정보입니다.</p></div></div>
      <label className="field-label">이름<input name="name" value={form.name} onChange={change} maxLength={100} required /></label>
      <label className="field-label">이메일<input value={user.email} readOnly disabled /><small className="field-help">이메일 변경은 현재 지원하지 않습니다.</small></label>
      <div className="form-two-columns"><label className="field-label">연락처<input name="phone" type="tel" value={form.phone} onChange={change} maxLength={40} placeholder="010-1234-5678" /></label><label className="field-label">거주지 주소<input name="location" value={form.location} onChange={change} maxLength={150} placeholder="예: 서울시 강남구" /></label></div>
      <div className="form-two-columns"><label className="field-label">생년월일<input name="birth_date" type="date" value={form.birth_date} onChange={change} /></label><label className="field-label">프로필 사진 URL<input name="photo_url" type="url" value={form.photo_url} onChange={change} placeholder="https://..." /><small className="field-help">사진 주소를 입력하면 위에서 미리 볼 수 있습니다.</small></label></div>
      <div className="privacy-inline"><Icon name="check" size={16} /><span>주민등록번호는 수집하지 않습니다. 생년월일은 선택 항목입니다.</span></div>
      <div className="profile-ai-guidance"><Icon name="alert" size={16} /><p>AI가 작성한 이력서와 자기소개서는 실제 경험과 사실에 맞는지 확인하고, 필요한 내용을 직접 수정해 사용해 주세요.</p></div>
      <div className="form-actions"><button className="button button-primary" type="submit" disabled={saving}>{saving ? '저장 중...' : '변경사항 저장'}</button></div>
    </form>
  </>
}

function TrashView({ items, error, onRetry, onRestore, onRestoreMany, onPermanentlyDelete, onPermanentlyDeleteMany, onEmpty }) {
  const [selectedIds, setSelectedIds] = useState([])
  const labels = { resumes: '이력서', jobs: '채용 공고', documents: '문서', analyses: '분석 결과', interviews: '면접 연습' }
  const describe = (item) => {
    const record = item.record || {}
    if (item.resource === 'jobs') return `${record.company || '회사 미입력'} · ${record.title || '직무 미입력'}`
    if (item.resource === 'resumes') return record.name || record.headline || '이력서'
    if (item.resource === 'documents') return record.title || '저장 문서'
    if (item.resource === 'analyses') return '이력서와 채용 공고 분석 기록'
    if (item.resource === 'interviews') return `${({ star: 'STAR 면접', competency: '직무 기술 면접', follow_up: '역량 갭 면접' })[record.mode] || '면접 연습'} 기록`
    return '저장 항목'
  }
  return <>
    <SectionHeading eyebrow="RECENTLY DELETED" title="휴지통" description="여기서 복구하면 원래 목록으로 돌아가며, 영구 삭제한 자료는 되돌릴 수 없습니다." action={<button className="button button-soft" type="button" onClick={onRetry}><Icon name="refresh" size={16} /> 새로고침</button>} />
    <ResourceError error={error} onRetry={onRetry} />
    {items.length > 0 && <div className="trash-toolbar"><label className="bulk-select-all"><input type="checkbox" checked={selectedIds.length === items.length} onChange={(event) => setSelectedIds(event.target.checked ? items.map((item) => item.id) : [])} /><span>모두 선택</span></label><span>{selectedIds.length ? `선택된 항목 ${selectedIds.length}개` : `휴지통 ${items.length}개`}</span><div className="trash-toolbar-actions"><button type="button" disabled={!selectedIds.length} onClick={() => void onRestoreMany(selectedIds).then((ok) => ok && setSelectedIds([]))}>선택 복구</button><button type="button" disabled={!selectedIds.length} onClick={() => void onPermanentlyDeleteMany(selectedIds).then((ok) => ok && setSelectedIds([]))}>선택 영구 삭제</button><button className="trash-empty-action" type="button" onClick={() => void onEmpty(items.map((item) => item.id)).then((ok) => ok && setSelectedIds([]))}>휴지통 비우기</button></div></div>}
    {items.length ? <div className="trash-list">{items.map((item) => <article className="trash-item" key={item.id}>
      <label className="resource-select"><input aria-label={`${describe(item)} 선택`} type="checkbox" checked={selectedIds.includes(item.id)} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))} /></label>
      <span className="trash-item-icon"><Icon name={item.resource === 'jobs' ? 'briefcase' : item.resource === 'interviews' ? 'mic' : item.resource === 'analyses' ? 'chart' : item.resource === 'documents' ? 'edit' : 'file'} size={18} /></span>
      <div className="trash-item-copy"><b>{describe(item)}</b><span>{labels[item.resource] || '자료'} · 삭제일 {dateLabel(item.deleted_at)}</span></div>
      <div className="trash-item-actions"><button type="button" onClick={() => void onRestore(item.id).then((ok) => ok && setSelectedIds((current) => current.filter((id) => id !== item.id)))}>복구</button><button type="button" onClick={() => void onPermanentlyDelete(item.id).then((ok) => ok && setSelectedIds((current) => current.filter((id) => id !== item.id)))}>영구 삭제</button></div>
    </article>)}</div> : <div className="panel empty-state"><span className="empty-icon"><Icon name="trash" size={23} /></span><h3>휴지통이 비어 있어요</h3><p>삭제한 이력서, 공고, 문서, 분석과 면접 기록이 여기에 모입니다.</p></div>}
  </>
}

const navItems = [
  ['overview', '한눈에 보기', 'grid'],
  ['resumes', '내 이력서', 'file'], ['jobs', '저장한 공고', 'briefcase'], ['documents', '자소서·문서', 'edit'],
  ['analyses', '분석 결과', 'chart'], ['interviews', '면접 연습', 'mic'],
  ['trash', '휴지통', 'trash'],
  ['profile', '프로필 설정', 'user'],
]

export default function MyPage({ user, onUserUpdate, onReauth }) {
  const [section, setSection] = useState('overview')
  const [data, setData] = useState(emptyData)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(true)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [toast, setToast] = useState(null)
  const jobCleanupInFlight = useRef(new Set())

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

    const jobsResult = results[resources.findIndex(([key]) => key === 'jobs')]
    if (jobsResult?.status === 'fulfilled') {
      const records = Array.isArray(jobsResult.value) ? jobsResult.value : []
      // The API returns stored jobs in insertion order and does not include created_at.
      const { uniqueJobs, duplicates } = deduplicateJobs(records, { newestFirst: false })
      if (duplicates.length) {
        const availableDuplicates = duplicates.filter((job) => !jobCleanupInFlight.current.has(job.id))
        availableDuplicates.forEach((job) => jobCleanupInFlight.current.add(job.id))
        const deleteResults = await Promise.allSettled(availableDuplicates.map((job) => apiRequest(`/jobs/${encodeURIComponent(job.id)}`, { method: 'DELETE' })))
        deleteResults.forEach((result, index) => {
          const duplicate = availableDuplicates[index]
          jobCleanupInFlight.current.delete(duplicate.id)
          if (result.status === 'rejected' && result.reason.status !== 404) {
            nextErrors.jobs = `중복 공고를 휴지통으로 옮기지 못했습니다. 다시 새로고침해 주세요. (${result.reason.message})`
            if (result.reason.status === 401) expired = true
          }
        })
        const failedIds = new Set(deleteResults.flatMap((result, index) => result.status === 'rejected' && result.reason.status !== 404 ? [availableDuplicates[index].id] : []))
        nextData.jobs = [...uniqueJobs, ...duplicates.filter((job) => failedIds.has(job.id))]
        const movedCount = availableDuplicates.length - failedIds.size
        if (movedCount > 0) {
          try {
            const trash = await apiRequest('/trash')
            if (Array.isArray(trash)) nextData.trash = trash
          } catch (trashError) {
            if (!nextErrors.trash) nextErrors.trash = trashError.message
            if (trashError.status === 401) expired = true
          }
          setToast({ message: `중복 채용 공고 ${movedCount}개를 휴지통으로 옮겼습니다. 최신 공고는 남겨 두었습니다.`, type: 'success' })
        }
      } else {
        nextData.jobs = uniqueJobs
      }
    }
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
  const createJob = async (payload) => {
    await apiRequest('/jobs', { method: 'POST', body: payload })
    notify('채용 공고를 저장했습니다.')
    await loadData()
  }
  const analyzeSavedJob = async (jobId, resumeId) => {
    await apiRequest('/analyses', { method: 'POST', body: { job_id: jobId, resume_id: resumeId } })
    notify('공고와 이력서 분석 결과를 저장했습니다.')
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
  const deleteRecords = async (resource, ids, label) => {
    if (!ids.length) return false
    const prompt = ids.length === 1
      ? `${label}를 휴지통으로 옮길까요? 휴지통에서 다시 복구할 수 있습니다.`
      : `선택한 ${label} ${ids.length}개를 휴지통으로 옮길까요? 휴지통에서 다시 복구할 수 있습니다.`
    if (!window.confirm(prompt)) return false
    const results = await Promise.allSettled(ids.map((id) => apiRequest(`/${resource}/${encodeURIComponent(id)}`, { method: 'DELETE' })))
    const failed = results.filter((result) => result.status === 'rejected').length
    await loadData()
    if (failed) {
      notify(`${label} ${ids.length - failed}개를 휴지통으로 옮겼고 ${failed}개는 처리하지 못했습니다.`, 'error')
      return false
    }
    notify(`${label} ${ids.length}개를 휴지통으로 옮겼습니다.`)
    return true
  }

  const trashAction = async (ids, action, confirmed = false) => {
    if (!ids.length) return false
    const permanent = action === 'delete'
    if (permanent && !confirmed && !window.confirm(`${ids.length}개 항목을 영구 삭제할까요? 이 작업은 되돌릴 수 없습니다.`)) return false
    const results = await Promise.allSettled(ids.map((id) => apiRequest(`/trash/${encodeURIComponent(id)}${action === 'restore' ? '/restore' : ''}`, { method: action === 'restore' ? 'POST' : 'DELETE' })))
    const failed = results.filter((result) => result.status === 'rejected').length
    await loadData()
    if (failed) {
      notify(`${ids.length - failed}개를 처리했고 ${failed}개는 처리하지 못했습니다.`, 'error')
      return false
    }
    notify(permanent ? `${ids.length}개 항목을 영구 삭제했습니다.` : `${ids.length}개 항목을 복구했습니다.`)
    return true
  }
  const emptyTrash = async (ids) => {
    if (!ids.length) return false
    if (!window.confirm(`휴지통의 ${ids.length}개 항목을 모두 영구 삭제할까요? 이 작업은 되돌릴 수 없습니다.`)) return false
    return trashAction(ids, 'delete', true)
  }

  const selectedNav = navItems.find(([id]) => id === section) || navItems[0]
  return (
    <main className="mypage-shell">
      <div className="mypage-container">
        <aside className="mypage-sidebar">
          <div className="sidebar-profile"><Avatar user={user} large /><div><b>{user.name}</b><span>회원 계정</span></div></div>
          <div className="sidebar-label">MY WORKSPACE</div>
          <nav className="workspace-nav" aria-label="마이페이지 메뉴">{navItems.map(([id, label, icon]) => <button className={`workspace-nav-item ${section === id ? 'selected' : ''}`} type="button" key={id} onClick={() => setSection(id)} aria-current={section === id ? 'page' : undefined}><Icon name={icon} size={19} /><span>{label}</span>{id === 'trash' && data.trash.length > 0 && <small>{data.trash.length}</small>}</button>)}</nav>
          <div className="sidebar-help"><span className="help-spark">✦</span><b>결과는 참고 자료예요</b><p>분석과 피드백은 준비를 돕기 위한 정보이며, 채용 결과를 단정하지 않습니다.</p></div>
        </aside>

        <div className="mypage-content">
          <div className="mypage-topline"><div className="breadcrumb"><span>Workspace</span><Icon name="chevron" size={14} /><b>{selectedNav[1]}</b></div><div className="topline-right"><span className="sync-label"><span /> 저장 계정</span><button className="icon-button refresh-button" type="button" onClick={retry} disabled={loading} aria-label="자료 새로고침" title="새로고침"><span className={loading ? 'refresh-spinning' : ''}>↻</span></button></div></div>
          {sessionExpired && <div className="session-alert" role="alert"><Icon name="alert" size={18} /><span>로그인 정보가 만료되었습니다. 다시 로그인해 주세요.</span><button type="button" onClick={onReauth}>다시 로그인</button></div>}
          {loading && <div className="loading-line"><span className="loader loader-small" /> 저장한 자료를 불러오는 중...</div>}

          {section === 'overview' && <Overview user={user} data={data} onSelect={setSection} />}
          {section === 'resumes' && <ResumesView resumes={data.resumes} error={errors.resumes} onRetry={retry} onSave={updateResume} onCreate={createResume} onDelete={(id, label) => deleteRecords('resumes', [id], label)} onDeleteMany={(ids, label) => deleteRecords('resumes', ids, label)} onTrash={() => setSection('trash')} notify={notify} />}
          {section === 'jobs' && <JobsView jobs={data.jobs} resumes={data.resumes} analyses={data.analyses} error={errors.jobs} onRetry={retry} onCreate={createJob} onAnalyze={analyzeSavedJob} onOpenResumes={() => setSection('resumes')} onDelete={(id, label) => deleteRecords('jobs', [id], label)} onDeleteMany={(ids, label) => deleteRecords('jobs', ids, label)} onTrash={() => setSection('trash')} />}
          {section === 'documents' && <DocumentsView documents={data.documents} error={errors.documents} onRetry={retry} onSave={updateDocument} onCreate={createDocument} onDelete={(id, label) => deleteRecords('documents', [id], label)} onDeleteMany={(ids, label) => deleteRecords('documents', ids, label)} onTrash={() => setSection('trash')} notify={notify} user={user} />}
          {section === 'analyses' && <AnalysesView analyses={data.analyses} jobs={data.jobs} resumes={data.resumes} error={errors.analyses} onRetry={retry} onCreated={refreshAfterAnalysis} onSelectSection={setSection} onDelete={(id, label) => deleteRecords('analyses', [id], label)} onDeleteMany={(ids, label) => deleteRecords('analyses', ids, label)} notify={notify} />}
          {section === 'interviews' && <InterviewsView interviews={data.interviews} jobs={data.jobs} resumes={data.resumes} error={errors.interviews} onRetry={retry} onCreate={createInterview} onSave={updateInterview} onDelete={(id, label) => deleteRecords('interviews', [id], label)} onDeleteMany={(ids, label) => deleteRecords('interviews', ids, label)} notify={notify} />}
          {section === 'trash' && <TrashView items={data.trash} error={errors.trash} onRetry={retry} onRestore={(id) => trashAction([id], 'restore')} onRestoreMany={(ids) => trashAction(ids, 'restore')} onPermanentlyDelete={(id) => trashAction([id], 'delete')} onPermanentlyDeleteMany={(ids) => trashAction(ids, 'delete')} onEmpty={emptyTrash} />}
          {section === 'profile' && <ProfileView user={user} onUserUpdate={onUserUpdate} notify={notify} />}
        </div>
      </div>
      {toast && <div className={`toast toast-${toast.type}`} role="status"><Icon name={toast.type === 'error' ? 'alert' : 'check'} size={18} />{toast.message}</div>}
    </main>
  )
}
