import { AlertCircle, CheckCircle2, Clock, X } from 'lucide-react';
import { AttendanceStatus, PaymentStatus, QualityRating } from '../../types';

/** Unboxed status text with icon + label (no color-only signaling, no pill enclosures). */
export function AttendanceText({ status }: { status: AttendanceStatus }) {
  if (status === 'Present') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Present
      </span>
    );
  }
  if (status === 'Late') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        Late
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-800 whitespace-nowrap">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      Absent
    </span>
  );
}

export function QualityText({ quality }: { quality: QualityRating }) {
  const colorMap: Record<QualityRating, string> = {
    Excellent: 'text-emerald-800',
    'Very Good': 'text-royal-800',
    Good: 'text-slate-700',
    'Needs Review': 'text-amber-800',
  };
  return <span className={`text-xs font-semibold whitespace-nowrap ${colorMap[quality]}`}>{quality}</span>;
}

export function PaymentStatusText({ status }: { status: PaymentStatus }) {
  if (status === 'Paid') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Paid
      </span>
    );
  }
  if (status === 'Pending') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        Pending
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 whitespace-nowrap">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      Overdue
    </span>
  );
}

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  accent?: 'royal' | 'gold' | 'neutral';
}

export function StatCard({ label, value, subtext, accent = 'neutral' }: StatCardProps) {
  const valueColor =
    accent === 'royal'
      ? 'text-royal-800'
      : accent === 'gold'
      ? 'text-gold-700'
      : 'text-[#0F1E36]';

  return (
    <div className="bg-white border border-slate-200/90 rounded-lg p-5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${valueColor}`}>
        {value}
      </p>
      {subtext && <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{subtext}</p>}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="bg-white border border-slate-200 border-dashed rounded-lg p-10 text-center">
      <h4 className="text-sm font-semibold text-[#0F1E36]">{title}</h4>
      <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 text-xs font-medium bg-royal-800 text-white rounded-md hover:bg-royal-900 transition-colors cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="bg-white rounded-lg border border-slate-200 max-w-md w-full p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <h3 id="confirm-dialog-title" className="text-base font-semibold text-[#0F1E36]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            className="text-slate-400 hover:text-slate-700 p-1 rounded cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{description}</p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 text-xs font-medium text-white rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              danger ? 'bg-rose-700 hover:bg-rose-800' : 'bg-royal-800 hover:bg-royal-900'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 no-print max-w-sm bg-royal-900 text-white px-4 py-3 rounded-lg shadow-lg border border-gold-400/40 flex items-center gap-2.5 text-xs font-medium"
    >
      <CheckCircle2 className="w-4 h-4 text-gold-400 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
