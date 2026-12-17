import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { MessageSquarePlus, Sparkles, CheckCircle2, Copy, Check, X } from 'lucide-react';
import { getAccessToken } from '../api.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export async function extractPdfjsAnchors(pdfUrl) {
  const token = getAccessToken();
  const loadingTask = pdfjsLib.getDocument({ url: pdfUrl, withCredentials: true, httpHeaders: token ? { Authorization: `Bearer ${token}` } : {} });
  const doc = await loadingTask.promise;
  const anchors = [];
  let nextId = 0;

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum += 1) {
    const page = await doc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1.0 });
    const textContent = await page.getTextContent();

    // 같은 줄(y 좌표 차이 4pt 이내) 텍스트 조각들을 하나의 줄로 병합
    const lines = [];
    for (const item of textContent.items) {
      const str = (item.str || '').trim();
      if (!str) continue;
      const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
      const x = tx[4];
      const y = tx[5];

      const existing = lines.find((l) => Math.abs(l.y - y) < 4);
      if (existing) {
        existing.text += ` ${str}`;
        existing.minX = Math.min(existing.minX, x);
      } else {
        lines.push({ y, minX: x, text: str });
      }
    }

    lines.sort((a, b) => a.y - b.y);
    for (const line of lines) {
      const cleaned = line.text.replace(/\s+/g, ' ').trim();
      if (cleaned.length < 2) continue;
      anchors.push({
        anchor_id: nextId++,
        page: pageNum,
        x_pct: Number(Math.max(4, Math.min(88, (line.minX / viewport.width) * 100)).toFixed(1)),
        y_pct: Number(Math.max(3, Math.min(96, (line.y / viewport.height) * 100)).toFixed(1)),
        text: cleaned.slice(0, 140),
      });
    }
  }
  return anchors;
}

const PIN_STYLE = {
  add: {
    badge: '+ 역량 추가',
    pinBg: '#e11d48',
    cardBg: '#fff1f2',
    cardBorder: '#fecdd3',
    textColor: '#9f1239',
    Icon: MessageSquarePlus,
  },
  improve: {
    badge: '✎ 보완 권장',
    pinBg: '#d97706',
    cardBg: '#fefce8',
    cardBorder: '#fde047',
    textColor: '#854d0e',
    Icon: Sparkles,
  },
  good: {
    badge: '✓ 강점',
    pinBg: '#059669',
    cardBg: '#ecfdf5',
    cardBorder: '#a7f3d0',
    textColor: '#065f46',
    Icon: CheckCircle2,
  },
};

function PdfPageCanvas({ pdfDoc, pageNum, pins, activePinIdx, setActivePinIdx }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    async function renderPage() {
      const page = await pdfDoc.getPage(pageNum);
      if (cancelled || !canvasRef.current) return;

      const scale = 1.6;
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      await page.render({ canvasContext: ctx, viewport }).promise;
    }
    renderPage();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum]);

  const pagePins = pins
    .map((pin, idx) => ({ ...pin, globalIdx: idx }))
    .filter((pin) => (pin.page || 1) === pageNum);

  return (
    <div className="relative mx-auto w-full max-w-[780px] bg-white rounded-2xl shadow-sm border border-stone-300 overflow-visible">
      <canvas ref={canvasRef} className="w-full h-auto block rounded-2xl" />

      {pagePins.map((pin) => {
        const cfg = PIN_STYLE[pin.note_type] || PIN_STYLE.improve;
        const Icon = cfg.Icon;
        const isOpen = activePinIdx === pin.globalIdx;

        return (
          <div
            key={pin.globalIdx}
            style={{ left: `${pin.x_pct}%`, top: `${pin.y_pct}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-200 ${
              isOpen ? 'z-50 opacity-100' : 'z-20 hover:opacity-20'
            }`}
          >
            <button
              type="button"
              onClick={() => setActivePinIdx(isOpen ? null : pin.globalIdx)}
              style={{ backgroundColor: cfg.pinBg }}
              className="px-2.5 py-1 rounded-full text-white text-[11px] font-extrabold shadow-md flex items-center gap-1 cursor-pointer whitespace-nowrap border-2 border-white"
            >
              <Icon className="w-3 h-3" />
              <span>#{pin.globalIdx + 1}</span>
            </button>

            {isOpen && (
              <div
                style={{ backgroundColor: cfg.cardBg, borderColor: cfg.cardBorder }}
                className="mt-2 w-72 p-3.5 rounded-2xl border shadow-xl text-left space-y-2 relative"
              >
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: cfg.textColor }} className="text-[11px] font-extrabold">
                    #{pin.globalIdx + 1} · {cfg.badge}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePinIdx(null)}
                    className="text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {pin.target_quote && (
                  <p className="text-[10px] text-stone-500 bg-white/80 px-2 py-1 rounded border border-stone-200/70 whitespace-normal break-words">
                    대상: “{pin.target_quote}”
                  </p>
                )}
                <p className="text-xs font-semibold text-stone-900 leading-relaxed">
                  {pin.korean_note}
                </p>
                {pin.suggested_revision && (
                  <div className="p-2 rounded-xl bg-white border border-stone-200/80 text-[11px] text-stone-700 leading-relaxed">
                    <span className="font-bold text-amber-700 block mb-0.5">💡 반영 예시:</span>
                    {pin.suggested_revision}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function AnnotatedPdfViewer({ pdfUrl, pins = [] }) {
  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [pdfError, setPdfError] = useState('');
  const [activePinIdx, setActivePinIdx] = useState(0);
  const [copiedIdx, setCopiedIdx] = useState(null);

  const sortedPins = [...pins].sort((a, b) => {
    const pageDiff = (a.page || 1) - (b.page || 1);
    if (pageDiff !== 0) return pageDiff;
    const yDiff = (a.y_pct || 0) - (b.y_pct || 0);
    if (Math.abs(yDiff) > 1.5) return yDiff;
    return (a.x_pct || 0) - (b.x_pct || 0);
  });

  useEffect(() => {
    if (!pdfUrl) return;
    let cancelled = false;
    setPdfError('');

    const loadingTask = pdfjsLib.getDocument({ url: pdfUrl, withCredentials: true });
    loadingTask.promise
      .then((doc) => {
        if (cancelled) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      })
      .catch((err) => {
        if (!cancelled) setPdfError(err.message || 'PDF를 렌더링하지 못했습니다.');
      });

    return () => {
      cancelled = true;
    };
  }, [pdfUrl]);

  const handleCopy = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  if (pdfError) {
    return (
      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
        ⚠️ PDF 렌더링 오류: {pdfError}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-8 space-y-6 bg-stone-100/80 p-4 md:p-6 rounded-2xl border border-stone-200/80">
        {!pdfDoc ? (
          <div className="py-20 text-center text-xs font-semibold text-stone-500">
            원본 PDF 페이지를 불러오는 중입니다...
          </div>
        ) : (
          Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
            <div key={pageNum} className="space-y-1.5">
              <div className="text-[11px] font-bold text-stone-500 text-right pr-1">
                Page {pageNum} / {numPages}
              </div>
              <PdfPageCanvas
                pdfDoc={pdfDoc}
                pageNum={pageNum}
                pins={sortedPins}
                activePinIdx={activePinIdx}
                setActivePinIdx={setActivePinIdx}
              />
            </div>
          ))
        )}
      </div>

      <div className="xl:col-span-4 space-y-3 xl:sticky xl:top-6">
        <div className="text-xs font-extrabold text-stone-700 px-1">
          PDF 첨삭 핀 목록 ({sortedPins.length}개) · 핀 위에 마우스를 올리면 투명해집니다
        </div>
        {sortedPins.map((pin, idx) => {
          const cfg = PIN_STYLE[pin.note_type] || PIN_STYLE.improve;
          const isSelected = activePinIdx === idx;
          return (
            <div
              key={idx}
              onClick={() => setActivePinIdx(idx)}
              style={{
                backgroundColor: isSelected ? cfg.cardBg : '#FAF8F5',
                borderColor: isSelected ? cfg.pinBg : '#e7e5e4',
              }}
              className="p-3.5 rounded-2xl border transition cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    style={{ backgroundColor: cfg.pinBg }}
                    className="px-2 py-0.5 rounded-full text-white text-[10px] font-extrabold"
                  >
                    #{idx + 1} (p.{pin.page || 1})
                  </span>
                  <span style={{ color: cfg.textColor }} className="text-[11px] font-bold">
                    {cfg.badge}
                  </span>
                </div>
                {pin.suggested_revision && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopy(pin.suggested_revision, idx);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-stone-200 rounded text-[10px] font-bold text-stone-600 cursor-pointer"
                  >
                    {copiedIdx === idx ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedIdx === idx ? '복사됨' : '복사'}</span>
                  </button>
                )}
              </div>
              <p className="text-xs font-semibold text-stone-900 leading-relaxed">{pin.korean_note}</p>
              {pin.suggested_revision && (
                <p className="text-[11px] text-stone-600 bg-white/90 p-2 rounded-lg border border-stone-200/70 leading-relaxed">
                  💡 {pin.suggested_revision}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
