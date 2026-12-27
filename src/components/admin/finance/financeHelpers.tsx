import type { FeePaymentStatus, TransactionStatus } from '../../../types/finance';

export function FeeStatusText({ status }: { status: FeePaymentStatus }) {
  const color =
    status === 'Paid'
      ? 'text-emerald-800'
      : status === 'Partially Paid'
      ? 'text-royal-800'
      : status === 'Overdue'
      ? 'text-rose-800'
      : status === 'Pending Verification'
      ? 'text-gold-700'
      : status === 'Refunded'
      ? 'text-amber-800'
      : status === 'Cancelled'
      ? 'text-slate-500 line-through'
      : 'text-slate-700';

  return <span className={`font-semibold text-[11px] whitespace-nowrap ${color}`}>{status}</span>;
}

export function TransactionStatusText({ status }: { status: TransactionStatus }) {
  const color =
    status === 'Confirmed'
      ? 'text-emerald-800'
      : status === 'Pending Verification'
      ? 'text-gold-700'
      : status === 'Refunded'
      ? 'text-amber-800'
      : 'text-slate-500 line-through';

  return <span className={`font-semibold text-[11px] whitespace-nowrap ${color}`}>{status}</span>;
}

export function formatDateTimeShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
