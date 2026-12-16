import { Printer, X, Download } from 'lucide-react';
import { useRef } from 'react';
import { printWindowContent } from '../utils/printWindow';

export default function ResumePreviewModal({
  isOpen,
  onClose,
  filledDocBlob,
  templateFile,
  downloadFilledDocx,
  previewContainerRef,
  profile,
  photoUrl,
  educations,
  careers,
  certificates,
  skills,
}) {
  const previewRef = useRef(null);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
      <div className="bg-[#eef2ee] w-full max-w-4xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden print:max-h-none print:shadow-none">
        <div className="bg-[#fbfdfb] px-6 py-4 border-b border-[#d7e2d8] flex justify-between items-center print:hidden">
          <span className="font-extrabold text-sm text-[#162419]">
            {filledDocBlob ? `📄 원본 양식(${templateFile}) 자동 작성 미리보기` : 'A4 한글 표준 이력서 미리보기'}
          </span>
          <div className="flex items-center gap-2">
            {filledDocBlob && (
              <button
                type="button"
                onClick={downloadFilledDocx}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#162419] hover:bg-black text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>완성된 .docx 다운로드</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (previewRef.current) printWindowContent(previewRef.current.innerHTML, '이력서 인쇄')
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2f6f44] hover:bg-[#245735] text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>PDF 저장 / 인쇄</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-[#546657] hover:bg-[#e3f0e5] rounded-xl cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 md:p-8 overflow-y-auto print:p-0">
          {filledDocBlob ? (
            <div ref={previewContainerRef} className="bg-white rounded-xl shadow-sm overflow-x-auto" />
          ) : (
            <div ref={previewRef} className="bg-white p-8 rounded-xl border border-[#bccdc0] shadow-sm print:shadow-none print:border-none">
              <div className="border-b-2 border-[#162419] pb-4 mb-6 flex justify-between items-start gap-4">
                <div>
                  <span className="text-xs font-bold text-[#2f6f44] bg-[#e3f0e5] px-2.5 py-1 rounded">
                    지원 분야 : {profile.position}
                  </span>
                  <h2 className="text-2xl font-black tracking-widest text-[#162419] mt-2 mb-1">이 력 서</h2>
                  <p className="text-sm font-bold text-[#2f6f44]">"{profile.resumeTitle}"</p>
                </div>
                {photoUrl && (
                  <img src={photoUrl} alt="증명사진" className="w-24 h-30 object-cover border border-stone-400 shrink-0" />
                )}
              </div>

              <div className="grid grid-cols-2 border border-stone-400 text-xs mb-6">
                <div className="p-2 border-b border-r border-stone-400">
                  <span className="font-bold mr-2">성 명 :</span>
                  {profile.name} ({profile.gender})
                </div>
                <div className="p-2 border-b border-stone-400">
                  <span className="font-bold mr-2">생년월일 :</span>
                  {profile.birth}
                </div>
                <div className="p-2 border-b border-r border-stone-400">
                  <span className="font-bold mr-2">연 락 처 :</span>
                  {profile.phone}
                </div>
                <div className="p-2 border-b border-stone-400">
                  <span className="font-bold mr-2">이 메 일 :</span>
                  {profile.email}
                </div>
                <div className="p-2 col-span-2">
                  <span className="font-bold mr-2">주 소 :</span>
                  {profile.address}
                </div>
              </div>

              <div className="mb-5">
                <h3 className="text-xs font-extrabold bg-[#162419] text-white px-3 py-1.5 mb-2">학력 및 경력 사항</h3>
                <div className="border border-stone-300 divide-y divide-stone-300 text-xs">
                  {educations.map((edu, i) => (
                    <div key={i} className="p-2 flex justify-between">
                      <span>
                        <strong>[{edu.level}]</strong> {edu.school} ({edu.major})
                      </span>
                      <span>{edu.period}</span>
                    </div>
                  ))}
                  {careers.map((c, i) => (
                    <div key={i} className="p-2.5 space-y-1 bg-[#fbfdfb]">
                      <div className="flex justify-between font-bold">
                        <span>
                          {c.company} · {c.role}
                        </span>
                        <span className="font-normal text-stone-500">{c.period}</span>
                      </div>
                      <p>{c.task}</p>
                      {c.metric && (
                        <p className="text-[#2f6f44] font-bold">▪ 핵심 성과 : {c.metric}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4 text-xs">
                <div>
                  <h3 className="text-xs font-extrabold bg-[#162419] text-white px-3 py-1.5 mb-1.5">자격증 사항</h3>
                  <table className="w-full border-collapse border border-stone-400">
                    <thead>
                      <tr className="bg-[#f2f6f2]">
                        <th className="border border-stone-400 p-2 text-left">자격종목</th>
                        <th className="border border-stone-400 p-2 text-left">자격증번호</th>
                        <th className="border border-stone-400 p-2 text-left">합격년월일</th>
                      </tr>
                    </thead>
                    <tbody>
                      {certificates.map((c, i) => (
                        <tr key={i}>
                          <td className="border border-stone-400 p-2 font-bold">{c.name}</td>
                          <td className="border border-stone-400 p-2">{c.number}</td>
                          <td className="border border-stone-400 p-2">{c.date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold bg-[#162419] text-white px-3 py-1.5 mb-1.5">보유 기술 스택</h3>
                  <div className="border border-stone-300 divide-y divide-stone-300">
                    {skills.map((s, i) => (
                      <div key={i} className="p-2 flex justify-between items-center">
                        <span>{s.name}</span>
                        <span className="font-bold text-[#2f6f44] bg-[#e3f0e5] px-2 py-0.5 rounded">수준 : {s.level}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
