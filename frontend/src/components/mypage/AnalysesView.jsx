import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../../Icons.jsx'
import { dateLabel } from '../../utils/dateLabel.js'
import { BulkDeleteToolbar, ResourceError, SectionHeading } from './shared.jsx'

const statusLabels = {
  matched: '충족',
  partial: '일부 충족',
  missing: '미충족',
  review: '확인 필요',
}

const categoryLabels = {
  required_skill: '필수 역량',
  required_qualification: '필수 요건',
  preferred_qualification: '우대 요건',
}

const statusOrder = { matched: 0, partial: 1, review: 1, missing: 2 }

export default function AnalysesView({ analyses, jobs, resumes, error, onRetry, onDelete, onDeleteMany }) {
  const [selectedIds, setSelectedIds] = useState([])

  return (
    <>
      <SectionHeading
        eyebrow="MATCH HISTORY"
        title="분석 결과"
        description="공고를 등록해 이력서와 분석하고, 요건별 근거와 보완 제안을 확인하세요. 점수는 합격 가능성을 뜻하지 않습니다."
        action={(
          <Link className="button button-primary" to="/analyze">
            <Icon name="plus" size={17} /> 공고 분석
          </Link>
        )}
      />
      <ResourceError error={error} onRetry={onRetry} />
      <BulkDeleteToolbar
        items={analyses}
        selectedIds={selectedIds}
        setSelectedIds={setSelectedIds}
        onDeleteMany={onDeleteMany}
        label="분석 결과"
      />

      {analyses.length ? (
        <div className="analysis-list">
          {analyses.map((analysis) => {
            const job = jobs.find((item) => item.id === analysis.job_id)
            const resume = resumes.find((item) => item.id === analysis.resume_id)
            const requirementMatches = [...(analysis.requirement_matches || [])].sort(
              (left, right) => (statusOrder[left.status] ?? 1) - (statusOrder[right.status] ?? 1),
            )

            return (
              <article className="analysis-card" key={analysis.id}>
                <label className="resource-select">
                  <input
                    aria-label={`${job ? `${job.company} ${job.title}` : '이력서 분석'} 결과 선택`}
                    type="checkbox"
                    checked={selectedIds.includes(analysis.id)}
                    onChange={(event) => setSelectedIds((current) => (
                      event.target.checked
                        ? [...current, analysis.id]
                        : current.filter((id) => id !== analysis.id)
                    ))}
                  />
                  <span>선택</span>
                </label>

                <div className="analysis-score">
                  <b>{analysis.match_score}<small>%</small></b>
                  <span>요건 일치 참고값</span>
                  <small>합격 가능성 점수가 아닙니다</small>
                </div>

                <div className="analysis-details">
                  <div className="analysis-title-row">
                    <div className="analysis-heading">
                      <h3>{job ? `${job.company} · ${job.title}` : '이력서 분석'}</h3>
                      <span>{analysis.created_at ? dateLabel(analysis.created_at) : '저장된 결과'}</span>
                    </div>
                    <button
                      className="record-delete-button"
                      type="button"
                      onClick={() => void onDelete(analysis.id, '분석 결과')}
                      aria-label="분석 결과 삭제"
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>

                  {resume && (
                    <p className="analysis-resume-label">
                      분석한 이력서 <b>{resume.headline || '제목 미입력'}</b>
                    </p>
                  )}
                  <div className="analysis-pills">
                    <span className="pill-positive">일치 역량 <b>{analysis.matched_skills?.length || 0}</b></span>
                    <span className="pill-warning">보완 역량 <b>{analysis.missing_skills?.length || 0}</b></span>
                    <span className="pill-neutral">확인 요건 <b>{analysis.requirement_matches?.length || 0}</b></span>
                  </div>

                  <details className="analysis-expanded">
                    <summary>
                      <span className="analysis-expanded-closed">분석 내용 펼치기</span>
                      <span className="analysis-expanded-open">분석 내용 접기</span>
                    </summary>
                    <div className="analysis-expanded-content">
                      <div className="analysis-insight-grid">
                        <section className="analysis-insight analysis-insight-strength">
                          <h4>확인된 강점</h4>
                          <p>{analysis.matched_skills?.length
                            ? analysis.matched_skills.join(' · ')
                            : '공고 요건과 직접 맞닿은 역량이 아직 확인되지 않았습니다.'}</p>
                        </section>
                        <section className="analysis-insight analysis-insight-gap">
                          <h4>보완할 역량</h4>
                          <p>{analysis.missing_skills?.length
                            ? analysis.missing_skills.join(' · ')
                            : '분석된 기술 역량 중 보완 항목이 없습니다.'}</p>
                        </section>
                      </div>

                      {analysis.recommendations?.length > 0 && (
                        <section className="analysis-recommendations">
                          <h4>다음 보완 제안</h4>
                          <ul className="recommendation-list">
                            {analysis.recommendations.slice(0, 3).map((item, index) => (
                              <li key={`${index}-${item}`}>{item}</li>
                            ))}
                          </ul>
                        </section>
                      )}

                      <div className="fit-line">
                        <span>문화 적합 참고</span>
                        <b>{analysis.culture_fit?.status === 'assessed'
                          ? `${analysis.culture_fit.score ?? 0}%`
                          : analysis.culture_fit?.status === 'review' ? '확인 필요' : '정보 부족'}</b>
                        <span>지원 동기 참고</span>
                        <b>{analysis.motivation_fit?.status === 'assessed'
                          ? `${analysis.motivation_fit.score ?? 0}%`
                          : analysis.motivation_fit?.status === 'review' ? '확인 필요' : '정보 부족'}</b>
                      </div>

                      {requirementMatches.length > 0 && (
                        <details className="analysis-evidence">
                          <summary>조건별 판단 근거 보기</summary>
                          <div className="requirement-match-list">
                            {requirementMatches.map((match, index) => (
                              <article className="requirement-match" key={`${index}-${match.criterion}`}>
                                <div>
                                  <b>{match.criterion}</b>
                                  <em className={`requirement-status status-${match.status}`}>
                                    {categoryLabels[match.category] || '요건'} · {statusLabels[match.status] || '확인 필요'}
                                  </em>
                                </div>
                                {match.evidence?.length > 0 ? (
                                  <ul>{match.evidence.map((item, evidenceIndex) => (
                                    <li key={`${evidenceIndex}-${item}`}>{item}</li>
                                  ))}</ul>
                                ) : <p>이력서에서 확인 가능한 근거가 없습니다.</p>}
                              </article>
                            ))}
                          </div>
                        </details>
                      )}
                    </div>
                  </details>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="panel empty-state">
          <span className="empty-icon"><Icon name="chart" size={23} /></span>
          <h3>저장된 분석이 없습니다</h3>
          <p>이력서와 공고를 분석하면 결과와 제안이 여기에 저장됩니다.</p>
          <Link className="button button-outline button-small" to="/analyze">첫 공고 분석 시작</Link>
        </div>
      )}
    </>
  )
}
