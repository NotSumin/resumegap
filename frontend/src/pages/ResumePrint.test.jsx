import { render, screen } from '@testing-library/react'
import { ResumeDetails } from './MyPage'
import { formatPeriod } from '../utils/resumePeriod'
import { fromBackendRecord, toBackendPayload } from '../api/resumeApi'

it.each([
  ['2021.1~2023.02', '2021.01 ~ 2023.02'],
  ['2021-01-01 - 2023-02-28', '2021.01 ~ 2023.02'],
  ['2021년 1월 ~ 2023년 2월', '2021.01 ~ 2023.02'],
  ['2021/1~현재', '2021.01 ~ 현재'],
  ['2021-01-2023-02', '2021.01 ~ 2023.02'],
  ['기간 미정', '기간 미정'],
])('출력용 기간을 월 단위로 표시한다 %s', (input, expected) => {
  expect(formatPeriod(input)).toBe(expected)
})

it('인쇄 양식에 저장된 사진과 자격번호를 표시하고 이전 번호도 복원한다', () => {
  const photo = 'data:image/jpeg;base64,AAAA'
  const resume = toBackendPayload({
    profile: { name: '테스트', photo },
    certificates: [{ name: '기사', issuer: '공단', number: '00123A' }],
  })
  resume.sections.certifications.push({ name: '기능사', issuer: '협회 (AB-123)' })
  const form = fromBackendRecord(resume)
  expect(form.certificates.map(c => c.number)).toEqual(['00123A', 'AB-123'])
  render(<ResumeDetails resume={resume} />)
  expect(screen.getByAltText('증명사진')).toHaveAttribute('src', photo)
  for (const value of ['00123A', '공단', 'AB-123', '협회']) {
    expect(screen.getByRole('cell', { name: value })).toBeInTheDocument()
  }
})
