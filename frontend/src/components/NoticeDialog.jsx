import { AlertCircle } from 'lucide-react';

export default function NoticeDialog({ dialog, onClose }) {
  if (!dialog) return null;

  const lines = String(dialog.message || '')
    .split(/(?<=[.?!])\s+/)
    .filter(Boolean);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
    >
      <div className="bg-[#fbfdfb] w-full max-w-md rounded-2xl border border-[#d7e2d8] p-6 shadow-2xl space-y-5">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#2f6f44] shrink-0 mt-0.5" />
          <div className="text-sm font-bold text-[#162419] leading-relaxed break-keep space-y-1">
            {lines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2">
          {dialog.onConfirm && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-[#f2f6f2] text-[#546657] border border-[#d7e2d8] rounded-xl text-xs font-extrabold transition cursor-pointer"
            >
              취소
            </button>
          )}
          <button
            type="button"
            autoFocus
            onClick={() => {
              const onConfirm = dialog.onConfirm;
              onClose();
              onConfirm?.();
            }}
            className="px-5 py-2 bg-[#2f6f44] hover:bg-[#245735] text-white rounded-xl text-xs font-extrabold transition cursor-pointer"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
}
