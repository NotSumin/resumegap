function normalizedJobText(value) {
  return String(value || '').normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/[^\p{L}\p{N}]/gu, '')
}

function normalizedJobUrl(value) {
  if (!value) return ''
  try {
    const url = new URL(value)
    const query = [...url.searchParams.entries()]
      .filter(([key]) => !/^(?:utm_.+|fbclid|gclid|ref|source)$/i.test(key))
      .sort(([leftKey, leftValue], [rightKey, rightValue]) => leftKey.localeCompare(rightKey) || leftValue.localeCompare(rightValue))
      .map(([key, entry]) => `${encodeURIComponent(key)}=${encodeURIComponent(entry)}`)
      .join('&')
    return `${url.hostname.toLocaleLowerCase('en-US')}${url.pathname.replace(/\/+$/, '') || '/'}${query ? `?${query}` : ''}`
  } catch {
    return String(value).trim().toLocaleLowerCase('ko-KR').replace(/[?#].*$/, '').replace(/\/+$/, '')
  }
}

function duplicateKeys(job) {
  const keys = []
  const company = normalizedJobText(job.company)
  const title = normalizedJobText(job.title)
  const source = normalizedJobUrl(job.source_url || job.url)
  if (company && title) keys.push(`company-title:${company}:${title}`)
  if (source) keys.push(`source:${source}`)
  return keys
}

export function sameJob(left, right) {
  const rightKeys = new Set(duplicateKeys(right))
  return duplicateKeys(left).some((key) => rightKeys.has(key))
}

export function deduplicateJobs(records, { newestFirst = true } = {}) {
  const newest = (Array.isArray(records) ? records : [])
    .map((job, index) => ({ job, index, createdAt: Date.parse(job.created_at || '') }))
    .sort((left, right) => {
      const leftTime = Number.isFinite(left.createdAt) ? left.createdAt : -Infinity
      const rightTime = Number.isFinite(right.createdAt) ? right.createdAt : -Infinity
      if (leftTime !== rightTime) return rightTime - leftTime
      return newestFirst ? left.index - right.index : right.index - left.index
    })
  const seen = new Set()
  const uniqueJobs = []
  const duplicates = []
  newest.forEach(({ job }) => {
    const keys = duplicateKeys(job)
    if (keys.some((key) => seen.has(key))) duplicates.push(job)
    else uniqueJobs.push(job)
    keys.forEach((key) => seen.add(key))
  })
  return { uniqueJobs, duplicates }
}
