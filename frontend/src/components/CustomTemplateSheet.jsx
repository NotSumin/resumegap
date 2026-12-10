import { RotateCcw, Building2, Edit3 } from 'lucide-react';

export default function CustomTemplateSheet({
  schema,
  fileName,
  photo,
  fontScale,
  setFontScale,
  onReset,
}) {
  if (!schema?.html) return null;

  const fallbackPhotoSvg =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://w3.org" width="110" height="110" viewBox="0 0 110 110">' +
        '<rect width="110" height="110" fill="#e2e8f0" />' +
        '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#475569" font-size="12" font-family="sans-serif">증명사진</text>' +
      '</svg>'
    );

  const renderedHtml = schema.html.replace(/\{\{USER_PHOTO\}\}/g, photo || fallbackPhotoSvg);

  return (
    <div className="space-y-3">
      <style>{`
        .custom-template-canvas [contenteditable="true"]:hover {
          outline: 1px dashed #2f6f44;
          background-color: rgba(227, 240, 229, 0.35);
          border-radius: 3px;
        }
        .custom-template-canvas [contenteditable="true"]:focus {
          outline: 2px solid #2f6f44;
          background-color: #f2f8f3;
          border-radius: 3px;
        }
        @media print {
          .custom-template-canvas [contenteditable="true"] {
            outline: none !important;
            background-color: transparent !important;
          }
        }
      `}</style>

      {/* 상단 양식 편집 컨트롤 바 (인쇄 시 숨김) */}
      <div className="bg-[#f2f8f3] px-4 py-2.5 rounded-2xl border border-[#b5d9be] flex flex-wrap items-center justify-between gap-2 text-xs print:hidden">
        <div className="flex items-center gap-2 font-extrabold text-[#162419]">
          <Building2 className="w-4 h-4 text-[#2f6f44]" />
          <span>기업 양식 편집 모드 ({fileName})</span>
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-[#2f6f44] text-[10px] font-bold border border-[#b5d9be]">
            <Edit3 className="w-3 h-3" /> 글자 클릭 시 직접 수정 가능
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-white border border-[#d7e2d8] rounded-lg overflow-hidden text-[11px] font-bold">
            <span className="px-2 text-[#546657]">배율</span>
            {[85, 95, 100, 110].map((scale) => (
              <button
                key={scale}
                type="button"
                onClick={() => setFontScale(scale)}
                className={
                  'px-2 py-1 cursor-pointer transition ' +
                  (fontScale === scale ? 'bg-[#2f6f44] text-white' : 'hover:bg-[#e3f0e5] text-[#162419]')
                }
              >
                {scale}%
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 rounded-lg text-[11px] font-extrabold cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>기본 양식 복귀</span>
          </button>
        </div>
      </div>

      {/* 원본 기업 양식과 동일한 디자인으로 복원된 A4 편집 시트 */}
      <div
        id="resume-a4-sheet"
        style={{ zoom: `${fontScale}%` }}
        className="custom-template-canvas bg-white rounded-2xl border border-[#d7e2d8] p-7 shadow-sm overflow-x-auto print:border-0 print:shadow-none print:p-0"
        dangerouslySetInnerHTML={{ __html: renderedHtml }}
      />
    </div>
  );
}
