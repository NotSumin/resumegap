import { sameJob, deduplicateJobs } from './jobDuplicates'

describe('sameJob', () => {
  it('returns true when company+title match (case-insensitive)', () => {
    expect(
      sameJob(
        { company: 'Acme', title: 'Engineer' },
        { company: 'ACME', title: 'engineer' },
      ),
    ).toBe(true)
  })

  it('returns true when source URL matches (tracking params ignored)', () => {
    expect(
      sameJob(
        { source_url: 'https://acme.com/jobs/1?utm_source=google' },
        { url: 'https://acme.com/jobs/1' },
      ),
    ).toBe(true)
  })

  it('returns false when nothing matches', () => {
    expect(sameJob({ company: 'A' }, { company: 'B' })).toBe(false)
  })

  it('returns false for empty records', () => {
    expect(sameJob({}, {})).toBe(false)
  })
})

describe('deduplicateJobs', () => {
  it('keeps newest first by default', () => {
    const jobs = [
      { id: '1', company: 'A', title: 'E', created_at: '2024-01-01' },
      { id: '2', company: 'A', title: 'E', created_at: '2024-01-02' },
    ]
    const { uniqueJobs } = deduplicateJobs(jobs)
    expect(uniqueJobs.map((j) => j.id)).toEqual(['2'])
  })

  it('separates duplicates into their own list', () => {
    const jobs = [
      { id: '1', company: 'A', title: 'E', created_at: '2024-01-02' },
      { id: '2', company: 'A', title: 'E', created_at: '2024-01-01' },
    ]
    const { uniqueJobs, duplicates } = deduplicateJobs(jobs)
    expect(uniqueJobs.map((j) => j.id)).toEqual(['1'])
    expect(duplicates.map((j) => j.id)).toEqual(['2'])
  })

  it('handles non-array input gracefully', () => {
    const { uniqueJobs } = deduplicateJobs(null)
    expect(uniqueJobs).toEqual([])
  })

  it('handles empty array', () => {
    const { uniqueJobs } = deduplicateJobs([])
    expect(uniqueJobs).toEqual([])
  })
})
