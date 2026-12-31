import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest } from '../api'
import { readCertificate } from '../api/resumeApi'
import { normalizeSkill } from '../utils/resumeSkills'
import { printWindowContent } from '../utils/printWindow'
import Icon from '../Icons.jsx'
import { deduplicateJobs } from '../utils/jobDuplicates.js'

const emptyData = { resumes: [], jobs: [], documents: [], analyses: [], interviews: [], trash: [] }
const profilePhotoKey = (userId) => `goodvibe_profile_photo_${userId || 'account'}`
const resources = [
  ['resumes', '/resumes'],
  ['jobs', '/jobs'],
  ['documents', '/documents'],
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

function documentKind(document) {
  if (document.kind) return document.kind
  const title = String(document.title || '').trim()
  if (/^(?:자소서|자기소개서)[:：]/.test(title)) return 'cover_letter'
  if (/^(?:이력서 메모|resume note)/i.test(title)) return 'resume_note'
  return 'other'
}

function groupCoverLettersByApplication(records) {
  const groups = new Map()
  records.forEach((document) => {
    const groupId = document.cover_letter_group_id || `legacy:${document.id}`
    const current = groups.get(groupId) || []
    current.push(document)
    groups.set(groupId, current)
  })
  return [...groups.entries()].map(([id, documents]) => ({
    id,
    documents: documents.sort((left, right) => (Date.parse(left.created_at || '') || 0) - (Date.parse(right.created_at || '') || 0)),
    savedAt: documents[0]?.created_at || documents[0]?.updated_at,
    title: documents.find((document) => document.cover_letter_title?.trim())?.cover_letter_title?.trim()
      || documents[0]?.title?.replace(/^(?:자소서|자기소개서)[:：]\s*/, '')
      || '자기소개서',
  }))
}

function countTrashDisplayItems(items) {
  const coverLetterItems = items.filter((item) => item.resource === 'documents' && documentKind(item.record || {}) === 'cover_letter')
  const coverLetterGroups = groupCoverLettersByApplication(coverLetterItems.map((item) => item.record || {}))
  return items.length - coverLetterItems.length + coverLetterGroups.length
}

function Avatar({ user, large = false }) {
  let cachedPhoto = ''
  try { cachedPhoto = user?.id ? localStorage.getItem(profilePhotoKey(user.id)) || '' : '' } catch { /* ignore */ }
  const photo = user.photo_url || cachedPhoto
  if (photo) return <img className={`avatar ${large ? 'avatar-large' : ''}`} src={photo} alt={`${user.name} 프로필`} />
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

function printDocumentPreview() {
  const paper = document.querySelector('.document-preview-body .resume-template-paper, .document-preview-body .cover-letter-template-paper, .mypage-content .resume-template-paper, .mypage-content .cover-letter-template-paper')
  if (!paper) return
  if (paper.matches('.resume-template-paper')) {
    return printWindowContent(paper.outerHTML, '이력서 인쇄')
  }
  const printWindow = window.open('', '_blank', 'width=900,height=1000')
  if (!printWindow) return
  const styles = [...document.querySelectorAll('link[rel="stylesheet"], style')].map((node) => node.outerHTML).join('\n')
  let printTriggered = false
  const triggerPrint = () => {
    if (printTriggered || printWindow.closed) return
    printTriggered = true
    printWindow.focus()
    printWindow.print()
    printWindow.close()
  }
  printWindow.document.open()
  printWindow.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>문서 인쇄</title>${styles}<style>body{margin:0;padding:18px;background:#fff}.resume-template-paper,.cover-letter-template-paper{width:auto!important;max-width:790px!important;margin:0 auto!important;box-shadow:none!important}@page{size:A4 portrait;margin:12mm}@media print{body{padding:0}body *{visibility:visible!important}.resume-template-paper,.cover-letter-template-paper{break-inside:avoid}}</style></head><body>${paper.innerHTML}</body></html>`)
  printWindow.document.close()
  printWindow.onload = triggerPrint
  const waitForLoad = () => {
    if (printTriggered || printWindow.closed) return
    if (printWindow.document.readyState === 'complete') triggerPrint()
    else setTimeout(waitForLoad, 50)
  }
  waitForLoad()
}

function DocumentPreviewModal({ title, subtitle, onClose, children, variant = '', onPrint }) {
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

  return (
    <div className="document-preview-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className={`document-preview-dialog ${variant}`} role="dialog" aria-modal="true" aria-label={`${title} 문서 미리보기`}>
        <header className="document-preview-header">
          <div><span className="eyebrow">DOCUMENT PREVIEW</span><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
          <div className="document-preview-header-actions">{onPrint && <button className="button button-outline button-small" type="button" onClick={onPrint}>인쇄</button>}<button className="document-preview-close" type="button" onClick={onClose} aria-label="미리보기 닫기">×</button></div>
        </header>
        <div className="document-preview-body">{children}</div>
      </section>
    </div>
  )
}

function ResourceError({ error, onRetry }) {
  if (!error) return null
  return <div className="resource-error"><Icon name="alert" size={17} /><span>{error}</span>{onRetry && <button type="button" onClick={onRetry}>다시 불러오기</button>}</div>
}

function BulkDeleteToolbar({ items, selectedIds, setSelectedIds, onDeleteMany, label }) {
  const allSelected = items.length > 0 && items.every((item) => selectedIds.includes(item.id))
  const deleteSelected = async () => {
    if (await onDeleteMany(selectedIds, label)) setSelectedIds([])
  }
  const deleteAll = async () => {
    if (await onDeleteMany(items.map((item) => item.id), label)) setSelectedIds([])
  }
  return (
    <div className="bulk-delete-toolbar">
      <label className="bulk-select-all">
        <input
          type="checkbox"
          disabled={!items.length}
          checked={allSelected}
          onChange={(event) => setSelectedIds(event.target.checked ? items.map((item) => item.id) : [])}
        />
        <span>모두 선택</span>
      </label>
      <span className="bulk-delete-count">
        {selectedIds.length ? `선택된 항목 ${selectedIds.length}개` : '항목을 선택해 관리하세요'}
      </span>
      <div className="bulk-delete-actions">
        <button type="button" disabled={!selectedIds.length} onClick={() => void deleteSelected()}>선택 삭제</button>
        <button type="button" className="bulk-delete-all" disabled={!items.length} onClick={() => void deleteAll()}>전체 삭제</button>
      </div>
    </div>
  )
}

/* ================= 1. 한눈에 보기 ================= */
function Overview({ data, onNavigate }) {
  const panelRef = useRef(null)
  const [showCardImage, setShowCardImage] = useState(true)

  useEffect(() => {
    const node = panelRef.current
    if (!node) return undefined

    const updateImageVisibility = () => {
      // 카드 영역의 실제 가로폭이 760px 미만으로 줄어들어
      // 우측 이미지가 설명글을 침범하려고 하면 이미지를 숨깁니다.
      const width = node.getBoundingClientRect().width
      setShowCardImage(width >= 760)
    }

    updateImageVisibility()

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateImageVisibility)
      observer.observe(node)
      return () => observer.disconnect()
    }

    window.addEventListener('resize', updateImageVisibility)
    return () => window.removeEventListener('resize', updateImageVisibility)
  }, [])

  const coverLetterCount = new Set(data.documents.map((document) => {
    if (document.cover_letter_group_id) return `group:${document.cover_letter_group_id}`
    if (document.cover_letter_title) return `title:${document.cover_letter_title}`
    return `document:${document.id}`
  })).size

  const metrics = [
    {
      label: '이력서',
      desc: '작성하거나 첨부하여 추출한 표준 이력서를 확인하고 수정합니다.',
      value: data.resumes.length,
      icon: 'file',
      tone: 'orange',
      to: 'resumes',
      image: '/images/이력서.jpg',
    },
    {
      label: '자기소개서',
      desc: '기업별 자기소개서 초안과 문항별 작성 내역을 관리합니다.',
      value: coverLetterCount,
      icon: 'edit',
      tone: 'green',
      to: 'documents',
      image: '/images/자소서.jpg',
    },
    {
      label: '기업 공고',
      desc: '관심 있는 채용 공고와 핵심 자격 요건을 한곳에 모아둡니다.',
      value: data.jobs.length,
      icon: 'briefcase',
      tone: 'blue',
      to: 'jobs',
      image: '/images/기업.jpg',
    },
    {
      label: '면접 데이터',
      desc: '직무 기술 및 역량 갭 모의 면접 질문과 STAR 피드백 기록입니다.',
      value: data.interviews.length,
      icon: 'mic',
      tone: 'lavender',
      to: 'interviews',
      image: '/images/면접.jpg',
    },
    {
      label: '휴지통',
      desc: '임시 삭제된 자료를 원래 목록으로 복구하거나 영구 삭제합니다.',
      value: countTrashDisplayItems(data.trash),
      icon: 'trash',
      tone: 'neutral',
      to: 'trash',
      image: '/images/휴지통.jpg',
    },
  ]

  return (
    <section className="overview-dashboard" aria-label="저장 자료 현황">
      <SectionHeading
        eyebrow="MY MATERIALS"
        title="저장 자료 현황"
        description="항목을 선택하면 해당 보관함으로 바로 이동해 상세 내용을 관리할 수 있습니다."
      />

      <div className="overview-dashboard-layout" ref={panelRef}>
        <section className="overview-stats-panel" aria-label="저장 자료 현황">
          <div
            className="metric-grid"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            {metrics.map((metric) => (
              <button
                className="metric-card overview-metric-card"
                type="button"
                onClick={() => onNavigate(metric.to)}
                key={metric.label}
                style={{
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  padding: '22px 28px',
                  gap: '24px',
                  textAlign: 'left',
                  minHeight: '96px',
                }}
              >
                {showCardImage && (
                  <div className="overview-card-diagonal-visual" aria-hidden="true">
                    <img src={metric.image} alt="" />
                  </div>
                )}

                <div
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '20px',
                    minWidth: 0,
                    flex: 1,
                    paddingRight: showCardImage ? '240px' : '8px',
                  }}
                >
                  <span
                    className={`metric-icon metric-${metric.tone}`}
                    style={{
                      width: '54px',
                      height: '54px',
                      borderRadius: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon name={metric.icon} size={28} />
                  </span>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', minWidth: 0 }}>
                    <span
                      className="metric-label"
                      style={{
                        fontSize: '1.15rem',
                        fontWeight: 800,
                        color: '#162419',
                        lineHeight: 1.25,
                      }}
                    >
                      {metric.label}
                    </span>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '0.88rem',
                        color: '#546657',
                        lineHeight: 1.4,
                        wordBreak: 'keep-all',
                      }}
                    >
                      {metric.desc}
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: '4px',
                    flexShrink: 0,
                    paddingLeft: '16px',
                  }}
                >
                  <b style={{ fontSize: '1.65rem', fontWeight: 900, color: '#162419', lineHeight: 1 }}>
                    {metric.value}
                    <small style={{ fontSize: '0.95rem', fontWeight: 700, color: '#546657', marginLeft: '3px' }}>
                      건
                    </small>
                  </b>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </section>
  )
}

function readResumeTag(content, tag) {
  const match = String(content || '').match(new RegExp(`(?:^|\\n)\\[${tag}\\]\\s*([^\\n]*)`, 'm'))
  return match?.[1]?.trim() || ''
}

function maskResidentNumber(value = '') {
  return String(value).replace(/(\d{6})\s*-?\s*[1-8]\d{6}\b/g, '$1-*******')
}

function ResumeTableSection({ title, columns, rows }) {
  const visibleRows = rows.length ? rows : [columns.map(() => '-')]
  return (
    <section className="resume-template-section">
      <h3><i />{title}</h3>
      <div className="resume-template-table-wrap">
        <table className="resume-template-table">
          <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
          <tbody>
            {visibleRows.map((row, index) => <tr key={`${title}-${index}`}>{row.map((cell, cellIndex) => <td key={`${index}-${cellIndex}`}>{cell || '-'}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function ResumeDetails({ resume }) {
  const sections = resume.sections || {}
  const education = sections.education || []
  const experience = sections.experience || []
  const trainingAndActivities = [...(sections.training || []), ...(sections.activities || []), ...(sections.projects || [])]
  const certificates = (sections.certifications || []).map(readCertificate)
  const skills = (resume.skills || []).map(normalizeSkill)
  const military = readResumeTag(resume.content, '병역').split('|').map((value) => value.trim())
  const targetCompany = readResumeTag(resume.content, '지원기업')
  const targetRole = readResumeTag(resume.content, '희망직무') || resume.headline
  const contact = {
    birth: maskResidentNumber(readResumeTag(resume.content, '생년월일')),
    phone: readResumeTag(resume.content, '연락처'),
    email: readResumeTag(resume.content, '이메일'),
    address: readResumeTag(resume.content, '주소'),
  }
  const skillRows = []
  for (let i = 0; i < skills.length; i += 2) {
    const left = skills[i]
    const right = skills[i + 1]
    skillRows.push([left.name, left.level, right?.name, right?.level])
  }
  const dateRange = (entry) => [entry.start_date, entry.end_date].filter(Boolean).join(' ~ ')

  return (
    <article className="resume-template-paper">
      <header className="resume-template-heading"><h2>이 력 서</h2><p>지원 업체 및 분야 : {targetCompany || targetRole || '-'}</p></header>
      <table className="resume-template-contact">
        <tbody>
          <tr>
            {resume.photo && <td rowSpan={3} style={{ width: '104px' }}>
              <img src={resume.photo} alt="증명사진" style={{ width: '87px', height: '116px', objectFit: 'cover', margin: 'auto', display: 'block' }} />
            </td>}
            <th>이 름</th><td>{resume.name || '-'}</td><th>생년월일</th><td>{contact.birth || '-'}</td>
          </tr>
          <tr><th>휴대폰</th><td>{contact.phone || '-'}</td><th>E-mail</th><td>{contact.email || '-'}</td></tr>
          <tr><th>주 소</th><td colSpan="3">{contact.address || '-'}</td></tr>
        </tbody>
      </table>
      <ResumeTableSection title="학력사항" columns={['재학기간', '학교명', '전공', '졸업구분']} rows={education.map((entry) => [dateRange(entry), entry.school, entry.field_of_study, entry.degree])} />
      <ResumeTableSection title="경력사항" columns={['근무기간', '회사명', '직위', '담당 업무']} rows={experience.map((entry) => [dateRange(entry), entry.company, entry.role, entry.description])} />
      <ResumeTableSection title="대외 활동 및 교육사항" columns={['교육기간', '교육명', '교육내용', '교육기관']} rows={trainingAndActivities.map((entry) => [dateRange(entry), entry.name, entry.description, entry.institution || entry.organization])} />
      <ResumeTableSection title="자격증 및 수상경력" columns={['자격증명', '취득일', '자격증 번호', '발행기관']} rows={certificates.map((entry) => [entry.name, entry.date, entry.number, entry.issuer])} />
      {military.length > 1 && <ResumeTableSection title="병역사항" columns={['복무기간', '군별', '병과', '계급', '전역유무']} rows={[[...military.slice(0, 4), military[4] || '']]} />}
      <ResumeTableSection title="프로그램 활용 능력" columns={['프로그램명', '수준', '프로그램명', '수준']} rows={skillRows} />
      {resume.summary && <section className="resume-template-summary"><b>[핵심 역량 요약]</b><p>{resume.summary}</p></section>}
      <footer className="resume-template-footer">위의 기재사항은 사실과 다름이 없음을 확인합니다.<br /><b>작성자 : {resume.name || '-'} (인)</b></footer>
      {resume.content && <details className="resume-template-original"><summary>이력서 원문 보기</summary><pre>{resume.content}</pre></details>}
    </article>
  )
}

function ResumeCard({ resume, onDelete, selected, onToggleSelect }) {
  const [previewing, setPreviewing] = useState(false)
  const resumeTitle = resume.headline || resume.name || '제목이 등록되지 않았습니다.'
  const resumeDescription = `지원자 · ${resume.name || '이름 미입력'}${resume.summary ? ` · ${resume.summary}` : ''}`

  return (
    <>
      <article className="resume-card" key={resume.id}>
        <div className="document-card cover-letter-group-header">
          <label className="resource-select document-select"><input aria-label={`${resume.name} 선택`} type="checkbox" checked={selected} onChange={(event) => onToggleSelect(resume.id, event.target.checked)} /></label>
          <span className="document-icon"><Icon name="file" size={19} /></span>
          <span className="document-summary"><span className="document-title-line"><b title={resumeTitle}>{resumeTitle}</b></span><small>{resumeDescription}</small></span>
          <div className="cover-letter-group-actions"><Link className="button button-outline button-small" to={`/resume-builder?resumeId=${encodeURIComponent(resume.id)}`}>문항 수정</Link><button className="button button-outline button-small" type="button" onClick={() => setPreviewing(true)}>미리보기 · 인쇄</button></div>
          <button className="record-delete-button" type="button" onClick={() => void onDelete(resume.id, '이력서')} aria-label="이력서를 휴지통으로 이동" title="휴지통으로 이동"><Icon name="trash" size={16} /></button>
        </div>
      </article>
      {previewing && <DocumentPreviewModal title={resume.headline || resume.name} subtitle={resume.name || '이력서'} onClose={() => setPreviewing(false)} onPrint={printDocumentPreview} variant="resume-template-modal"><ResumeDetails resume={resume} /></DocumentPreviewModal>}
    </>
  )
}

/* ================= 2. 내 이력서 ================= */
function ResumesView({ resumes, error, onRetry, onDelete, onDeleteMany }) {
  const [selectedIds, setSelectedIds] = useState([])
  const [query, setQuery] = useState('')
  const filteredResumes = resumes.filter((resume) => [resume.headline, resume.name, resume.summary, ...(resume.skills || [])].join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  const updateQuery = (value) => { setQuery(value); setSelectedIds([]) }

  let content
  if (resumes.length === 0) {
    content = <div className="panel empty-state"><span className="empty-icon"><Icon name="file" size={23} /></span><h3>저장된 이력서가 없습니다</h3><p>이력서 작성 페이지에서 작성하고 저장하면 이곳에서 확인할 수 있습니다.</p><Link className="button button-outline button-small" to="/resume-builder">이력서 작성하기</Link></div>
  } else if (filteredResumes.length === 0) {
    content = <div className="panel empty-state"><span className="empty-icon"><Icon name="search" size={23} /></span><h3>검색 결과가 없습니다</h3><p>이름, 직무 또는 기술을 바꿔 다시 검색해 보세요.</p><button className="button button-outline button-small" type="button" onClick={() => updateQuery('')}>검색어 지우기</button></div>
  } else {
    content = (
      <div className="view-scroll-wrap">
        <div className="resume-grid">
          {filteredResumes.map((resume) => <ResumeCard resume={resume} key={resume.id} onDelete={onDelete} selected={selectedIds.includes(resume.id)} onToggleSelect={(id, checked) => setSelectedIds((current) => checked ? [...current, id] : current.filter((item) => item !== id))} />)}
        </div>
      </div>
    )
  }

  return (
    <div className="view-scroll-container">
      <SectionHeading eyebrow="MY RESUMES" title="내 이력서" description="저장한 이력서를 확인하고 미리보거나 인쇄하세요." />
      <ResourceError error={error} onRetry={onRetry} />
      <BulkDeleteToolbar items={filteredResumes} selectedIds={selectedIds} setSelectedIds={setSelectedIds} onDeleteMany={onDeleteMany} label="이력서" />
      <label className="saved-job-search"><Icon name="search" size={17} /><input value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="이름, 직무, 기술 검색" aria-label="저장한 이력서 검색" />{query && <button type="button" onClick={() => updateQuery('')} aria-label="검색어 지우기">×</button>}</label>
      {content}
    </div>
  )
}

function CoverLetterPreview({ documents, targetRole }) {
  const order = ['지원 동기', '직무 경험 및 역량', '성장과정']
  const sorted = [...documents].sort((left, right) => {
    const cleanTitle = (document) => (document.title || '').replace(/^자소서[:：]\s*/, '')
    const leftIndex = order.indexOf(cleanTitle(left))
    const rightIndex = order.indexOf(cleanTitle(right))
    return (leftIndex < 0 ? order.length : leftIndex) - (rightIndex < 0 ? order.length : rightIndex)
  })
  return (
    <article className="cover-letter-template-paper" style={{ minHeight: 0, border: '1px solid #c9d9cf', borderRadius: 14, boxShadow: '0 2px 8px rgba(30, 42, 34, .06)' }}>
      <header className="cover-letter-template-heading" style={{ alignItems: 'end', margin: '0 0 24px', paddingBottom: 13 }}>
        <div><p style={{ display: 'inline-block', margin: '0 0 9px', padding: '5px 9px', borderRadius: 5, background: '#e6f1e8' }}>지원 기업 · 직무 : {targetRole || '미입력'}</p><h2>자 기 소 개 서</h2></div>
      </header>
      <div className="cover-letter-template-sections">
        {sorted.length ? sorted.map((document, index) => {
          const title = (document.title || '').replace(/^자소서[:：]\s*/, '') || '자기소개서'
          const knownIndex = order.indexOf(title)
          return (
            <section className="cover-letter-template-section" key={document.id || `${title}-${index}`}>
              <header><b>{knownIndex >= 0 ? knownIndex + 1 : index + 1}. {title}</b><span>({Array.from(document.content || '').length}자)</span></header>
              <p>{document.content || '작성된 내용이 없습니다.'}</p>
            </section>
          )
        }) : <p className="cover-letter-template-empty">저장된 자기소개서 내용이 없습니다.</p>}
      </div>
    </article>
  )
}

function CoverLetterGroup({ group, selectedIds, setSelectedIds, onDeleteMany }) {
  const [previewing, setPreviewing] = useState(false)
  const firstDocument = group.documents[0]
  const editPath = firstDocument?.cover_letter_group_id
    ? `/cover-letter?groupId=${encodeURIComponent(firstDocument.cover_letter_group_id)}`
    : `/cover-letter?documentId=${encodeURIComponent(firstDocument?.id || '')}`
  const coverLetterTitle = group.documents.find((document) => document.cover_letter_title?.trim())?.cover_letter_title?.trim() || group.title
  const groupIds = group.documents.map((document) => document.id)
  const allSelected = groupIds.length > 0 && groupIds.every((id) => selectedIds.includes(id))
  const toggleSelectGroup = (event) => {
    const checked = event.target.checked
    setSelectedIds((current) => checked ? [...new Set([...current, ...groupIds])] : current.filter((id) => !groupIds.includes(id)))
  }
  return (
    <div className="cover-letter-group">
      <div className="document-card cover-letter-group-header">
        <label className="resource-select document-select"><input aria-label={`${coverLetterTitle} 선택`} type="checkbox" checked={allSelected} onChange={toggleSelectGroup} /></label>
        <span className="document-icon"><Icon name="edit" size={19} /></span>
        <span className="document-summary"><span className="document-title-line"><b title={coverLetterTitle}>{coverLetterTitle}</b></span><small>{group.documents.length}개 문항 · 저장 {dateLabel(group.savedAt)}</small></span>
        <div className="cover-letter-group-actions"><Link className="button button-outline button-small" to={editPath}>문항 수정</Link><button className="button button-outline button-small" type="button" onClick={() => setPreviewing(true)}>미리보기 · 인쇄</button></div>
        <button className="record-delete-button" type="button" onClick={() => void onDeleteMany(groupIds, '문서')} aria-label="자기소개서를 휴지통으로 이동" title="휴지통으로 이동"><Icon name="trash" size={16} /></button>
      </div>
      {previewing && <DocumentPreviewModal title={coverLetterTitle} subtitle={`${group.documents.length}개 문항 · 자기소개서`} onClose={() => setPreviewing(false)} onPrint={printDocumentPreview} variant="cover-letter-template-modal"><CoverLetterPreview documents={group.documents} targetRole={coverLetterTitle} /></DocumentPreviewModal>}
    </div>
  )
}

function DocumentItem({ document, onSave, onDelete, notify, selected, onToggleSelect }) {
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

  const kind = documentKind(document)
  const kindLabel = kind === 'cover_letter' ? '자기소개서' : kind === 'resume_note' ? '이력서 메모' : '기타 문서'
  const coverLetterEditPath = document.cover_letter_group_id
    ? `/cover-letter?groupId=${encodeURIComponent(document.cover_letter_group_id)}`
    : `/cover-letter?documentId=${encodeURIComponent(document.id)}`

  return (
    <>
      <details className="document-card">
        <summary>
          <label className="resource-select document-select" onClick={(event) => event.stopPropagation()}><input aria-label={`${document.title} 선택`} type="checkbox" checked={selected} onChange={(event) => onToggleSelect(document.id, event.target.checked)} /></label>
          <span className="document-icon"><Icon name="edit" size={19} /></span>
          <span className="document-summary"><span className="document-title-line"><b>{document.title}</b><em className="document-kind-tag">{kindLabel}</em></span><small>{document.revision_reason ? `수정 메모 · ${document.revision_reason}` : '저장된 문서'}</small><small className="document-excerpt">{shortText(document.content, 150) || '저장된 내용이 없습니다.'}</small></span>
          <span className="document-date">{dateLabel(document.updated_at)}<button className="record-delete-button document-summary-delete" type="button" aria-label="문서를 휴지통으로 이동" title="휴지통으로 이동" onClick={(event) => { event.stopPropagation(); void onDelete(document.id, '문서') }}><Icon name="trash" size={15} /></button></span>
          <Icon className="document-card-chevron" name="chevron" size={17} />
        </summary>
        <div className="document-detail">
          {editing ? (
            <form className="document-editor" onSubmit={save}>
              <label className="field-label">수정 내용<textarea value={content} onChange={(event) => setContent(event.target.value)} maxLength={20000} rows={9} required /></label>
              <label className="field-label">수정 이유<input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} placeholder="예: 지원 직무에 맞춰 프로젝트 경험을 강조" /></label>
              <div className="form-actions"><button className="button button-quiet button-small" type="button" onClick={() => { setContent(document.content); setReason(document.revision_reason || ''); setEditing(false) }}>취소</button><button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '수정 저장'}</button></div>
            </form>
          ) : (
            <div className={`document-content${document.original_content !== document.content ? ' has-original' : ''}`}>
              <div><h4>현재 내용</h4><p>{document.content}</p></div>
              {document.original_content !== document.content && <div><h4>원문</h4><p>{document.original_content}</p></div>}
              <div className="document-actions">
                <button className="button button-primary button-small" type="button" onClick={() => setPreviewing(true)}>전체 화면으로 보기</button>
                {kind === 'cover_letter' ? <Link className="button button-outline button-small" to={coverLetterEditPath}>자소서 작성 페이지에서 수정</Link> : <button className="button button-outline button-small" type="button" onClick={() => { setContent(document.content); setReason(document.revision_reason || ''); setEditing(true) }}>문서 수정</button>}
                <button className="button button-quiet button-small" type="button" onClick={toggleRevisions}>{loadingRevisions ? '불러오는 중...' : revisions ? '수정 이력 닫기' : '수정 이력 보기'}</button>
                <button className="record-delete-button document-delete-button" type="button" onClick={() => void onDelete(document.id, '문서')} aria-label="문서를 휴지통으로 이동" title="휴지통으로 이동"><Icon name="trash" size={16} /></button>
              </div>
            </div>
          )}
          {revisions && <div className="revision-list"><h4>수정 기록 {revisions.length}건</h4>{revisions.length ? revisions.map((revision) => <article className="revision-item" key={revision.id}><div><b>{dateLabel(revision.created_at)}</b><span>{revision.reason || '수정 이유 미입력'}</span></div><p><strong>이전 내용</strong> · {shortText(revision.previous_content, 240)}</p><p><strong>수정본</strong> · {shortText(revision.content, 420)}</p></article>) : <p className="revision-empty">아직 수정 이력이 없습니다.</p>}</div>}
        </div>
      </details>
      {previewing && (
        <DocumentPreviewModal title={document.title} subtitle={kind === 'cover_letter' ? '자기소개서' : kind === 'resume_note' ? '이력서 메모' : '문서'} onClose={() => setPreviewing(false)} onPrint={kind === 'cover_letter' ? printDocumentPreview : undefined} variant={kind === 'cover_letter' ? 'cover-letter-template-modal' : ''}>
          {kind === 'cover_letter' ? <CoverLetterPreview documents={[document]} /> : <>
            <div className="document-reading-paper"><h3>현재 내용</h3><pre>{document.content}</pre></div>
            {document.original_content !== document.content && <div className="document-reading-paper document-reading-original"><h3>원문</h3><pre>{document.original_content}</pre></div>}
          </>}
        </DocumentPreviewModal>
      )}
    </>
  )
}

/* ================= 3. 자소서·문서 ================= */
function DocumentsView({ documents, error, onRetry, onSave, onDelete, onDeleteMany, notify, user }) {
  const [selectedIds, setSelectedIds] = useState([])
  const [query, setQuery] = useState('')
  const updateQuery = (value) => { setQuery(value); setSelectedIds([]) }
  const q = query.trim().toLocaleLowerCase()
  const filteredDocuments = documents.filter((document) => [document.title, document.content, document.revision_reason].join(' ').toLocaleLowerCase().includes(q))
  const coverLetters = filteredDocuments.filter((document) => documentKind(document) === 'cover_letter')
  const coverLetterGroups = groupCoverLettersByApplication(coverLetters)
  const showCoverLetterGroups = coverLetters.length > 0
  const visibleDocumentRecords = filteredDocuments.filter((document) => documentKind(document) !== 'cover_letter')

  let content
  if (documents.length === 0) {
    content = <div className="panel empty-state"><span className="empty-icon"><Icon name="edit" size={23} /></span><h3>저장된 문서가 없습니다</h3><p>자소서 작성 페이지에서 작성하고 저장하면 이곳에서 한 번에 볼 수 있습니다.</p><Link className="button button-outline button-small" to="/cover-letter">자소서 작성하기</Link></div>
  } else if (visibleDocumentRecords.length === 0 && !showCoverLetterGroups) {
    content = <div className="panel empty-state"><span className="empty-icon"><Icon name="search" size={23} /></span><h3>검색 결과가 없습니다</h3><p>제목 또는 내용을 바꿔 다시 검색해 보세요.</p><button className="button button-outline button-small" type="button" onClick={() => updateQuery('')}>검색어 지우기</button></div>
  } else {
    content = (
      <div className="view-scroll-wrap">
        <div className="cover-letter-group-list">
          {showCoverLetterGroups && coverLetterGroups.map((group) => (
            <CoverLetterGroup
              key={group.id}
              group={group}
              selectedIds={selectedIds}
              setSelectedIds={setSelectedIds}
              onDeleteMany={onDeleteMany}
            />
          ))}
          {visibleDocumentRecords.map((document) => (
            <DocumentItem
              document={document}
              key={document.id}
              onSave={onSave}
              onDelete={onDelete}
              notify={notify}
              user={user}
              selected={selectedIds.includes(document.id)}
              onToggleSelect={(id, checked) =>
                setSelectedIds((current) =>
                  checked ? [...current, id] : current.filter((item) => item !== id)
                )
              }
            />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="view-scroll-container">
      <SectionHeading eyebrow="MY DOCUMENTS" title="내 자기소개서" description="기업·지원별 자기소개서를 따로 보관하고 문항별로 확인하세요." />
      <ResourceError error={error} onRetry={onRetry} />
      <BulkDeleteToolbar items={filteredDocuments} selectedIds={selectedIds} setSelectedIds={setSelectedIds} onDeleteMany={onDeleteMany} label="문서" />
      <label className="saved-job-search"><Icon name="search" size={17} /><input value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="제목, 내용 검색" aria-label="저장한 문서 검색" />{query && <button type="button" onClick={() => updateQuery('')} aria-label="검색어 지우기">×</button>}</label>
      {content}
    </div>
  )
}
function SavedJobCard({ job, onDelete, selected, onToggleSelect }) {
  const [expandedRequirementGroups, setExpandedRequirementGroups] = useState({})
  const [expanded, setExpanded] = useState(false)
  const description = job.content || job.description || ''
  const companyInfo = String(job.company_info || '').trim()
  const extractCompanyFact = (pattern) => companyInfo.match(pattern)?.[0] || '확인된 정보 없음'
  const requiredSkills = job.required_skills || []
  const requiredQualifications = job.required_qualifications || []
  const preferredQualifications = job.preferred_qualifications || []

  const requirementChips = (values, tone = '', groupId) => values.length
    ? (
      <div className={`saved-job-chips ${tone}`}>
        {(expandedRequirementGroups[groupId] ? values : values.slice(0, 6)).map((value, index) => <span key={`${job.id}-${value}-${index}`} title={String(value)}>{value}</span>)}
        {values.length > 6 && !expandedRequirementGroups[groupId] && <button className="saved-job-chip-toggle" type="button" aria-expanded="false" aria-label={`추가 요건 ${values.length - 6}개 보기`} title={`추가 요건 ${values.length - 6}개 보기`} onClick={() => setExpandedRequirementGroups((current) => ({ ...current, [groupId]: true }))}>+{values.length - 6}</button>}
      </div>
    )
    : <p className="saved-job-no-data">등록된 정보가 없습니다.</p>

  return (
    <article className="saved-job-card">
      <div className="saved-job-card-top">
        <label className="resource-select"><input aria-label={`${job.company} ${job.title} 선택`} type="checkbox" checked={selected} onChange={(event) => onToggleSelect(job.id, event.target.checked)} /></label>
        <span className="saved-job-card-icon"><Icon name="briefcase" size={19} /></span>
        <div className="saved-job-heading"><span>{job.company || '회사명 미입력'}</span><h3>{job.title || '모집 직무 미입력'}</h3></div>
        <button className="card-expand-toggle" type="button" aria-expanded={expanded} aria-label={`${job.company || '회사명 미입력'} ${job.title || '모집 직무 미입력'} ${expanded ? '접기' : '펼치기'}`} title={expanded ? '접기' : '펼치기'} onClick={() => setExpanded((current) => !current)}><Icon className={`card-expand-chevron${expanded ? ' expanded' : ''}`} name="chevron" size={18} /></button>
      </div>
      {expanded && (
        <>
          <div className="saved-job-requirements"><h4>기업 요구 자격 · 역량 · 스킬</h4><div className="saved-job-requirement-grid"><section><b>필수 스킬</b>{requirementChips(requiredSkills, 'saved-job-chips-company', 'skills')}</section><section><b>필수 자격</b>{requirementChips(requiredQualifications, 'saved-job-chips-company', 'qualifications')}</section><section><b>우대 사항</b>{requirementChips(preferredQualifications, 'saved-job-chips-company', 'preferred')}</section></div></div>
          <p className="saved-job-description">{shortText(description, 210) || '등록된 공고 내용이 없습니다.'}</p>
          <section className="saved-job-company-facts" aria-label="기업 처우와 정보"><div><b>연봉·처우</b><span>{extractCompanyFact(/(?:연봉|급여|성과급|보상)[^\n|;]*/i)}</span></div><div><b>복지</b><span>{extractCompanyFact(/(?:복지|복리후생|지원제도)[^\n|;]*/i)}</span></div><div><b>기업 정보·평판</b><span>{companyInfo && job.company_info_status === 'verified' ? shortText(companyInfo, 120) : companyInfo ? '출처 확인이 필요한 참고 정보입니다.' : '확인된 기업 정보가 없습니다.'}</span></div></section>
          {description.length > 210 && <details className="saved-job-full-text"><summary>공고 내용 전체 보기</summary><p>{description}</p></details>}
        </>
      )}
      <div className="saved-job-card-footer">
        <span className="saved-job-card-footer-left">{job.source_url ? <a href={job.source_url} target="_blank" rel="noreferrer">공고 원문 보기 <Icon name="arrow" size={14} /></a> : <span>원문 URL 미등록</span>}</span>
        <button className="record-delete-button" type="button" onClick={() => void onDelete(job.id, '공고')} aria-label="공고를 휴지통으로 이동" title="휴지통으로 이동"><Icon name="trash" size={16} /></button>
      </div>
    </article>
  )
}

/* ================= 4. 저장한 공고 ================= */
function JobsView({ jobs, error, onRetry, onDelete, onDeleteMany }) {
  const [selectedIds, setSelectedIds] = useState([])
  const [query, setQuery] = useState('')
  const filteredJobs = jobs.filter((job) => [job.company, job.title, job.description, job.content, ...(job.required_skills || []), ...(job.required_qualifications || []), ...(job.preferred_qualifications || [])].join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  const updateQuery = (value) => { setQuery(value); setSelectedIds([]) }

  return (
    <div className="view-scroll-container">
      <SectionHeading eyebrow="SAVED JOBS" title="저장한 기업 공고" description="기업 공고와 기업 정보를 확인하고 관리하세요. 이력서 비교와 맞춤 코칭은 AI 코칭에서 진행합니다." />
      <ResourceError error={error} onRetry={onRetry} />
      <BulkDeleteToolbar items={filteredJobs} selectedIds={selectedIds} setSelectedIds={setSelectedIds} onDeleteMany={onDeleteMany} label="공고" />
      <label className="saved-job-search"><Icon name="search" size={17} /><input value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="회사명, 직무, 역량 검색" aria-label="저장한 공고 검색" />{query && <button type="button" onClick={() => updateQuery('')} aria-label="검색어 지우기">×</button>}</label>
      {jobs.length ? (
        filteredJobs.length ? (
          <div className="view-scroll-wrap">
            <div className="saved-job-list">
              {filteredJobs.map((job) => <SavedJobCard key={job.id} job={job} onDelete={onDelete} selected={selectedIds.includes(job.id)} onToggleSelect={(id, checked) => setSelectedIds((current) => checked ? [...current, id] : current.filter((item) => item !== id))} />)}
            </div>
          </div>
        ) : (
          <div className="panel empty-state"><span className="empty-icon"><Icon name="search" size={23} /></span><h3>검색 결과가 없습니다</h3><p>회사명, 직무 또는 요건을 바꿔 다시 검색해 보세요.</p><button className="button button-outline button-small" type="button" onClick={() => updateQuery('')}>검색어 지우기</button></div>
        )
      ) : (
        <div className="panel empty-state"><span className="empty-icon"><Icon name="briefcase" size={23} /></span><h3>저장한 공고가 없습니다</h3><p>기업 분석 페이지에서 공고를 불러와 저장하면 이곳에서 관리할 수 있습니다.</p><Link className="button button-outline button-small" to="/analyze">공고 등록하기</Link></div>
      )}
    </div>
  )
}

function InterviewSession({ interview, job, resume, onSave, onDelete, notify, selected, onToggleSelect }) {
  const [expanded, setExpanded] = useState(false)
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
    setExpanded(true)
  }

  const changeAnswer = (questionId, field, value) => setAnswers((current) => ({
    ...current,
    [questionId]: { ...(current[questionId] || {}), [field]: value },
  }))

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const feedbackResults = await Promise.all(interview.questions.map(async (question) => {
        const answer = answers[question.id]?.answer?.trim() || ''
        const followUpAnswer = answers[question.id]?.follow_up_answer?.trim() || ''
        if (!answer && !followUpAnswer) return { question_id: question.id, feedback: null }
        const previous = existingAnswer(question.id)
        const changed = answer !== (previous.answer || '').trim()
          || followUpAnswer !== (previous.follow_up_answer || '').trim()
        if (!changed) return { question_id: question.id, feedback: previous.feedback || null }
        try {
          const feedback = await apiRequest(`/interviews/${encodeURIComponent(interview.id)}/feedback`, {
            method: 'POST',
            body: { question_id: question.id, answer, follow_up_answer: followUpAnswer },
          })
          return { question_id: question.id, feedback }
        } catch {
          return { question_id: question.id, feedback: null, failed: true }
        }
      }))
      const feedbackByQuestion = new Map(feedbackResults.map((result) => [result.question_id, result]))
      await onSave(interview.id, {
        answers: interview.questions.map((question) => ({
          question_id: question.id,
          answer: answers[question.id]?.answer || '',
          follow_up_answer: answers[question.id]?.follow_up_answer || '',
          follow_up_prompt: answers[question.id]?.follow_up_prompt || null,
          feedback: feedbackByQuestion.get(question.id)?.feedback || null,
        })),
      })
      setEditing(false)
      const feedbackFailures = feedbackResults.filter((result) => result.failed).length
      notify(feedbackFailures
        ? `답변을 저장했습니다. 피드백 ${feedbackFailures}개를 불러오지 못했습니다.`
        : '면접 답변과 새 피드백을 저장했습니다.', feedbackFailures ? 'error' : 'success')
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
  const statusText = answersCount === questionList.length && questionList.length ? '완료' : answersCount ? '진행 중' : '시작 전'

  return (
    <article className="saved-job-card interview-card">
      <div className="saved-job-card-top interview-card-top">
        <label className="resource-select">
          <input
            aria-label={`${modeLabel[interview.mode] || '면접 연습'} 기록 선택`}
            type="checkbox"
            checked={selected}
            onChange={(event) => onToggleSelect(interview.id, event.target.checked)}
          />
        </label>
        <span className="saved-job-card-icon"><Icon name="mic" size={19} /></span>
        <div className="saved-job-heading">
          <span>
            {job ? `${job.company} · ${job.title}` : '채용 공고 정보 없음'}
            {resume ? ` · ${resume.name}` : ''}
          </span>
          <div className="interview-title-row">
            <h3>{modeLabel[interview.mode] || '면접 연습'}</h3>
            <em>{statusText}</em>
          </div>
        </div>
        <span className="interview-progress">
          <span><i style={{ width: `${answerProgress}%` }} /></span>
          <b>{answersCount}/{questionList.length}</b>
        </span>
        <button
          className="card-expand-toggle"
          type="button"
          aria-expanded={expanded}
          aria-label={`${modeLabel[interview.mode] || '면접 연습'} ${expanded ? '접기' : '펼치기'}`}
          title={expanded ? '접기' : '펼치기'}
          onClick={() => setExpanded((current) => !current)}
        >
          <Icon className={`card-expand-chevron${expanded ? ' expanded' : ''}`} name="chevron" size={18} />
        </button>
      </div>

      {expanded && (
        editing ? (
          <form className="interview-answer-list interview-answer-editor" onSubmit={submit}>
            {questionList.map((question, index) => (
              <div className="interview-answer" key={question.id}>
                <div className="interview-question-heading"><span>{String(index + 1).padStart(2, '0')}</span><b>{question.prompt}</b></div>
                {question.focus_skill && <small className="interview-focus-skill">중점 역량 · {question.focus_skill}</small>}
                <label className="field-label">내 답변<textarea value={answers[question.id]?.answer || ''} onChange={(event) => changeAnswer(question.id, 'answer', event.target.value)} maxLength={5000} rows={5} /></label>
                <label className="field-label">후속 질문 · {answers[question.id]?.follow_up_prompt || question.follow_up_prompt}<textarea value={answers[question.id]?.follow_up_answer || ''} onChange={(event) => changeAnswer(question.id, 'follow_up_answer', event.target.value)} maxLength={5000} rows={3} /></label>
              </div>
            ))}
            <div className="form-actions">
              <button className="button button-quiet button-small" type="button" onClick={() => setEditing(false)}>취소</button>
              <button className="button button-primary button-small" type="submit" disabled={saving}>{saving ? '저장 중...' : '답변 저장 및 피드백 받기'}</button>
            </div>
          </form>
        ) : (
          <div className="interview-answer-list">
            {questionList.map((question, index) => {
              const answer = existingAnswer(question.id)
              const answered = Boolean(answer.answer?.trim() || answer.follow_up_answer?.trim())
              return (
                <article className={`interview-answer ${answered ? '' : 'interview-answer-empty'}`} key={question.id}>
                  <div className="interview-question-heading"><span>{String(index + 1).padStart(2, '0')}</span><b>{question.prompt}</b></div>
                  {question.focus_skill && <small className="interview-focus-skill">중점 역량 · {question.focus_skill}</small>}
                  {answered ? <div className="interview-answer-copy"><h4>내 답변</h4><p>{answer.answer || '기본 답변 없음'}</p>{answer.follow_up_prompt && <div className="interview-follow-up"><b>꼬리 질문</b><p>{answer.follow_up_prompt}</p></div>}{answer.follow_up_answer && <div className="interview-follow-up"><b>후속 답변</b><p>{answer.follow_up_answer}</p></div>}</div> : <p className="interview-not-answered">아직 답변을 작성하지 않았습니다.</p>}
                  {answer.feedback && <div className="interview-feedback"><h4>답변 피드백</h4><div className="feedback-tags"><span className={answer.feedback.role_contribution_present ? 'tag-ok' : 'tag-check'}>본인 역할 {answer.feedback.role_contribution_present ? '포함' : '보완'}</span><span className={answer.feedback.measurable_result_present ? 'tag-ok' : 'tag-check'}>수치 근거 {answer.feedback.measurable_result_present ? '포함' : '보완'}</span><span className="tag-neutral">직무 연관성 {answer.feedback.job_relevance === 'high' ? '높음' : answer.feedback.job_relevance === 'some' ? '일부' : '확인 필요'}</span></div>{answer.feedback.suggestions?.length > 0 && <ul>{answer.feedback.suggestions.slice(0, 3).map((suggestion, suggestionIndex) => <li key={`${suggestionIndex}-${suggestion}`}>{suggestion}</li>)}</ul>}</div>}
                </article>
              )
            })}
            {questionList.length === 0 && <div className="interview-no-questions">이 연습에 저장된 질문이 없습니다.</div>}
            <div className="interview-record-actions">
              <button className="button button-outline button-small" type="button" onClick={beginEdit}>{answersCount ? '답변 수정' : '답변 작성'}</button>
            </div>
          </div>
        )
      )}

      <div className="saved-job-card-footer">
        <span>{updatedDate} · 질문 {questionList.length}개 · 답변 {answersCount}개</span>
        <button
          className="record-delete-button"
          type="button"
          aria-label="면접 기록을 휴지통으로 이동"
          title="휴지통으로 이동"
          onClick={() => void onDelete(interview.id, '면접 연습')}
        >
          <Icon name="trash" size={16} />
        </button>
      </div>
    </article>
  )
}

/* ================= 5. 면접 연습 ================= */
function InterviewsView({ interviews, jobs, resumes, error, onRetry, onSave, onDelete, onDeleteMany, notify }) {
  const [selectedIds, setSelectedIds] = useState([])
  const [query, setQuery] = useState('')
  const updateQuery = (value) => { setQuery(value); setSelectedIds([]) }
  const q = query.trim().toLocaleLowerCase()
  const modeLabel = { star: 'STAR 면접', competency: '직무 기술 면접', follow_up: '역량 갭 면접' }

  const filteredInterviews = interviews.filter((interview) => {
    const job = jobs.find((item) => item.id === interview.job_id)
    const resume = resumes.find((item) => item.id === interview.resume_id)
    return [interview.mode, modeLabel[interview.mode] || '', job ? `${job.company} ${job.title}` : '', resume?.name || '']
      .join(' ')
      .toLocaleLowerCase()
      .includes(q)
  })

  return (
    <div className="view-scroll-container">
      <SectionHeading eyebrow="INTERVIEW PRACTICE" title="면접 연습 기록" description="질문에 답하고, 저장된 직무 연관성 및 STAR 피드백을 살펴보세요." />
      <ResourceError error={error} onRetry={onRetry} />
      <BulkDeleteToolbar items={filteredInterviews} selectedIds={selectedIds} setSelectedIds={setSelectedIds} onDeleteMany={onDeleteMany} label="면접 연습" />
      <label className="saved-job-search"><Icon name="search" size={17} /><input value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="회사명, 직무, 모드 검색" aria-label="면접 연습 검색" />{query && <button type="button" onClick={() => updateQuery('')} aria-label="검색어 지우기">×</button>}</label>
      {interviews.length ? (
        filteredInterviews.length ? (
          <div className="view-scroll-wrap">
            <div className="interview-list">
              {filteredInterviews.map((interview) => (
                <InterviewSession
                  key={interview.id}
                  interview={interview}
                  job={jobs.find((item) => item.id === interview.job_id)}
                  resume={resumes.find((item) => item.id === interview.resume_id)}
                  onSave={onSave}
                  onDelete={onDelete}
                  notify={notify}
                  selected={selectedIds.includes(interview.id)}
                  onToggleSelect={(id, checked) => setSelectedIds((current) => checked ? [...current, id] : current.filter((item) => item !== id))}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="panel empty-state"><span className="empty-icon"><Icon name="search" size={23} /></span><h3>검색 결과가 없습니다</h3><p>회사명, 직무 또는 면접 모드를 바꿔 다시 검색해 보세요.</p><button className="button button-outline button-small" type="button" onClick={() => updateQuery('')}>검색어 지우기</button></div>
        )
      ) : (
        <div className="panel empty-state"><span className="empty-icon"><Icon name="mic" size={23} /></span><h3>저장된 면접 연습이 없습니다</h3><p>모의 면접 페이지에서 질문 세트를 생성하고 연습을 시작해 보세요.</p><Link className="button button-outline button-small" to="/interview">연습 시작하기</Link></div>
      )}
    </div>
  )
}

/* ================= 6. 휴지통 (검색바 제외) ================= */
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

  const isCoverLetterItem = (item) => item.resource === 'documents' && documentKind(item.record || {}) === 'cover_letter'
  const coverLetterItems = items.filter(isCoverLetterItem)
  const coverLetterGroups = groupCoverLettersByApplication(coverLetterItems.map((item) => item.record || {}))
  const trashItemByRecord = new Map(coverLetterItems.map((item) => [item.record || {}, item]))
  const groupByTrashId = new Map()
  coverLetterGroups.forEach((group) => {
    group.documents.forEach((record) => {
      const trashItem = trashItemByRecord.get(record)
      if (trashItem) groupByTrashId.set(trashItem.id, group)
    })
  })

  const emittedGroupIds = new Set()
  const trashRows = []
  items.forEach((item) => {
    if (!isCoverLetterItem(item)) {
      trashRows.push({ type: 'single', item, ids: [item.id] })
      return
    }
    const group = groupByTrashId.get(item.id)
    if (!group) {
      trashRows.push({ type: 'single', item, ids: [item.id] })
      return
    }
    if (emittedGroupIds.has(group.id)) return
    emittedGroupIds.add(group.id)
    const entries = group.documents.map((record) => trashItemByRecord.get(record)).filter(Boolean)
    const deletedAt = entries.map((entry) => entry.deleted_at || '').sort().at(-1) || ''
    trashRows.push({ type: 'cover-letter', group, entries, ids: entries.map((entry) => entry.id), deletedAt })
  })

  const selectedDisplayCount = trashRows.filter((row) => row.ids.every((id) => selectedIds.includes(id))).length

  return (
    <div className="trash-view-wrap">
      <SectionHeading eyebrow="RECENTLY DELETED" title="휴지통" description="여기서 복구하면 원래 목록으로 돌아가며, 영구 삭제한 자료는 되돌릴 수 없습니다." />
      <ResourceError error={error} onRetry={onRetry} />
      {items.length > 0 && (
        <div className="trash-toolbar">
          <label className="bulk-select-all">
            <input type="checkbox" checked={selectedIds.length === items.length} onChange={(event) => setSelectedIds(event.target.checked ? items.map((item) => item.id) : [])} />
            <span>모두 선택</span>
          </label>
          <span>{selectedIds.length ? `선택된 항목 ${selectedDisplayCount}개` : `휴지통 ${trashRows.length}개`}</span>
          <div className="trash-toolbar-actions">
            <button type="button" disabled={!selectedIds.length} onClick={() => void onRestoreMany(selectedIds).then((ok) => ok && setSelectedIds([]))}>선택 복구</button>
            <button type="button" disabled={!selectedIds.length} onClick={() => void onPermanentlyDeleteMany(selectedIds).then((ok) => ok && setSelectedIds([]))}>선택 영구 삭제</button>
            <button className="trash-empty-action" type="button" onClick={() => void onEmpty(items.map((item) => item.id)).then((ok) => ok && setSelectedIds([]))}>휴지통 비우기</button>
          </div>
        </div>
      )}
      {items.length ? (
        <div className="trash-scroll-wrap">
          <div className="trash-list">
            {trashRows.map((row) => {
              const isGroup = row.type === 'cover-letter'
              const title = isGroup ? row.group.title : describe(row.item)
              const deletedAt = isGroup ? row.deletedAt : row.item.deleted_at
              const iconName = isGroup ? 'edit' : row.item.resource === 'jobs' ? 'briefcase' : row.item.resource === 'interviews' ? 'mic' : row.item.resource === 'analyses' ? 'chart' : row.item.resource === 'documents' ? 'edit' : 'file'
              const meta = isGroup ? `자기소개서 · ${row.entries.length}개 문항` : labels[row.item.resource] || '자료'
              const allSelected = row.ids.length > 0 && row.ids.every((id) => selectedIds.includes(id))
              const restoreRow = () => void (isGroup ? onRestoreMany(row.ids) : onRestore(row.item.id)).then((ok) => ok && setSelectedIds((current) => current.filter((id) => !row.ids.includes(id))))
              const deleteRow = () => void (isGroup ? onPermanentlyDeleteMany(row.ids) : onPermanentlyDelete(row.item.id)).then((ok) => ok && setSelectedIds((current) => current.filter((id) => !row.ids.includes(id))))
              return (
                <article className="trash-item" key={isGroup ? row.group.id : row.item.id}>
                  <label className="resource-select"><input aria-label={`${title} 선택`} type="checkbox" checked={allSelected} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...new Set([...current, ...row.ids])] : current.filter((id) => !row.ids.includes(id)))} /></label>
                  <span className="trash-item-icon"><Icon name={iconName} size={18} /></span>
                  <div className="trash-item-copy"><b>{title}</b><span>{meta} · 삭제일 {dateLabel(deletedAt)}</span></div>
                  <div className="trash-item-actions"><button type="button" onClick={restoreRow}>복구</button><button type="button" onClick={deleteRow}>영구 삭제</button></div>
                </article>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="panel empty-state"><span className="empty-icon"><Icon name="trash" size={23} /></span><h3>휴지통이 비어 있어요</h3><p>삭제한 이력서, 공고, 문서, 분석과 면접 기록이 여기에 모입니다.</p></div>
      )}
    </div>
  )
}

const navItems = [
  ['overview', '한 눈에 보기', 'grid'],
  ['resumes', '이력서', 'file'],
  ['documents', '자기소개서', 'edit'],
  ['jobs', '기업 공고', 'briefcase'],
  ['interviews', '면접 기록', 'mic'],
  ['trash', '휴지통', 'trash'],
]

export default function MyPage({ user, onReauth }) {
  const navigate = useNavigate()
  const [section, setSection] = useState('overview')
  const [sidebarLocked, setSidebarLocked] = useState(false)
  const [data, setData] = useState(emptyData)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(true)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [toast, setToast] = useState(null)
  const jobCleanupInFlight = useRef(new Set())
  const sidebarRef = useRef(null)

  useEffect(() => {
    const sidebar = sidebarRef.current
    const header = document.querySelector('.main-navigation-header')
    if (!sidebar || !header) return undefined

    const updateLockedState = () => {
      setSidebarLocked(sidebar.getBoundingClientRect().top <= header.getBoundingClientRect().bottom)
    }
    const observer = new ResizeObserver(updateLockedState)
    observer.observe(header)
    window.addEventListener('scroll', updateLockedState, { passive: true })
    window.addEventListener('resize', updateLockedState)
    updateLockedState()
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', updateLockedState)
      window.removeEventListener('resize', updateLockedState)
    }
  }, [])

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

    const documentsResult = results[resources.findIndex(([key]) => key === 'documents')]
    if (documentsResult?.status === 'fulfilled') {
      nextData.documents = Array.isArray(documentsResult.value) ? documentsResult.value : []
    }
    setData(nextData)
    setErrors(nextErrors)
    setSessionExpired(expired)
    setLoading(false)
  }, [])

  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => { void loadData(false) }, [loadData])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(null), 3600)
    return () => window.clearTimeout(timer)
  }, [toast])

  const notify = (message, type = 'success') => setToast({ message, type })
  const retry = () => { void loadData() }

  const updateDocument = async (id, payload) => {
    await apiRequest(`/documents/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload })
    notify('문서를 수정하고 이력을 저장했습니다.')
    await loadData()
  }

  const updateResume = async (id, payload) => {
    await apiRequest(`/resumes/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload })
    notify('이력서를 수정했습니다.')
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
    const deletedIds = new Set(results.flatMap((result, index) => result.status === 'fulfilled' ? [ids[index]] : []))
    if (deletedIds.size) {
      setData((current) => ({
        ...current,
        [resource]: current[resource].filter((record) => !deletedIds.has(record.id)),
      }))
    }
    const failed = results.filter((result) => result.status === 'rejected').length
    await loadData(false)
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

  return (
    <main className="mypage-shell">
      <div className="mypage-container">
        <aside ref={sidebarRef} className={`mypage-sidebar${sidebarLocked ? ' is-stuck' : ''}`}>
          <div className="sidebar-profile"><Avatar user={user} large /><div><b>{user.name}</b><span>회원 계정</span></div></div>
          <div className="sidebar-label">MY WORKSPACE</div>
          <nav className="workspace-nav" aria-label="마이페이지 메뉴">
            {navItems.map(([id, label, icon]) => (
              <button
                className={`workspace-nav-item ${section === id ? 'selected' : ''}`}
                type="button"
                key={id}
                data-id={id}
                onClick={() => { setSection(id); window.scrollTo(0, 0) }}
                aria-current={section === id ? 'page' : undefined}
              >
                <Icon name={icon} size={19} />
                <span>{label}</span>
                {id === 'trash' && data.trash.length > 0 && <small>{countTrashDisplayItems(data.trash)}</small>}
              </button>
            ))}
          </nav>
          <div className="sidebar-help"><span className="help-spark">✦</span><b>결과는 참고 자료예요</b><p>분석과 피드백은 준비를 돕기 위한 정보이며, 채용 결과를 단정하지 않습니다.</p></div>
        </aside>

        <div className="mypage-content">
          {sessionExpired && <div className="session-alert" role="alert"><Icon name="alert" size={18} /><span>로그인 정보가 만료되었습니다. 다시 로그인해 주세요.</span><button type="button" onClick={onReauth}>다시 로그인</button></div>}
          {loading && <div className="loading-line"><span className="loader loader-small" /> 저장한 자료를 불러오는 중...</div>}

          {section === 'overview' && <Overview data={data} onNavigate={(to) => to.startsWith('/') ? navigate(to) : setSection(to)} />}
          {section === 'resumes' && <ResumesView resumes={data.resumes} error={errors.resumes} onRetry={retry} onSave={updateResume} onDelete={(id, label) => deleteRecords('resumes', [id], label)} onDeleteMany={(ids, label) => deleteRecords('resumes', ids, label)} />}
          {section === 'jobs' && <JobsView jobs={data.jobs} error={errors.jobs} onRetry={retry} onDelete={(id, label) => deleteRecords('jobs', [id], label)} onDeleteMany={(ids, label) => deleteRecords('jobs', ids, label)} />}
          {section === 'documents' && <DocumentsView documents={data.documents} error={errors.documents} onRetry={retry} onSave={updateDocument} onDelete={(id, label) => deleteRecords('documents', [id], label)} onDeleteMany={(ids, label) => deleteRecords('documents', ids, label)} notify={notify} user={user} />}
          {section === 'interviews' && <InterviewsView interviews={data.interviews} jobs={data.jobs} resumes={data.resumes} error={errors.interviews} onRetry={retry} onSave={updateInterview} onDelete={(id, label) => deleteRecords('interviews', [id], label)} onDeleteMany={(ids, label) => deleteRecords('interviews', ids, label)} notify={notify} />}
          {section === 'trash' && <TrashView items={data.trash} error={errors.trash} onRetry={retry} onRestore={(id) => trashAction([id], 'restore')} onRestoreMany={(ids) => trashAction(ids, 'restore')} onPermanentlyDelete={(id) => trashAction([id], 'delete')} onPermanentlyDeleteMany={(ids) => trashAction(ids, 'delete')} onEmpty={emptyTrash} />}
        </div>
      </div>
      {toast && <div className={`toast toast-${toast.type}`} role="status"><Icon name={toast.type === 'error' ? 'alert' : 'check'} size={18} />{toast.message}</div>}
    </main>
  )
}
