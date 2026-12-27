import type {
  BackupMetadata,
  ExtendedAttendanceReportData,
  ExtendedStudentReportRow,
  InstitutionalSettingsData,
  SupabaseStatusInfo,
  SystemConfigStatus,
  UnifiedAuditLogItem,
} from '../types/stage10And11';

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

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

export async function fetchExtendedStudentReports(
  token: string,
  params?: { search?: string; courseId?: string; tutorId?: string; sessionId?: string; semesterId?: string }
): Promise<{
  ok: boolean;
  students: ExtendedStudentReportRow[];
  filters?: {
    courses: Array<{ id: string; title: string; code: string }>;
    tutors: Array<{ id: string; fullName: string; accountId: string }>;
    sessions: Array<{ id: string; name: string }>;
    semesters: Array<{ id: string; name: string }>;
  };
}> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.courseId) qs.set('courseId', params.courseId);
  if (params?.tutorId) qs.set('tutorId', params.tutorId);
  if (params?.sessionId) qs.set('sessionId', params.sessionId);
  if (params?.semesterId) qs.set('semesterId', params.semesterId);
  const res = await reqJson(`/api/admin/reports/extended/students${qs.toString() ? `?${qs}` : ''}`, {
    headers: authHeaders(token),
  });
  if (!res.ok) return { ok: false, students: [] };
  return { ok: true, students: res.data.students || [], filters: res.data.filters };
}

export async function fetchExtendedAttendanceReport(
  token: string,
  params?: { dateFrom?: string; dateTo?: string; studentId?: string; tutorId?: string; courseId?: string; classId?: string }
): Promise<{ ok: boolean; report?: ExtendedAttendanceReportData }> {
  const qs = new URLSearchParams();
  if (params?.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params?.dateTo) qs.set('dateTo', params.dateTo);
  if (params?.studentId) qs.set('studentId', params.studentId);
  if (params?.tutorId) qs.set('tutorId', params.tutorId);
  if (params?.courseId) qs.set('courseId', params.courseId);
  if (params?.classId) qs.set('classId', params.classId);
  const res = await reqJson(`/api/admin/reports/extended/attendance${qs.toString() ? `?${qs}` : ''}`, {
    headers: authHeaders(token),
  });
  if (!res.ok) return { ok: false };
  return { ok: true, report: { summary: res.data.summary, records: res.data.records || [], filters: res.data.filters } };
}

export function fetchExtendedAdmissionsReport(
  token: string,
  params?: { dateFrom?: string; dateTo?: string; status?: string; course?: string; classMode?: string }
) {
  const qs = new URLSearchParams();
  if (params?.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params?.dateTo) qs.set('dateTo', params.dateTo);
  if (params?.status) qs.set('status', params.status);
  if (params?.course) qs.set('course', params.course);
  if (params?.classMode) qs.set('classMode', params.classMode);
  return reqJson(`/api/admin/reports/extended/admissions${qs.toString() ? `?${qs}` : ''}`, {
    headers: authHeaders(token),
  });
}

export async function fetchExtendedIndicators(token: string): Promise<{
  ok: boolean;
  indicators?: {
    totalRegisteredStudents: number;
    activeStudents: number;
    inactiveStudents: number;
    totalTutors: number;
    totalParents: number;
    pendingAdmissions: number;
    activeCourses: number;
    totalAttendanceRecords: number;
    hifzTrackingConnected: boolean;
    assessmentsConnected: boolean;
    financeCurrency: string;
    confirmedRevenueCount: number;
  };
}> {
  const res = await reqJson('/api/admin/reports/extended/indicators', {
    headers: authHeaders(token),
  });
  if (!res.ok) return { ok: false };
  return { ok: true, indicators: res.data.indicators };
}

export async function fetchAuditLogsPage(
  token: string,
  params: {
    search?: string;
    actor?: string;
    module?: string;
    action?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    pageSize?: number;
  }
): Promise<{
  ok: boolean;
  page: number;
  total: number;
  totalPages: number;
  actors: string[];
  modules: string[];
  items: UnifiedAuditLogItem[];
}> {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.actor) qs.set('actor', params.actor);
  if (params.module) qs.set('module', params.module);
  if (params.action) qs.set('action', params.action);
  if (params.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params.dateTo) qs.set('dateTo', params.dateTo);
  qs.set('page', String(params.page || 1));
  qs.set('pageSize', String(params.pageSize || 25));

  const res = await reqJson(`/api/admin/audit-logs?${qs}`, { headers: authHeaders(token) });
  if (!res.ok) {
    return { ok: false, page: 1, total: 0, totalPages: 1, actors: [], modules: [], items: [] };
  }
  return {
    ok: true,
    page: res.data.page || 1,
    total: res.data.total || 0,
    totalPages: res.data.totalPages || 1,
    actors: res.data.actors || [],
    modules: res.data.modules || [],
    items: res.data.items || [],
  };
}

export async function downloadAuditLogsCsv(token: string): Promise<{ ok: boolean }> {
  const res = await fetch('/api/admin/audit-logs/export.csv', { headers: authHeaders(token) });
  if (!res.ok) return { ok: false };
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `qai-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { ok: true };
}

export async function fetchInstitutionalSettings(token: string): Promise<{
  ok: boolean;
  settings?: InstitutionalSettingsData;
  systemConfig?: SystemConfigStatus;
  error?: string;
}> {
  const res = await reqJson('/api/admin/settings', { headers: authHeaders(token) });
  if (!res.ok) return { ok: false, error: res.data.error || 'Unable to load settings.' };
  return { ok: true, settings: res.data.settings, systemConfig: res.data.systemConfig };
}

export function updateInstitutionalSettingsSection(
  token: string,
  section: 'profile' | 'academic' | 'notifications' | 'finance' | 'website',
  payload: Record<string, unknown>
) {
  return reqJson(`/api/admin/settings/${encodeURIComponent(section)}`, {
    method: 'PATCH',
    headers: jsonHeaders(token),
    body: JSON.stringify(payload),
  });
}

export async function createBackupSnapshot(
  token: string
): Promise<{ ok: boolean; backup?: BackupMetadata; error?: string }> {
  const res = await reqJson('/api/admin/settings/backups', {
    method: 'POST',
    headers: authHeaders(token),
  });
  if (!res.ok) return { ok: false, error: res.data.error || 'Backup creation failed.' };
  return { ok: true, backup: res.data.backup };
}

export async function downloadBackupFile(token: string, fileName: string): Promise<{ ok: boolean }> {
  const res = await fetch(`/api/admin/settings/backups/${encodeURIComponent(fileName)}`, {
    headers: authHeaders(token),
  });
  if (!res.ok) return { ok: false };
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { ok: true };
}

export async function testSupabaseBackendConnection(
  token: string
): Promise<{ ok: boolean; supabaseService?: SupabaseStatusInfo; error?: string }> {
  const res = await reqJson('/api/admin/settings/supabase', {
    headers: authHeaders(token),
  });
  if (!res.ok) return { ok: false, error: res.data.error || 'Could not check Supabase status.' };
  return { ok: true, supabaseService: res.data.supabaseService };
}

export async function downloadSupabaseSchemaSql(token: string): Promise<{ ok: boolean }> {
  const res = await fetch('/api/admin/settings/supabase/schema.sql', {
    headers: authHeaders(token),
  });
  if (!res.ok) return { ok: false };
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'qaari-ally-supabase-schema.sql';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { ok: true };
}
