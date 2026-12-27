import type {
  InstitutionalAnalyticsReport,
  NotificationAudience,
  NotificationCategory,
  NotificationDeliveryLogEntry,
  NotificationRecipientUser,
  NotificationRecord,
  NotificationTemplateRecord,
  PortalNotificationItem,
} from '../types/stage9';

function jsonHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function reqJson(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && Boolean(data.ok), status: res.status, data };
}

// --- REPORTS & ANALYTICS ---
export async function fetchAnalyticsReport(
  token: string,
  params?: { dateFrom?: string; dateTo?: string }
): Promise<{ ok: boolean; report?: InstitutionalAnalyticsReport; error?: string }> {
  const qs = new URLSearchParams();
  if (params?.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params?.dateTo) qs.set('dateTo', params.dateTo);
  const res = await reqJson(`/api/admin/reports/analytics${qs.toString() ? `?${qs}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return { ok: false, error: res.data.error || 'Unable to load analytics.' };
  return { ok: true, report: res.data.report };
}

export async function downloadAnalyticsCsv(
  token: string,
  section: 'courses' | 'tutors' | 'attendance',
  params?: { dateFrom?: string; dateTo?: string }
): Promise<{ ok: boolean; error?: string }> {
  const qs = new URLSearchParams({ section });
  if (params?.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params?.dateTo) qs.set('dateTo', params.dateTo);
  const res = await fetch(`/api/admin/reports/export.csv?${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return { ok: false, error: 'Failed to export analytics CSV.' };
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `qai-analytics-${section}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { ok: true };
}

// --- NOTIFICATIONS (ADMIN) ---
export async function fetchNotificationsOverview(token: string): Promise<{
  ok: boolean;
  emailStatus?: {
    configured: boolean;
    provider: 'resend' | 'none';
    fromAddress: string;
    setupHint: string | null;
  };
  templates: NotificationTemplateRecord[];
  notifications: NotificationRecord[];
  deliveryLogs: NotificationDeliveryLogEntry[];
  recipientDirectory: NotificationRecipientUser[];
  summary?: {
    totalSent: number;
    scheduledCount: number;
    draftCount: number;
    totalReadReceipts: number;
  };
  error?: string;
}> {
  const res = await reqJson('/api/admin/notifications/overview', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    return {
      ok: false,
      templates: [],
      notifications: [],
      deliveryLogs: [],
      recipientDirectory: [],
      error: res.data.error || 'Unable to load notifications.',
    };
  }
  return {
    ok: true,
    emailStatus: res.data.emailStatus,
    templates: res.data.templates || [],
    notifications: res.data.notifications || [],
    deliveryLogs: res.data.deliveryLogs || [],
    recipientDirectory: res.data.recipientDirectory || [],
    summary: res.data.summary,
  };
}

export function createNotification(
  token: string,
  payload: {
    title: string;
    category: NotificationCategory;
    message: string;
    audience: NotificationAudience;
    targetUserIds?: string[];
    saveAsDraft?: boolean;
    scheduledFor?: string | null;
    sendEmail?: boolean;
  }
) {
  return reqJson('/api/admin/notifications', {
    method: 'POST',
    headers: jsonHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function saveNotificationTemplate(
  token: string,
  payload: { id?: string; name: string; category: NotificationCategory; subject: string; body: string }
) {
  return reqJson('/api/admin/notifications/templates', {
    method: 'POST',
    headers: jsonHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function publishNotificationNow(token: string, id: string) {
  return reqJson(`/api/admin/notifications/${encodeURIComponent(id)}/publish`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function deleteNotification(token: string, id: string) {
  return reqJson(`/api/admin/notifications/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

// --- PORTAL NOTIFICATIONS (STUDENT / PARENT / TUTOR) ---
export async function fetchPortalNotifications(portalToken: string): Promise<{
  ok: boolean;
  unreadCount: number;
  items: PortalNotificationItem[];
}> {
  const res = await reqJson('/api/notifications/me', {
    headers: { Authorization: `Bearer ${portalToken}` },
  });
  if (!res.ok) return { ok: false, unreadCount: 0, items: [] };
  return {
    ok: true,
    unreadCount: Number(res.data.unreadCount || 0),
    items: res.data.items || [],
  };
}

export function markPortalNotificationRead(portalToken: string, id: string) {
  return reqJson(`/api/notifications/me/${encodeURIComponent(id)}/read`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${portalToken}` },
  });
}
