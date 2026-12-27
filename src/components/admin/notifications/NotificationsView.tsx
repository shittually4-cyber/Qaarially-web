import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  CheckCheck,
  FileText,
  Info,
  Loader2,
  Mail,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import {
  NOTIFICATION_AUDIENCES,
  NOTIFICATION_CATEGORIES,
  type NotificationAudience,
  type NotificationCategory,
  type NotificationDeliveryLogEntry,
  type NotificationRecipientUser,
  type NotificationRecord,
  type NotificationTemplateRecord,
} from '../../../types/stage9';
import {
  createNotification,
  deleteNotification,
  fetchNotificationsOverview,
  publishNotificationNow,
  saveNotificationTemplate,
} from '../../../utils/stage9Api';
import { EmptyState } from '../../common/UiPrimitives';

type NotifTab = 'announcements' | 'templates' | 'logs';

export function NotificationsView() {
  const { adminAuthToken } = useCms();
  const { showToast } = useInstitute();

  const [tab, setTab] = useState<NotifTab>('announcements');
  const [loading, setLoading] = useState(true);
  const [emailStatus, setEmailStatus] = useState<{
    configured: boolean;
    provider: 'resend' | 'none';
    fromAddress: string;
    setupHint: string | null;
  } | null>(null);
  const [templates, setTemplates] = useState<NotificationTemplateRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [deliveryLogs, setDeliveryLogs] = useState<NotificationDeliveryLogEntry[]>([]);
  const [recipients, setRecipients] = useState<NotificationRecipientUser[]>([]);
  const [summary, setSummary] = useState({
    totalSent: 0,
    scheduledCount: 0,
    draftCount: 0,
    totalReadReceipts: 0,
  });

  // Composer state
  const [form, setForm] = useState({
    title: '',
    category: 'General Announcement' as NotificationCategory,
    audience: 'All' as NotificationAudience,
    targetUserIds: [] as string[],
    message: '',
    scheduledFor: '',
    sendEmail: false,
  });
  const [submitting, setSubmitting] = useState(false);

  // Template modal
  const [tplForm, setTplForm] = useState({
    id: '',
    name: '',
    category: 'General Announcement' as NotificationCategory,
    subject: '',
    body: '',
  });
  const [savingTpl, setSavingTpl] = useState(false);

  // Read receipts modal
  const [receiptTarget, setReceiptTarget] = useState<NotificationRecord | null>(null);

  const loadAll = useCallback(async () => {
    if (!adminAuthToken) return;
    setLoading(true);
    const res = await fetchNotificationsOverview(adminAuthToken);
    if (res.ok) {
      if (res.emailStatus) setEmailStatus(res.emailStatus);
      setTemplates(res.templates);
      setNotifications(res.notifications);
      setDeliveryLogs(res.deliveryLogs);
      setRecipients(res.recipientDirectory);
      if (res.summary) setSummary(res.summary);
    } else {
      showToast(res.error || 'Could not load notifications.');
    }
    setLoading(false);
  }, [adminAuthToken, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleApplyTemplate = (tpl: NotificationTemplateRecord) => {
    setForm((prev) => ({
      ...prev,
      title: tpl.subject,
      category: tpl.category,
      message: tpl.body,
    }));
    setTab('announcements');
    showToast(`Applied template: ${tpl.name}`);
  };

  const handleToggleRecipient = (userId: string) => {
    setForm((prev) => ({
      ...prev,
      targetUserIds: prev.targetUserIds.includes(userId)
        ? prev.targetUserIds.filter((id) => id !== userId)
        : [...prev.targetUserIds, userId],
    }));
  };

  const handleSubmitNotification = async (saveAsDraft: boolean) => {
    if (!adminAuthToken) return;
    if (!form.title.trim() || !form.message.trim()) {
      showToast('Enter both a title and a message.');
      return;
    }
    if (form.audience === 'Specific Users' && form.targetUserIds.length === 0) {
      showToast('Select at least one recipient.');
      return;
    }
    setSubmitting(true);
    const res = await createNotification(adminAuthToken, {
      title: form.title.trim(),
      category: form.category,
      message: form.message.trim(),
      audience: form.audience,
      targetUserIds: form.targetUserIds,
      saveAsDraft,
      scheduledFor: !saveAsDraft && form.scheduledFor ? form.scheduledFor : null,
      sendEmail: form.sendEmail,
    });
    setSubmitting(false);
    if (!res.ok) {
      showToast(res.data?.error || 'Could not save announcement.');
      return;
    }
    setForm({
      title: '',
      category: 'General Announcement',
      audience: 'All',
      targetUserIds: [],
      message: '',
      scheduledFor: '',
      sendEmail: false,
    });
    showToast(
      saveAsDraft
        ? 'Draft saved.'
        : form.scheduledFor
        ? 'Announcement scheduled.'
        : 'Announcement published to targeted portals.'
    );
    await loadAll();
  };

  const handlePublishNow = async (id: string) => {
    if (!adminAuthToken) return;
    const res = await publishNotificationNow(adminAuthToken, id);
    if (!res.ok) {
      showToast(res.data?.error || 'Unable to publish announcement.');
      return;
    }
    showToast('Announcement published.');
    await loadAll();
  };

  const handleDelete = async (id: string) => {
    if (!adminAuthToken) return;
    const res = await deleteNotification(adminAuthToken, id);
    if (!res.ok) {
      showToast(res.data?.error || 'Unable to delete announcement.');
      return;
    }
    showToast('Announcement removed.');
    await loadAll();
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken) return;
    setSavingTpl(true);
    const res = await saveNotificationTemplate(adminAuthToken, {
      id: tplForm.id || undefined,
      name: tplForm.name.trim(),
      category: tplForm.category,
      subject: tplForm.subject.trim(),
      body: tplForm.body.trim(),
    });
    setSavingTpl(false);
    if (!res.ok) {
      showToast(res.data?.error || 'Unable to save template.');
      return;
    }
    setTplForm({ id: '', name: '', category: 'General Announcement', subject: '', body: '' });
    showToast('Template saved.');
    await loadAll();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-200 pb-5 space-y-1">
        <p className="text-xs font-medium text-gold-700">Stage 9 · Institutional Communications</p>
        <h1 className="font-serif text-3xl font-semibold text-[#0F1E36] tracking-tight">
          Notifications and Announcements
        </h1>
        <p className="text-xs text-slate-600">
          Publish targeted announcements to Students, Parents/Guardians, and Tutors with reusable templates, optional scheduling, read-receipt tracking, and honest email delivery logs.
        </p>
      </div>

      {/* Honest Email Provider Status */}
      {emailStatus && (
        <div
          className={`flex items-start gap-2.5 p-3.5 rounded-lg border text-xs ${
            emailStatus.configured
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              : 'bg-gold-50/80 border-gold-200 text-[#0F1E36]'
          }`}
        >
          <Info className={`w-4 h-4 shrink-0 mt-0.5 ${emailStatus.configured ? 'text-emerald-700' : 'text-gold-700'}`} />
          <p className="leading-relaxed">
            <strong>Email Delivery ({emailStatus.configured ? 'Resend Active' : 'Not Configured'}):</strong>{' '}
            {emailStatus.configured
              ? `Sending via Resend from ${emailStatus.fromAddress}.`
              : emailStatus.setupHint}{' '}
            In-portal announcements work immediately regardless of email provider setup.
          </p>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Published', value: summary.totalSent, accent: 'text-emerald-800' },
          { label: 'Scheduled', value: summary.scheduledCount, accent: 'text-royal-800' },
          { label: 'Drafts', value: summary.draftCount, accent: 'text-slate-700' },
          { label: 'Read Receipts', value: summary.totalReadReceipts, accent: 'text-gold-700' },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className={`text-2xl font-bold tabular-nums ${card.accent}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <nav className="flex flex-wrap gap-1 border-b border-slate-200">
        {[
          { id: 'announcements' as const, label: `Announcements (${notifications.length})`, icon: Bell },
          { id: 'templates' as const, label: `Templates (${templates.length})`, icon: FileText },
          { id: 'logs' as const, label: `Delivery Logs (${deliveryLogs.length})`, icon: Mail },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 cursor-pointer ${
                active
                  ? 'border-royal-900 text-royal-900 bg-white'
                  : 'border-transparent text-slate-600 hover:text-[#0F1E36]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </nav>

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
          Loading notifications...
        </div>
      ) : (
        <>
          {tab === 'announcements' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 text-xs">
              {/* Composer */}
              <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4 self-start">
                <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Compose Announcement</h2>

                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Title / Subject *</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="e.g. Updated Weekend Recitation Schedule"
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Category</label>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, category: e.target.value as NotificationCategory }))
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                    >
                      {NOTIFICATION_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Target Audience</label>
                    <select
                      value={form.audience}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          audience: e.target.value as NotificationAudience,
                          targetUserIds: [],
                        }))
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                    >
                      {NOTIFICATION_AUDIENCES.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {form.audience === 'Specific Users' && (
                  <div className="space-y-1.5">
                    <label className="font-medium text-slate-700">
                      Select Active Recipients ({form.targetUserIds.length} selected)
                    </label>
                    {recipients.length === 0 ? (
                      <p className="text-[11px] text-slate-500">No active portal accounts exist yet.</p>
                    ) : (
                      <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-md divide-y divide-slate-100">
                        {recipients.map((r) => (
                          <label
                            key={r.id}
                            className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={form.targetUserIds.includes(r.id)}
                              onChange={() => handleToggleRecipient(r.id)}
                            />
                            <span className="font-medium text-[#0F1E36]">{r.fullName}</span>
                            <span className="text-[10px] text-slate-500 capitalize">
                              ({r.role.slice(0, -1)} · {r.accountId})
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Message *</label>
                  <textarea
                    rows={5}
                    value={form.message}
                    onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                    placeholder="Write the official notice clearly..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Schedule Publication (optional)</label>
                  <input
                    type="datetime-local"
                    value={form.scheduledFor}
                    onChange={(e) => setForm((f) => ({ ...f, scheduledFor: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>

                <label className="flex items-start gap-2 text-[11px] text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.sendEmail}
                    onChange={(e) => setForm((f) => ({ ...f, sendEmail: e.target.checked }))}
                    className="mt-0.5"
                  />
                  <span>
                    Also attempt email delivery via Resend to active recipients (logs{' '}
                    <span className="font-mono">not_configured</span> honestly if API key is unset).
                  </span>
                </label>

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSubmitNotification(true)}
                    className="px-3.5 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSubmitNotification(false)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submitting
                      ? 'Saving...'
                      : form.scheduledFor
                      ? 'Schedule Notice'
                      : 'Publish Notice'}
                  </button>
                </div>
              </section>

              {/* History List */}
              <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
                  <h2 className="font-semibold text-[#0F1E36]">Announcement History</h2>
                </div>
                {notifications.length === 0 ? (
                  <div className="p-8">
                    <EmptyState
                      title="No announcements created yet"
                      description="Use the composer or apply a reusable template to publish your first announcement."
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {notifications.map((n) => (
                      <div key={n.id} className="p-5 space-y-2.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <p className="font-mono text-[10px] text-royal-800">
                              {n.referenceCode} · {n.category}
                            </p>
                            <h3 className="text-sm font-semibold text-[#0F1E36]">{n.title}</h3>
                            <p className="text-[11px] text-slate-500">
                              Audience: {n.targetRoleSummary}
                              {n.status === 'Scheduled' && n.scheduledFor
                                ? ` · Scheduled for ${new Date(n.scheduledFor).toLocaleString('en-GB')}`
                                : ''}
                            </p>
                          </div>
                          <span
                            className={`text-[11px] font-semibold ${
                              n.status === 'Sent'
                                ? 'text-emerald-800'
                                : n.status === 'Scheduled'
                                ? 'text-royal-800'
                                : 'text-slate-500'
                            }`}
                          >
                            {n.status}
                          </span>
                        </div>
                        <p className="text-slate-700 leading-relaxed whitespace-pre-line">{n.message}</p>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
                          <div className="flex items-center gap-3 text-slate-500">
                            <button
                              type="button"
                              onClick={() => setReceiptTarget(n)}
                              className="inline-flex items-center gap-1 text-royal-800 font-medium hover:underline cursor-pointer"
                            >
                              <CheckCheck className="w-3.5 h-3.5" />
                              {n.readReceipts.length} read receipt{n.readReceipts.length === 1 ? '' : 's'}
                            </button>
                            {n.sendEmail && n.emailSummary.attempted > 0 && (
                              <span>
                                Email: {n.emailSummary.sent} sent · {n.emailSummary.notConfigured} unconfigured ·{' '}
                                {n.emailSummary.failed} failed
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            {n.status !== 'Sent' && (
                              <button
                                type="button"
                                onClick={() => handlePublishNow(n.id)}
                                className="font-semibold text-emerald-800 hover:underline cursor-pointer"
                              >
                                Publish Now
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDelete(n.id)}
                              className="text-rose-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'templates' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
              <div className="lg:col-span-7 space-y-3">
                {templates.map((tpl) => (
                  <div key={tpl.id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-gold-700">
                          {tpl.category}
                        </p>
                        <h3 className="text-sm font-semibold text-[#0F1E36]">{tpl.name}</h3>
                        <p className="text-[11px] text-slate-600 mt-0.5">Subject: {tpl.subject}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleApplyTemplate(tpl)}
                        className="px-3 py-1.5 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer shrink-0"
                      >
                        Use Template
                      </button>
                    </div>
                    <p className="text-slate-600 leading-relaxed">{tpl.body}</p>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSaveTemplate}
                className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3 self-start"
              >
                <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Add Custom Template</h2>
                <input
                  type="text"
                  required
                  value={tplForm.name}
                  onChange={(e) => setTplForm((t) => ({ ...t, name: e.target.value }))}
                  placeholder="Template name *"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
                <select
                  value={tplForm.category}
                  onChange={(e) =>
                    setTplForm((t) => ({ ...t, category: e.target.value as NotificationCategory }))
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  {NOTIFICATION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={tplForm.subject}
                  onChange={(e) => setTplForm((t) => ({ ...t, subject: e.target.value }))}
                  placeholder="Default subject line *"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
                <textarea
                  rows={4}
                  required
                  value={tplForm.body}
                  onChange={(e) => setTplForm((t) => ({ ...t, body: e.target.value }))}
                  placeholder="Template message body *"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
                <button
                  type="submit"
                  disabled={savingTpl}
                  className="px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                >
                  {savingTpl ? 'Saving...' : 'Save Template'}
                </button>
              </form>
            </div>
          )}

          {tab === 'logs' && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden text-xs">
              <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
                <h2 className="font-semibold text-[#0F1E36]">Delivery Logs</h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Honest portal and email dispatch statuses recorded per recipient
                </p>
              </div>
              {deliveryLogs.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    title="No delivery logs yet"
                    description="Dispatch logs appear here when announcements are published to active portal recipients."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                        <th className="py-2.5 px-4 font-semibold">Announcement</th>
                        <th className="py-2.5 px-4 font-semibold">Recipient</th>
                        <th className="py-2.5 px-4 font-semibold">Channel</th>
                        <th className="py-2.5 px-4 font-semibold">Status</th>
                        <th className="py-2.5 px-4 font-semibold">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {deliveryLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                            {new Date(log.timestamp).toLocaleString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-[#0F1E36]">{log.notificationTitle}</td>
                          <td className="py-2.5 px-4 text-slate-600">
                            {log.recipientName} <span className="text-[10px] text-slate-400">({log.recipientEmail})</span>
                          </td>
                          <td className="py-2.5 px-4 uppercase font-mono text-[10px]">{log.channel}</td>
                          <td
                            className={`py-2.5 px-4 font-semibold whitespace-nowrap ${
                              log.status === 'delivered'
                                ? 'text-emerald-800'
                                : log.status === 'not_configured'
                                ? 'text-gold-700'
                                : 'text-rose-800'
                            }`}
                          >
                            {log.status}
                          </td>
                          <td className="py-2.5 px-4 text-slate-500 max-w-xs truncate">{log.error || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Read Receipts Modal */}
      {receiptTarget && (
        <div className="fixed inset-0 z-50 bg-[#0A1B38]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Read Receipts</h2>
                <p className="text-[11px] text-slate-500">{receiptTarget.title}</p>
              </div>
              <button type="button" onClick={() => setReceiptTarget(null)} className="text-slate-500 hover:text-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 max-h-80 overflow-y-auto text-xs">
              {receiptTarget.readReceipts.length === 0 ? (
                <p className="text-slate-500 text-center py-6">
                  No recipients have marked this announcement as read yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {receiptTarget.readReceipts.map((r) => (
                    <li key={r.userId} className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#0F1E36]">{r.fullName}</p>
                        <p className="text-[10px] font-mono text-slate-500 capitalize">
                          {r.role.slice(0, -1)} · {r.accountId}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-emerald-800">
                        {new Date(r.readAt).toLocaleString('en-GB')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
