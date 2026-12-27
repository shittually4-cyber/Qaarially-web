import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  Ban,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  MailCheck,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ManagedAccountStatus,
  StudentAcademicStatus,
} from '../../../types/accounts';

export function formatDateTime(iso?: string | null): string {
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

export function formatDateOnly(iso?: string | null): string {
  if (!iso) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const d = new Date(`${iso}T00:00:00`);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Unboxed status indicator (icon + label) — strictly zero-pill clutter. */
export function AccountStatusText({ status }: { status: ManagedAccountStatus }) {
  switch (status) {
    case 'Active':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Active
        </span>
      );
    case 'Invited':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-royal-800 whitespace-nowrap">
          <MailCheck className="w-3.5 h-3.5 shrink-0" />
          Invited
        </span>
      );
    case 'Unverified':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          Unverified
        </span>
      );
    case 'Suspended':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 whitespace-nowrap">
          <Ban className="w-3.5 h-3.5 shrink-0" />
          Suspended
        </span>
      );
    case 'Deactivated':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          Deactivated
        </span>
      );
    case 'Archived':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 whitespace-nowrap">
          <Archive className="w-3.5 h-3.5 shrink-0" />
          Archived
        </span>
      );
  }
}

export function AcademicStatusText({ status }: { status: StudentAcademicStatus }) {
  const color =
    status === 'Enrolled'
      ? 'text-emerald-800'
      : status === 'Completed'
      ? 'text-royal-800'
      : status === 'On Leave'
      ? 'text-amber-800'
      : status === 'Withdrawn'
      ? 'text-rose-800'
      : 'text-slate-600';
  return <span className={`text-xs font-medium whitespace-nowrap ${color}`}>{status}</span>;
}

export function ProfileSectionCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#0F1E36]">{title}</h2>
          {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

export function ProfileField({
  label,
  value,
  mono = false,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
}) {
  return (
    <div className="space-y-0.5 min-w-0">
      <p className="text-[11px] text-slate-500">{label}</p>
      <p
        className={`text-xs text-[#0F1E36] font-medium break-words ${
          mono ? 'font-mono' : ''
        }`}
      >
        {value && value.trim() ? value : 'Not provided'}
      </p>
    </div>
  );
}

export function PhotoUploadField({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please select a PNG, JPEG, or WebP photograph.');
      return;
    }
    if (file.size > 400 * 1024) {
      setError('Please keep profile photographs under 400 KB.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      onChange(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-2 text-xs">
      <span className="font-medium text-slate-700 block">Profile Photograph (Optional)</span>
      <div className="flex items-center gap-3 p-3 rounded-md border border-slate-200 bg-slate-50/70">
        <div className="w-12 h-12 rounded-full bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
          {value ? (
            <img src={value} alt="Profile preview" className="w-full h-full object-cover" />
          ) : (
            <ImageIcon className="w-5 h-5 text-slate-300" />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-royal-800 text-royal-800 bg-white rounded hover:bg-royal-50 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {value ? 'Replace Photo' : 'Upload Photo'}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="px-2.5 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
            >
              Remove
            </button>
          )}
        </div>
      </div>
      {error && <p className="text-[11px] text-rose-700">{error}</p>}
    </div>
  );
}

interface StatusActionModalProps {
  open: boolean;
  accountName: string;
  currentStatus: ManagedAccountStatus;
  onClose: () => void;
  onConfirm: (
    nextStatus: Exclude<ManagedAccountStatus, 'Archived'>,
    reason?: string
  ) => Promise<void>;
}

export function StatusActionModal({
  open,
  accountName,
  currentStatus,
  onClose,
  onConfirm,
}: StatusActionModalProps) {
  const [nextStatus, setNextStatus] = useState<Exclude<ManagedAccountStatus, 'Archived'>>(
    currentStatus === 'Suspended' ? 'Active' : 'Suspended'
  );
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nextStatus === 'Suspended' && !reason.trim()) {
      setError('A clear suspension reason is required for audit records.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onConfirm(nextStatus, nextStatus === 'Suspended' ? reason.trim() : undefined);
      setReason('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/55 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-lg border border-slate-200 max-w-md w-full shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#0F1E36]">Update Account Status</h3>
            <p className="text-[11px] text-slate-500 mt-0.5 truncate">{accountName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between p-2.5 rounded bg-slate-50 border border-slate-200">
            <span className="text-slate-500">Current status</span>
            <AccountStatusText status={currentStatus} />
          </div>

          <label className="block">
            <span className="font-medium text-slate-700">New Account Status</span>
            <select
              value={nextStatus}
              onChange={(e) =>
                setNextStatus(e.target.value as Exclude<ManagedAccountStatus, 'Archived'>)
              }
              className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
            >
              <option value="Unverified">Unverified (Awaiting email verification)</option>
              <option value="Invited">Invited (Prepared for Stage 4 email invite)</option>
              <option value="Active">Active (Portal access permitted)</option>
              <option value="Suspended">Suspended (Portal access blocked)</option>
              <option value="Deactivated">Deactivated (Portal access disabled)</option>
            </select>
          </label>

          {nextStatus === 'Suspended' && (
            <label className="block">
              <span className="font-medium text-slate-700">Reason for Suspension *</span>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="State the administrative reason for suspending portal access..."
                className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
              />
            </label>
          )}

          {(nextStatus === 'Suspended' || nextStatus === 'Deactivated') && (
            <p className="flex items-start gap-2 p-2.5 rounded bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Suspended or deactivated accounts cannot access protected portals. Academic enrolment status remains unchanged.
              </span>
            </p>
          )}

          {nextStatus === 'Invited' && (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Note: Automated invitation email and OTP verification delivery will be implemented in Stage 4. No email is sent right now.
            </p>
          )}

          {error && <p className="text-xs font-medium text-rose-700">{error}</p>}

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`px-4 py-2 text-xs font-semibold text-white rounded-md cursor-pointer disabled:opacity-60 ${
                nextStatus === 'Suspended'
                  ? 'bg-rose-700 hover:bg-rose-800'
                  : 'bg-royal-900 hover:bg-royal-800'
              }`}
            >
              {saving ? 'Updating...' : 'Apply Status'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface PermanentDeleteModalProps {
  open: boolean;
  accountName: string;
  accountId: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function PermanentDeleteModal({
  open,
  accountName,
  accountId,
  onClose,
  onConfirm,
}: PermanentDeleteModalProps) {
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);

  if (!open) return null;

  const canDelete = typed.trim().toUpperCase() === accountId.toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-lg border border-slate-200 max-w-md w-full shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-rose-800">
            <Trash2 className="w-4 h-4" />
            <h3 className="text-sm font-semibold">Permanent Account Deletion</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <p className="text-slate-700 leading-relaxed">
            You are about to permanently delete archived account <strong>{accountName}</strong> ({accountId}). This cannot be undone and should only be performed when permitted by data-retention policies.
          </p>
          <label className="block">
            <span className="font-medium text-slate-700">
              Type <span className="font-mono font-semibold text-rose-700">{accountId}</span> to confirm:
            </span>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={accountId}
              className="mt-1.5 w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setTyped('');
                onClose();
              }}
              className="px-4 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!canDelete || deleting}
              onClick={async () => {
                setDeleting(true);
                try {
                  await onConfirm();
                  setTyped('');
                  onClose();
                } finally {
                  setDeleting(false);
                }
              }}
              className="px-4 py-2 text-xs font-semibold bg-rose-700 text-white rounded-md hover:bg-rose-800 disabled:opacity-40 cursor-pointer"
            >
              {deleting ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
