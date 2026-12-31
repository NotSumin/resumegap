import { toBackendPayload, fromBackendRecord } from './resumeApi'

describe('toBackendPayload', () => {
  const baseForm = {
    profile: {
      name: '홍길동',
      targetCompany: 'Acme',
      targetRole: '백엔드',
      birth: '123456-1234567',
      phone: '010-1234-5678',
      email: 'a@b.com',
      address: '서울',
    },
    title: '',
    summary: '요약',
    programSkills: [{ name: 'Python', level: '상' }, { name: 'Java', level: '중' }],
    educations: [{ school: '서울대', major: 'CS', period: '2016.03 ~ 2020.02', status: '졸업' }],
    careers: [{ company: 'Acme', role: '개발자', period: '2020.03 ~ 2024.02', duties: '백엔드 개발' }],
    activities: [{ title: '프로젝트', org: 'Acme', period: '2021.01 ~ 2021.12', content: '개발함' }],
    certificates: [{ name: '정보처리기사', issuer: '한국산업인력공단', date: '2020.01', number: '12345' }],
    military: { status: '군필', period: '2018.01 ~ 2020.01', branch: '육군', specialty: '개발', rank: '병장' },
  }

  it('produces a backend-compatible payload', () => {
    const payload = toBackendPayload(baseForm)
    expect(payload.name).toBe('홍길동')
    expect(payload.headline).toBe('백엔드')
    expect(payload.summary).toBe('요약')
    expect(payload.skills).toEqual(['Python(상)', 'Java(중)'])
    expect(payload.sections.education[0].school).toBe('서울대')
    expect(payload.sections.experience[0].company).toBe('Acme')
    expect(payload.content).toContain('[생년월일] 123456-*******')
    expect(payload.content).toContain('[지원기업] Acme')
    expect(payload.content).toContain('[희망직무] 백엔드')
  })

  it('round-trips a photo independently of the content length limit', () => {
    const photo = 'data:image/jpeg;base64,' + 'A'.repeat(30000)
    const payload = toBackendPayload({ ...baseForm, profile: { ...baseForm.profile, photo } })
    expect(payload.content).not.toContain(photo)
    expect(fromBackendRecord(payload).profile.photo).toBe(photo)
    expect(fromBackendRecord({ ...payload, photo: undefined }).profile.photo).toBe('')
  })

  it('filters out empty skills and entries', () => {
    const form = {
      ...baseForm,
      programSkills: [{ name: '', level: '상' }],
      educations: [{ school: '', major: '' }],
    }
    const payload = toBackendPayload(form)
    expect(payload.skills).toEqual([])
    expect(payload.sections.education).toEqual([])
  })

  it('defaults headline to profile targetRole or 표준 이력서', () => {
    const form = {
      ...baseForm,
      title: '',
      profile: { ...baseForm.profile, targetRole: '' },
    }
    expect(toBackendPayload(form).headline).toBe('표준 이력서')
  })

  it('병역구분을 선택하지 않아도 복무 내역과 병과를 보존한다', () => {
    const military = { ...baseForm.military, status: '' }
    const saved = toBackendPayload({ ...baseForm, military })
    expect(fromBackendRecord(saved).military).toEqual(military)
    expect(fromBackendRecord({}).military.status).toBe('')
    expect(fromBackendRecord(toBackendPayload(baseForm)).military).toEqual(baseForm.military)
  })

  it('기존 중복 수준을 제거하고 변경한 수준을 한 번만 저장한다', () => {
    const form = fromBackendRecord({ skills: ['HTML (중)(중)', 'CAD (3D) (상)'] })
    expect(form.programSkills).toEqual([{ name: 'HTML', level: '중' }, { name: 'CAD (3D)', level: '상' }])
    form.programSkills[0] = { name: 'HTML (중)', level: '하' }
    expect(toBackendPayload(form).skills).toEqual(['HTML(하)', 'CAD (3D)(상)'])
  })

  it('학력사항의 중퇴 구분을 저장하고 복원한다', () => {
    const educations = [{ ...baseForm.educations[0], status: '중퇴' }]
    const saved = toBackendPayload({ ...baseForm, educations })
    expect(fromBackendRecord(saved).educations[0].status).toBe('중퇴')
  })

  it('builds content with profile and structured sections', () => {
    const payload = toBackendPayload(baseForm)
    expect(payload.content).toContain('[연락처] 010-1234-5678')
    expect(payload.content).toContain('[이메일] a@b.com')
    expect(payload.content).toContain('[주소] 서울')
    expect(payload.content).toContain('[병역]')
    expect(payload.content).toContain('[핵심요약]\n요약')
  })
})

describe('fromBackendRecord', () => {
  const record = {
    id: 'r1',
    name: '홍길동',
    headline: '백엔드 개발자',
    summary: '요약',
    content:
      '[생년월일] 123456-*******\n[연락처] 010-1234-5678\n[이메일] a@b.com\n[주소] 서울\n[지원기업] Acme\n[희망직무] 백엔드\n[병역] 2018.01 ~ 2020.01 | 육군 | 개발 | 병장 | 군필\n',
    skills: ['Python(상)', 'Java'],
    sections: {
      education: [{ school: '서울대', field_of_study: 'CS', start_date: '2016.03', end_date: '2020.02', degree: '졸업' }],
      experience: [{ company: 'Acme', role: '개발자', start_date: '2020.03', end_date: '2024.02', description: '개발' }],
      projects: [{ name: '프로젝트', organization: 'Acme', start_date: '2021.01', end_date: '2021.12', description: '함' }],
      certifications: [{ name: '정보처리기사', issued_at: '2020.01', issuer: '공단' }],
    },
  }

  it('maps backend record to form shape', () => {
    const form = fromBackendRecord(record)
    expect(form.id).toBe('r1')
    expect(form.title).toBe('백엔드 개발자')
    expect(form.profile.name).toBe('홍길동')
    expect(form.profile.birth).toBe('123456-*******')
    expect(form.profile.targetRole).toBe('백엔드')
    expect(form.programSkills).toEqual([{ name: 'Python', level: '상' }, { name: 'Java', level: '중' }])
    expect(form.educations[0].school).toBe('서울대')
    expect(form.careers[0].company).toBe('Acme')
    expect(form.military.status).toBe('군필')
  })

  it('provides defaults when sections are empty', () => {
    const form = fromBackendRecord({ id: 'r2', name: '홍', headline: 'H', summary: '', content: '', skills: [], sections: {} })
    expect(form.educations.length).toBe(1)
    expect(form.careers.length).toBe(1)
    expect(form.activities.length).toBe(1)
    expect(form.certificates.length).toBe(1)
    expect(form.programSkills.length).toBe(1)
  })

  it('extracts profile tags from content', () => {
    const form = fromBackendRecord({ id: 'r3', name: '', headline: '', summary: '', content: '[주소] 부산\n[전화] 010-0000-0000\n', skills: [], sections: {} })
    expect(form.profile.address).toBe('부산')
  })
})
