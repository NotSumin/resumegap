import { Printer, X } from 'lucide-react';
import { useRef } from 'react';
import { printWindowContent } from '../utils/printWindow';

export default function CoverLetterPreviewModal({ isOpen, onClose, items, targetPosition }) {
  const previewRef = useRef(null);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
      <div className="bg-[#eef2ee] w-full max-w-4xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden print:max-h-none print:shadow-none">
        <div className="bg-[#fbfdfb] px-6 py-4 border-b border-[#d7e2d8] flex justify-between items-center print:hidden">
          <span className="font-extrabold text-sm text-[#162419]">A4 자기소개서 미리보기 / 출력</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (previewRef.current) printWindowContent(previewRef.current.innerHTML, '자기소개서 인쇄')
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
          <div ref={previewRef} className="bg-white p-8 md:p-10 rounded-xl border border-[#bccdc0] shadow-sm space-y-6 print:shadow-none print:border-none">
            <div className="border-b-2 border-[#162419] pb-4 flex justify-start items-end">
              <div>
                <span className="text-xs font-bold text-[#2f6f44] bg-[#e3f0e5] px-2.5 py-1 rounded">
                  지원 직무 : {targetPosition || '미입력'}
                </span>
                <h2 className="text-2xl font-black tracking-widest text-[#162419] mt-2">자 기 소 개 서</h2>
              </div>
            </div>

            <div className="space-y-5">
              {items.map((item, idx) => (
                <div key={item.id} className="border border-stone-300 rounded-lg overflow-hidden">
                  <div className="bg-[#f2f6f2] px-4 py-2.5 border-b border-stone-300 flex justify-between items-center">
                    <span className="text-xs font-extrabold text-[#162419]">
                      {idx + 1}. {item.question}
                    </span>
                    <span className="text-[11px] text-stone-500">({item.content.length}자)</span>
                  </div>
                  <div className="p-4 text-xs leading-relaxed text-stone-800 whitespace-pre-line min-h-24">
                    {item.content.trim() || '작성된 내용이 없습니다.'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
