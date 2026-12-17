import Icon from '../../Icons.jsx'

export function dateLabel(value) {
  if (!value) return '미정'
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date)
}

export function SectionHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-section-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function ResourceError({ error, onRetry }) {
  if (!error) return null
  return (
    <div className="resource-error">
      <Icon name="alert" size={17} />
      <span>{error}</span>
      {onRetry && <button type="button" onClick={onRetry}>다시 불러오기</button>}
    </div>
  )
}

export function BulkDeleteToolbar({ items, selectedIds, setSelectedIds, onDeleteMany, label }) {
  if (!items.length) return null

  const allSelected = items.every((item) => selectedIds.includes(item.id))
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
          checked={allSelected}
          onChange={(event) => setSelectedIds(event.target.checked ? items.map((item) => item.id) : [])}
        />
        <span>모두 선택</span>
      </label>
      <span className="bulk-delete-count">
        {selectedIds.length ? `선택된 항목 ${selectedIds.length}개` : '항목을 선택해 관리하세요'}
      </span>
      <div className="bulk-delete-actions">
        <button type="button" disabled={!selectedIds.length} onClick={() => void deleteSelected()}>
          선택 삭제
        </button>
        <button className="bulk-delete-all" type="button" onClick={() => void deleteAll()}>
          전체 삭제
        </button>
      </div>
    </div>
  )
}
