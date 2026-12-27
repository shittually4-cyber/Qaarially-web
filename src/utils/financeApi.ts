import type {
  AdjustmentType,
  EnrichedFeeRecord,
  EnrichedTransactionRecord,
  FinanceAuditLogEntry,
  FinanceDirectoryCourse,
  FinanceDirectorySemester,
  FinanceDirectoryStudent,
  FinanceOverviewMetrics,
  FinanceReceipt,
  FinanceReportData,
  FinanceSettings,
  OnlinePaymentProviderStatus,
  SubscriptionType,
  TransactionStatus,
} from '../types/finance';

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

export async function fetchFinanceDirectory(token: string): Promise<{
  ok: boolean;
  settings?: FinanceSettings;
  onlineProvider?: OnlinePaymentProviderStatus;
  students: FinanceDirectoryStudent[];
  courses: FinanceDirectoryCourse[];
  semesters: FinanceDirectorySemester[];
  error?: string;
}> {
  const res = await reqJson('/api/admin/finance/directory', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    return { ok: false, students: [], courses: [], semesters: [], error: res.data.error };
  }
  return {
    ok: true,
    settings: res.data.settings,
    onlineProvider: res.data.onlineProvider,
    students: res.data.students || [],
    courses: res.data.courses || [],
    semesters: res.data.semesters || [],
  };
}

export async function fetchFinanceOverview(
  token: string,
  params?: { dateFrom?: string; dateTo?: string; semesterId?: string }
): Promise<{
  ok: boolean;
  settings?: FinanceSettings;
  onlineProvider?: OnlinePaymentProviderStatus;
  metrics?: FinanceOverviewMetrics;
  recentTransactions: EnrichedTransactionRecord[];
  error?: string;
}> {
  const qs = new URLSearchParams();
  if (params?.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params?.dateTo) qs.set('dateTo', params.dateTo);
  if (params?.semesterId) qs.set('semesterId', params.semesterId);
  const res = await reqJson(`/api/admin/finance/overview${qs.toString() ? `?${qs}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    return { ok: false, recentTransactions: [], error: res.data.error || 'Unable to load financial overview.' };
  }
  return {
    ok: true,
    settings: res.data.settings,
    onlineProvider: res.data.onlineProvider,
    metrics: res.data.metrics,
    recentTransactions: res.data.recentTransactions || [],
  };
}

export function updateFinanceSettings(
  token: string,
  payload: Partial<FinanceSettings>
) {
  return reqJson('/api/admin/finance/settings', {
    method: 'PATCH',
    headers: jsonHeaders(token),
    body: JSON.stringify(payload),
  });
}

export async function fetchFinanceFees(
  token: string,
  params?: {
    search?: string;
    status?: string;
    subscriptionType?: string;
    studentId?: string;
    outstandingOnly?: boolean;
  }
): Promise<{
  ok: boolean;
  currency: string;
  items: EnrichedFeeRecord[];
  error?: string;
}> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.status) qs.set('status', params.status);
  if (params?.subscriptionType) qs.set('subscriptionType', params.subscriptionType);
  if (params?.studentId) qs.set('studentId', params.studentId);
  if (params?.outstandingOnly) qs.set('outstandingOnly', 'true');

  const res = await reqJson(`/api/admin/finance/fees${qs.toString() ? `?${qs}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return { ok: false, currency: 'NGN', items: [], error: res.data.error };
  return { ok: true, currency: res.data.currency || 'NGN', items: res.data.items || [] };
}

export function createStudentFee(
  token: string,
  payload: {
    studentId: string;
    courseId: string;
    semesterId?: string | null;
    subscriptionType: SubscriptionType;
    billingPeriod: string;
    amountPayable: number;
    currency?: string;
    dueDate: string;
    notes?: string;
  }
) {
  return reqJson('/api/admin/finance/fees', {
    method: 'POST',
    headers: jsonHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function updateStudentFee(
  token: string,
  feeId: string,
  payload: Partial<{
    subscriptionType: SubscriptionType;
    billingPeriod: string;
    dueDate: string;
    amountPayable: number;
    notes: string;
    cancel: boolean;
    restore: boolean;
    reason: string;
  }>
) {
  return reqJson(`/api/admin/finance/fees/${encodeURIComponent(feeId)}`, {
    method: 'PATCH',
    headers: jsonHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function recordFeeAdjustment(
  token: string,
  feeId: string,
  payload: {
    type: AdjustmentType;
    amount: number;
    reason: string;
  }
) {
  return reqJson(`/api/admin/finance/fees/${encodeURIComponent(feeId)}/adjustments`, {
    method: 'POST',
    headers: jsonHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function fetchStudentFinanceHistory(token: string, studentId: string) {
  return reqJson(`/api/admin/finance/students/${encodeURIComponent(studentId)}/history`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function fetchFinanceTransactions(
  token: string,
  params?: {
    search?: string;
    status?: string;
    method?: string;
    dateFrom?: string;
    dateTo?: string;
    studentId?: string;
  }
): Promise<{
  ok: boolean;
  currency: string;
  items: EnrichedTransactionRecord[];
  error?: string;
}> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.status) qs.set('status', params.status);
  if (params?.method) qs.set('method', params.method);
  if (params?.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params?.dateTo) qs.set('dateTo', params.dateTo);
  if (params?.studentId) qs.set('studentId', params.studentId);

  const res = await reqJson(`/api/admin/finance/transactions${qs.toString() ? `?${qs}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return { ok: false, currency: 'NGN', items: [], error: res.data.error };
  return { ok: true, currency: res.data.currency || 'NGN', items: res.data.items || [] };
}

export function recordPaymentTransaction(
  token: string,
  payload: {
    feeId: string;
    amount: number;
    paymentDate: string;
    paymentMethod: string;
    externalReference?: string;
    idempotencyKey: string;
    description?: string;
    status: 'Confirmed' | 'Pending Verification';
    notes?: string;
  }
) {
  return reqJson('/api/admin/finance/transactions', {
    method: 'POST',
    headers: jsonHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function updateTransactionStatus(
  token: string,
  transactionId: string,
  payload: { status: TransactionStatus; reason?: string }
) {
  return reqJson(`/api/admin/finance/transactions/${encodeURIComponent(transactionId)}/status`, {
    method: 'PATCH',
    headers: jsonHeaders(token),
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminReceipt(
  token: string,
  transactionId: string
): Promise<{ ok: boolean; receipt?: FinanceReceipt; error?: string }> {
  const res = await reqJson(`/api/admin/finance/receipts/${encodeURIComponent(transactionId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return { ok: false, error: res.data.error || 'Unable to load receipt.' };
  return { ok: true, receipt: res.data.receipt };
}

export async function fetchFinanceReport(
  token: string,
  params?: {
    dateFrom?: string;
    dateTo?: string;
    studentId?: string;
    subscriptionType?: string;
    status?: string;
  }
): Promise<{ ok: boolean; report?: FinanceReportData; error?: string }> {
  const qs = new URLSearchParams();
  if (params?.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params?.dateTo) qs.set('dateTo', params.dateTo);
  if (params?.studentId) qs.set('studentId', params.studentId);
  if (params?.subscriptionType) qs.set('subscriptionType', params.subscriptionType);
  if (params?.status) qs.set('status', params.status);

  const res = await reqJson(`/api/admin/finance/reports${qs.toString() ? `?${qs}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return { ok: false, error: res.data.error || 'Unable to generate report.' };
  return { ok: true, report: res.data as FinanceReportData };
}

export async function downloadFinanceCsv(
  token: string,
  type: 'transactions' | 'fees' | 'outstanding'
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(`/api/admin/finance/export.csv?type=${encodeURIComponent(type)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    return { ok: false, error: 'Failed to export CSV file.' };
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `qai-${type}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { ok: true };
}

export async function fetchFinanceAuditLogs(token: string): Promise<{
  ok: boolean;
  items: FinanceAuditLogEntry[];
}> {
  const res = await reqJson('/api/admin/finance/audit-logs', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return { ok: false, items: [] };
  return { ok: true, items: res.data.items || [] };
}

// --- PORTAL USER FINANCE ENDPOINTS (STUDENT / AUTHORISED PARENT ONLY) ---
export function fetchMyStudentFinance(portalToken: string) {
  return reqJson('/api/finance/me', {
    headers: { Authorization: `Bearer ${portalToken}` },
  });
}

export function fetchParentChildFinance(portalToken: string, studentId: string) {
  return reqJson(`/api/finance/children/${encodeURIComponent(studentId)}`, {
    headers: { Authorization: `Bearer ${portalToken}` },
  });
}

export async function fetchPortalReceipt(
  portalToken: string,
  transactionId: string
): Promise<{ ok: boolean; receipt?: FinanceReceipt; error?: string }> {
  const res = await reqJson(`/api/finance/receipts/${encodeURIComponent(transactionId)}`, {
    headers: { Authorization: `Bearer ${portalToken}` },
  });
  if (!res.ok) return { ok: false, error: res.data.error || 'Unable to load receipt.' };
  return { ok: true, receipt: res.data.receipt };
}
