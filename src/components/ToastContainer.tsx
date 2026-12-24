import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import type { ToastMessage } from '../types/studio';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

const iconMap = {
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
  info: Info,
};

const accentMap = {
  success: 'text-emerald-400 border-emerald-500/25',
  warning: 'text-amber-400 border-amber-500/25',
  error: 'text-rose-400 border-rose-500/25',
  info: 'text-[#9370FF] border-[#9370FF]/25',
};

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 w-[calc(100%-2rem)] max-w-sm pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon = iconMap[toast.type];
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto bg-[#121421] border ${accentMap[toast.type]} rounded-xl p-3.5 shadow-xl shadow-black/40 flex items-start gap-3 transition-all`}
          >
            <Icon className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#F2F1FA]">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#85869D] mt-0.5 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-[#85869D] hover:text-[#F2F1FA] p-0.5 rounded transition-colors cursor-pointer shrink-0"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
