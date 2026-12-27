import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  Send,
} from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import { ManagedAccountCategory } from '../../../types/accounts';
import {
  AuthEventItem,
  EmailServiceStatus,
  InvitationAccountRow,
  adminInitiatePasswordReset,
  cancelAdminInvitation,
  fetchAdminInvitationsOverview,
  sendAdminInvitation,
} from '../../../utils/authLifecycleApi';
import { formatDateTime } from './AccountUi';

interface InvitationManagementPanelProps {
  categoryFilter?: ManagedAccountCategory;
}

export function InvitationManagementPanel({ categoryFilter }: InvitationManagementPanelProps) {
  const { adminAuthToken } = useCms();
  const { showToast } = useInstitute();

  const [emailService, setEmailService] = useState<EmailServiceStatus | null>(null);
  const [rows, setRows] = useState<InvitationAccountRow[]>([]);
  const [events, setEvents] = useState<AuthEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchAdminInvitationsOverview(adminAuthToken);
    if (!res.ok) {
      setError(res.error);
    } else {
      setEmailService(res.data.emailService);
      setRows(
        categoryFilter
          ? res.data.accounts.filter((a) => a.category === categoryFilter)
          : res.data.accounts
      );
      setEvents(
        categoryFilter
          ? res.data.recentEvents.filter((e) => e.category === categoryFilter)
          : res.data.recentEvents
      );
    }
    setLoading(false);
  }, [adminAuthToken, categoryFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSend = async (row: InvitationAccountRow, isResend: boolean) => {
    setBusyId(row.userId);
    const res = await sendAdminInvitation(adminAuthToken, {
      category: row.category,
      userId: row.userId,
      isResend,
    });
    setBusyId(null);
    if (!res.ok) {
      showToast(res.error);
      return;
    }
    if (res.data.delivery.delivered) {
      showToast(`Invitation email delivered to ${row.email}.`);
    } else {
      showToast(
        `Invitation recorded (${res.data.delivery.deliveryMode}). Email service not configured yet.`
      );
    }
    await load();
  };

  const handleCancel = async (row: InvitationAccountRow) => {
    if (!row.invitationId) return;
    setBusyId(row.userId);
    const res = await cancelAdminInvitation(adminAuthToken, row.invitationId);
    setBusyId(null);
    if (!res.ok) {
      showToast(res.error);
      return;
    }
    showToast(`Invitation cancelled for ${row.fullName}.`);
    await load();
  };

  const handleAdminReset = async (row: InvitationAccountRow) => {
    setBusyId(row.userId);
    const res = await adminInitiatePasswordReset(adminAuthToken, {
      category: row.category,
      userId: row.userId,
    });
    setBusyId(null);
    if (!res.ok) {
      showToast(res.error);
      return;
    }
    showToast(res.data.message);
    await load();
  };

  const statusColor = (status: InvitationAccountRow['invitationStatus']) => {
    switch (status) {
      case 'Activated':
      case 'Verified':
        return 'text-emerald-800';
      case 'Sent':
        return 'text-royal-800';
      case 'Expired':
      case 'Cancelled':
        return 'text-rose-700';
      default:
        return 'text-amber-800';
    }
  };

  const awaitingCount = rows.filter((r) => r.invitationStatus === 'Awaiting Invitation').length;
  const sentCount = rows.filter((r) => r.invitationStatus === 'Sent').length;
  const verifiedCount = rows.filter(
    (r) => r.emailVerified || r.invitationStatus === 'Verified' || r.invitationStatus === 'Activated'
  ).length;
  const expiredCount = rows.filter((r) => r.invitationStatus === 'Expired').length;

  return (
    <div className="space-y-5">
      {/* Honest Email Service Status Banner */}
      {emailService && (
        <div
          className={`flex items-start gap-3 p-4 rounded-lg border text-xs leading-relaxed ${
            emailService.configured
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              : 'bg-amber-50/80 border-amber-200 text-amber-950'
          }`}
        >
          {emailService.configured ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5">
            <p className="font-semibold">
              {emailService.configured
                ? `Email Delivery Connected (${emailService.provider.toUpperCase()})`
                : 'Email Delivery Service Not Configured'}
            </p>
            <p>
              {emailService.setupHint ||
                `Sender configured as ${emailService.fromAddress}. Invitations, 6-digit OTP verification codes, and password reset messages will be delivered live.`}
            </p>
          </div>
        </div>
      )}

      {/* Summary Counts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-[11px] text-slate-500">Awaiting Invitation</p>
          <p className="text-2xl font-semibold text-[#0F1E36] tabular-nums mt-1">{awaitingCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-[11px] text-slate-500">Invitations Sent</p>
          <p className="text-2xl font-semibold text-royal-900 tabular-nums mt-1">{sentCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-[11px] text-slate-500">Email Verified</p>
          <p className="text-2xl font-semibold text-emerald-800 tabular-nums mt-1">{verifiedCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-[11px] text-slate-500">Expired Invitations</p>
          <p className="text-2xl font-semibold text-rose-700 tabular-nums mt-1">{expiredCount}</p>
        </div>
      </div>

      {/* Accounts Invitation Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-royal-800" />
            <h2 className="text-sm font-semibold text-[#0F1E36]">
              Account Invitations &amp; Verification Status
            </h2>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1 text-xs font-medium text-royal-800 hover:underline cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
            Loading invitation records...
          </div>
        ) : error ? (
          <div className="p-5 text-xs text-rose-700">{error}</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No active accounts available yet in this category. Create an account first to initiate an invitation.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Account</th>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Invitation Status</th>
                  <th className="py-3 px-4 font-semibold">Invited Date</th>
                  <th className="py-3 px-4 font-semibold">Verified</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => {
                  const isBusy = busyId === row.userId;
                  const canInvite =
                    Boolean(row.email) &&
                    !['Suspended', 'Deactivated', 'Archived'].includes(row.accountStatus) &&
                    row.invitationStatus !== 'Activated';
                  const canCancel =
                    Boolean(row.invitationId) &&
                    (row.invitationStatus === 'Sent' || row.invitationStatus === 'Expired');
                  return (
                    <tr key={`${row.category}-${row.userId}`} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-semibold text-[#0F1E36]">{row.fullName}</p>
                        <p className="text-[11px] font-mono text-royal-800">
                          {row.accountId} · {row.accountStatus}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {row.email || <span className="text-slate-400">No email recorded</span>}
                        {row.deliveryStatus === 'not_configured' && row.invitationId && (
                          <p className="text-[10px] text-amber-700">Email pending provider setup</p>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`font-semibold ${statusColor(row.invitationStatus)}`}>
                          {row.invitationStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {row.invitedAt ? formatDateTime(row.invitedAt) : '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={row.emailVerified ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                          {row.emailVerified ? 'Verified' : 'No'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canInvite && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleSend(row, row.invitationStatus !== 'Awaiting Invitation')
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold border border-royal-800 text-royal-800 rounded hover:bg-royal-50 disabled:opacity-50 cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              {row.invitationStatus === 'Awaiting Invitation' ? 'Send Invite' : 'Resend'}
                            </button>
                          )}
                          {canCancel && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleCancel(row)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium border border-rose-200 text-rose-700 bg-rose-50 rounded hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                            >
                              <Ban className="w-3 h-3" />
                              Cancel
                            </button>
                          )}
                          {row.email && row.hasPasswordSet && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAdminReset(row)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium border border-slate-300 text-slate-700 rounded hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                              title="Send password reset OTP (never reveals password)"
                            >
                              <KeyRound className="w-3 h-3" />
                              Reset Pw
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Invitation Activity Log */}
      {events.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h3 className="text-xs font-semibold text-[#0F1E36]">Recent Invitation &amp; Verification Activity</h3>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {events.slice(0, 10).map((evt) => (
              <div key={evt.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#0F1E36]">{evt.action}</span>{' '}
                  <span className="text-slate-600">— {evt.email} ({evt.accountId})</span>
                  <p className="text-[11px] text-slate-500">{evt.details}</p>
                </div>
                <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap">
                  {formatDateTime(evt.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
