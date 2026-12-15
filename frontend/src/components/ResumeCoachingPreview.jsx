import { useMemo, useState } from 'react';
import { CheckCircle2, MessageSquarePlus, Sparkles } from 'lucide-react';

const PIN_STYLES = {
  add: { label: '역량 추가', className: 'border-rose-200 bg-rose-50 text-rose-800', Icon: MessageSquarePlus },
  improve: { label: '보완 권장', className: 'border-[#fde68a] bg-[#fffbeb] text-[#92400e]', Icon: Sparkles },
  good: { label: '강점', className: 'border-emerald-200 bg-emerald-50 text-emerald-800', Icon: CheckCircle2 },
};

function ResumeSection({ sectionKey, title, pins, children, activePin, onTogglePin, hideHeading = false }) {
  return (
    <section className="relative space-y-2">
      <div className={`flex items-center gap-3 ${hideHeading ? 'justify-end' : 'justify-between border-b border-stone-300 pb-1'}`}>
        {!hideHeading && <h3 className="text-xs font-black text-[#141517]">■ {title}</h3>}
        {pins.map((pin) => {
          const pinIndex = pin.displayIndex;
          const style = PIN_STYLES[pin.note_type] || PIN_STYLES.improve;
          const Icon = style.Icon;
          const isOpen = activePin === pinIndex;
          return (
            <button
              key={`${sectionKey}-${pinIndex}`}
              type="button"
              onClick={() => onTogglePin(isOpen ? null : pinIndex)}
              aria-expanded={isOpen}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-extrabold shadow-sm ${style.className}`}
            >
              <Icon className="h-3 w-3" />
              <span>#{pinIndex + 1} · {style.label}</span>
            </button>
          );
        })}
      </div>
      {children}
      {pins.map((pin) => {
        const pinIndex = pin.displayIndex;
        const style = PIN_STYLES[pin.note_type] || PIN_STYLES.improve;
        if (activePin !== pinIndex) return null;
        return (
          <aside
            key={`note-${sectionKey}-${pinIndex}`}
            className={`relative z-10 space-y-2 rounded-xl border p-3 text-xs shadow-md ${style.className}`}
          >
            {pin.target_quote && (
              <p className="rounded-lg border border-white/80 bg-white/80 px-2 py-1 text-[10px]">
                대상: “{pin.target_quote}”
              </p>
            )}
            <p className="font-semibold leading-relaxed">{pin.korean_note}</p>
            {pin.suggested_revision && (
              <p className="rounded-lg border border-white/80 bg-white/80 p-2 leading-relaxed">
                <strong>개선 예시: </strong>{pin.suggested_revision}
              </p>
            )}
          </aside>
        );
      })}
    </section>
  );
}

function printable(value) {
  return value?.trim() || '-';
}

export default function ResumeCoachingPreview({ resume, pins = [], anchors = [] }) {
  const [activePin, setActivePin] = useState(null);
  const sectionByAnchorId = useMemo(
    () => new Map(anchors.map((anchor) => [anchor.anchor_id, anchor.section_key])),
    [anchors],
  );
  const pinsBySection = useMemo(() => {
    const grouped = new Map();
    pins.forEach((pin, displayIndex) => {
      const sectionKey = sectionByAnchorId.get(pin.anchor_id) || 'summary';
      const sectionPins = grouped.get(sectionKey) || [];
      sectionPins.push({ ...pin, displayIndex });
      grouped.set(sectionKey, sectionPins);
    });
    return grouped;
  }, [pins, sectionByAnchorId]);
  const getPins = (key) => pinsBySection.get(key) || [];
  const sectionProps = (sectionKey, title) => ({
    sectionKey,
    title,
    pins: getPins(sectionKey),
    activePin,
    onTogglePin: setActivePin,
  });
  const profile = resume?.profile || {};
  const educations = resume?.educations?.length ? resume.educations : [{}];
  const careers = resume?.careers?.length ? resume.careers : [{}];
  const activities = resume?.activities?.length ? resume.activities : [{}];
  const certificates = resume?.certificates?.length ? resume.certificates : [{}];
  const programSkills = resume?.programSkills?.filter((item) => item.name) || [];
  const military = resume?.military || {};

  return (
    <div className="mx-auto w-full max-w-[820px] rounded-2xl border border-stone-300 bg-white p-5 text-[#141517] shadow-sm sm:p-8">
      <ResumeSection {...sectionProps('profile', '지원 분야')} hideHeading>
        <div className="mb-5 border-b-2 border-[#141517] pb-3 text-center">
          <h3 className="text-2xl font-black tracking-[0.35em]">이 력 서</h3>
          <p className="mt-1 text-xs font-bold text-[#2f6f44]">
            지원 업체 및 분야 : {[profile.targetCompany, profile.targetRole].filter(Boolean).join(' / ') || '-'}
          </p>
        </div>
      </ResumeSection>

      <div className="mb-5 grid grid-cols-[5.5rem_1fr] border border-stone-400 text-[11px] sm:grid-cols-[6rem_1fr]">
        <div className="row-span-3 flex min-h-28 items-center justify-center border-r border-stone-400 bg-stone-50 text-center text-[10px] font-bold text-stone-400">
          증명사진
          <br />
          (3×4)
        </div>
        <div className="grid grid-cols-2">
          <div className="border-b border-r border-stone-300"><b className="mr-2 inline-block bg-stone-100 p-2">이 름</b>{printable(profile.name)}</div>
          <div className="border-b border-stone-300"><b className="mr-2 inline-block bg-stone-100 p-2">생년월일</b>{printable(profile.birth)}</div>
          <div className="border-b border-r border-stone-300"><b className="mr-2 inline-block bg-stone-100 p-2">휴대폰</b>{printable(profile.phone)}</div>
          <div className="border-b border-stone-300"><b className="mr-2 inline-block bg-stone-100 p-2">E-mail</b>{printable(profile.email)}</div>
          <div className="col-span-2"><b className="mr-2 inline-block bg-stone-100 p-2">주 소</b>{printable(profile.address)}</div>
        </div>
      </div>

      <div className="space-y-5 text-[11px]">
        <ResumeSection {...sectionProps('education', '학력사항')}>
          <table className="w-full border-collapse border border-stone-400 text-center">
            <thead><tr className="bg-stone-100"><th className="border border-stone-300 p-1.5">재학기간</th><th className="border border-stone-300 p-1.5">학교명</th><th className="border border-stone-300 p-1.5">전공</th><th className="border border-stone-300 p-1.5">졸업구분</th></tr></thead>
            <tbody>{educations.map((item, index) => <tr key={index}><td className="border border-stone-300 p-1.5">{printable(item.period)}</td><td className="border border-stone-300 p-1.5 font-bold">{printable(item.school)}</td><td className="border border-stone-300 p-1.5">{printable(item.major)}</td><td className="border border-stone-300 p-1.5">{printable(item.status)}</td></tr>)}</tbody>
          </table>
        </ResumeSection>

        <ResumeSection {...sectionProps('experience', '경력사항')}>
          <table className="w-full border-collapse border border-stone-400">
            <thead><tr className="bg-stone-100 text-center"><th className="border border-stone-300 p-1.5">근무기간</th><th className="border border-stone-300 p-1.5">회사명</th><th className="border border-stone-300 p-1.5">직위</th><th className="border border-stone-300 p-1.5">담당 업무</th></tr></thead>
            <tbody>{careers.map((item, index) => <tr key={index}><td className="border border-stone-300 p-1.5 text-center">{printable(item.period)}</td><td className="border border-stone-300 p-1.5 text-center font-bold">{printable(item.company)}</td><td className="border border-stone-300 p-1.5 text-center">{printable(item.role)}</td><td className="whitespace-pre-line border border-stone-300 p-1.5">{printable(item.duties)}</td></tr>)}</tbody>
          </table>
        </ResumeSection>

        <ResumeSection {...sectionProps('projects', '대외 활동 및 교육사항')}>
          <table className="w-full border-collapse border border-stone-400 text-center">
            <thead><tr className="bg-stone-100"><th className="border border-stone-300 p-1.5">활동기간</th><th className="border border-stone-300 p-1.5">활동명</th><th className="border border-stone-300 p-1.5">활동내용</th><th className="border border-stone-300 p-1.5">기관</th></tr></thead>
            <tbody>{activities.map((item, index) => <tr key={index}><td className="border border-stone-300 p-1.5">{printable(item.period)}</td><td className="border border-stone-300 p-1.5 font-bold">{printable(item.title)}</td><td className="border border-stone-300 p-1.5 text-left">{printable(item.content)}</td><td className="border border-stone-300 p-1.5">{printable(item.org)}</td></tr>)}</tbody>
          </table>
        </ResumeSection>

        <ResumeSection {...sectionProps('certifications', '자격증 및 수상경력')}>
          <table className="w-full border-collapse border border-stone-400 text-center">
            <thead><tr className="bg-stone-100"><th className="border border-stone-300 p-1.5">자격증명</th><th className="border border-stone-300 p-1.5">취득일</th><th className="border border-stone-300 p-1.5">자격증 번호</th><th className="border border-stone-300 p-1.5">발행기관</th></tr></thead>
            <tbody>{certificates.map((item, index) => <tr key={index}><td className="border border-stone-300 p-1.5 font-bold">{printable(item.name)}</td><td className="border border-stone-300 p-1.5">{printable(item.date)}</td><td className="border border-stone-300 p-1.5">{printable(item.number)}</td><td className="border border-stone-300 p-1.5">{printable(item.issuer)}</td></tr>)}</tbody>
          </table>
        </ResumeSection>

        <ResumeSection {...sectionProps('military', '병역사항')}>
          <table className="w-full border-collapse border border-stone-400 text-center">
            <thead><tr className="bg-stone-100"><th className="border border-stone-300 p-1.5">복무기간</th><th className="border border-stone-300 p-1.5">군별</th><th className="border border-stone-300 p-1.5">병종</th><th className="border border-stone-300 p-1.5">계급</th><th className="border border-stone-300 p-1.5">전역유무</th></tr></thead>
            <tbody><tr><td className="border border-stone-300 p-1.5">{printable(military.period)}</td><td className="border border-stone-300 p-1.5">{printable(military.branch)}</td><td className="border border-stone-300 p-1.5">{printable(military.specialty)}</td><td className="border border-stone-300 p-1.5">{printable(military.rank)}</td><td className="border border-stone-300 p-1.5">{printable(military.status)}</td></tr></tbody>
          </table>
        </ResumeSection>

        <ResumeSection {...sectionProps('skills', '프로그램 활용 능력')}>
          <table className="w-full border-collapse border border-stone-400 text-center">
            <thead><tr className="bg-stone-100"><th className="border border-stone-300 p-1.5">프로그램·역량</th><th className="border border-stone-300 p-1.5">수준</th></tr></thead>
            <tbody>{programSkills.length ? programSkills.map((item, index) => <tr key={index}><td className="border border-stone-300 p-1.5 font-bold">{item.name}</td><td className="border border-stone-300 p-1.5">{item.level}</td></tr>) : <tr><td colSpan={2} className="border border-stone-300 p-1.5">-</td></tr>}</tbody>
          </table>
        </ResumeSection>

        {(resume?.summary || getPins('summary').length > 0) && (
          <ResumeSection {...sectionProps('summary', '핵심 역량 요약')}>
            <p className="whitespace-pre-line border border-stone-400 p-2.5 leading-relaxed text-stone-700">{printable(resume?.summary)}</p>
          </ResumeSection>
        )}

        <div className="space-y-1 pt-2 text-center">
          <p className="font-bold">위의 기재사항은 사실과 다름이 없음을 확인합니다.</p>
          <p className="font-black">작성자 : {profile.name || '지원자'} (인)</p>
        </div>
      </div>
    </div>
  );
}
