import type {
  AdmissionApplicationRecord,
  AdmissionStatus,
  AdmissionSupportingDocUpload,
  AdmissionsSummary,
} from '../types/admissions';

function authHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function submitPublicAdmission(payload: {
  fullName: string;
  dateOfBirth: string;
  gender: string;
  nationality: string;
  country: string;
  stateAndCity: string;
  residentialAddress: string;
  email: string;
  phone: string;
  whatsapp: string;
  previousQuranExperience: string;
  currentReadingAbility: string;
  currentMemorizationLevel: string;
  previousIslamicEducation: string;
  otherEducationalExperience: string;
  selectedCourseIds: string[];
  selectedCourseTitles: string[];
  learningGoals: string;
  classFormat: string;
  classMode: string;
  preferredDays: string[];
  preferredTimes: string;
  additionalInfo: string;
  sponsorship: {
    hasSponsor: boolean;
    sponsorType?: string;
    sponsorName?: string;
    sponsorRelationship?: string;
    sponsorEmail?: string;
    sponsorPhone?: string;
    billingPreference?: string;
  };
  supportingDocs?: AdmissionSupportingDocUpload[];
}) {
  const res = await fetch('/api/admissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data.ok, status: res.status, data };
}

export async function fetchAdmissionsSummary(token: string): Promise<{
  ok: boolean;
  summary?: AdmissionsSummary;
  error?: string;
}> {
  const res = await fetch('/api/admin/admissions/summary', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || 'Unable to load admissions summary.' };
  }
  return { ok: true, summary: data.summary };
}

export async function fetchAdmissionsList(
  token: string,
  filters?: { search?: string; status?: string; course?: string; dateFrom?: string; dateTo?: string }
): Promise<{
  ok: boolean;
  applications?: AdmissionApplicationRecord[];
  summary?: AdmissionsSummary;
  error?: string;
}> {
  const params = new URLSearchParams();
  if (filters?.search) params.set('search', filters.search);
  if (filters?.status && filters.status !== 'All') params.set('status', filters.status);
  if (filters?.course && filters.course !== 'All') params.set('course', filters.course);
  if (filters?.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters?.dateTo) params.set('dateTo', filters.dateTo);
  const qs = params.toString();

  const res = await fetch(`/api/admin/admissions${qs ? `?${qs}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || 'Unable to load admission applications.' };
  }
  return { ok: true, applications: data.applications, summary: data.summary };
}

export async function addAdmissionInternalNote(token: string, id: string, note: string) {
  const res = await fetch(`/api/admin/admissions/${encodeURIComponent(id)}/notes`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ note }),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data.ok, application: data.application as AdmissionApplicationRecord | undefined, error: data.error as string | undefined };
}

export async function updateAdmissionStatus(
  token: string,
  id: string,
  payload: {
    status: AdmissionStatus;
    reason?: string;
    rejectionReason?: string;
    applicantMessage?: string;
    notifyApplicant?: boolean;
  }
) {
  const res = await fetch(`/api/admin/admissions/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  return {
    ok: res.ok && data.ok,
    application: data.application as AdmissionApplicationRecord | undefined,
    summary: data.summary as AdmissionsSummary | undefined,
    emailDelivery: data.emailDelivery as { deliveryMode: string; delivered: boolean; error?: string } | null,
    error: data.error as string | undefined,
  };
}

export async function linkStudentToApplication(
  token: string,
  applicationId: string,
  studentAccountId: string
) {
  const res = await fetch(`/api/admin/admissions/${encodeURIComponent(applicationId)}/link-student`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ studentAccountId }),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data.ok, application: data.application as AdmissionApplicationRecord | undefined, error: data.error as string | undefined };
}

export async function downloadAdmissionsCsv(
  token: string,
  filters?: { status?: string; course?: string }
): Promise<{ ok: boolean; error?: string }> {
  const params = new URLSearchParams();
  if (filters?.status && filters.status !== 'All') params.set('status', filters.status);
  if (filters?.course && filters.course !== 'All') params.set('course', filters.course);
  const qs = params.toString();

  const res = await fetch(`/api/admin/admissions/export.csv${qs ? `?${qs}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    return { ok: false, error: 'Unable to export admissions CSV.' };
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'qaari-admissions-export.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { ok: true };
}

export async function downloadAdmissionDoc(
  token: string,
  applicationId: string,
  storedFileName: string,
  originalName: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(
    `/api/admin/admissions/${encodeURIComponent(applicationId)}/docs/${encodeURIComponent(storedFileName)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) {
    return { ok: false, error: 'Unable to download supporting document.' };
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = originalName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { ok: true };
}
