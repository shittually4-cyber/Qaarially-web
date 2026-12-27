import {
  AccountsSummary,
  LinkPermissions,
  ManagedAccountCategory,
  ManagedAccountStatus,
  ManagedParentRecord,
  ManagedStudentRecord,
  ManagedTutorRecord,
  StudentParentLinkRecord,
} from '../types/accounts';

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

async function apiFetch<T>(
  url: string,
  token: string | null,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  if (!token) {
    return { ok: false, error: 'Administrator authentication token missing. Please sign in again.' };
  }
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || json.ok === false) {
      return {
        ok: false,
        error: typeof json.error === 'string' ? json.error : `Request failed (${res.status}).`,
      };
    }
    return { ok: true, data: json as unknown as T };
  } catch {
    return { ok: false, error: 'Unable to communicate with the server. Please try again.' };
  }
}

export async function fetchAccountsSummary(token: string | null) {
  const res = await apiFetch<{ summary: AccountsSummary }>('/api/admin/accounts/summary', token);
  return res.ok && res.data ? { ok: true as const, summary: res.data.summary } : { ok: false as const, error: res.error };
}

export async function fetchStudents(token: string | null) {
  const res = await apiFetch<{ items: ManagedStudentRecord[] }>('/api/admin/accounts/students', token);
  return res.ok && res.data ? { ok: true as const, items: res.data.items } : { ok: false as const, error: res.error };
}

export async function createStudent(token: string | null, payload: Record<string, unknown>) {
  const res = await apiFetch<{ item: ManagedStudentRecord }>('/api/admin/accounts/students', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.ok && res.data ? { ok: true as const, item: res.data.item } : { ok: false as const, error: res.error };
}

export async function updateStudent(token: string | null, id: string, payload: Record<string, unknown>) {
  const res = await apiFetch<{ item: ManagedStudentRecord }>(`/api/admin/accounts/students/${encodeURIComponent(id)}`, token, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.ok && res.data ? { ok: true as const, item: res.data.item } : { ok: false as const, error: res.error };
}

export async function fetchParents(token: string | null) {
  const res = await apiFetch<{ items: ManagedParentRecord[] }>('/api/admin/accounts/parents', token);
  return res.ok && res.data ? { ok: true as const, items: res.data.items } : { ok: false as const, error: res.error };
}

export async function createParent(token: string | null, payload: Record<string, unknown>) {
  const res = await apiFetch<{ item: ManagedParentRecord }>('/api/admin/accounts/parents', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.ok && res.data ? { ok: true as const, item: res.data.item } : { ok: false as const, error: res.error };
}

export async function updateParent(token: string | null, id: string, payload: Record<string, unknown>) {
  const res = await apiFetch<{ item: ManagedParentRecord }>(`/api/admin/accounts/parents/${encodeURIComponent(id)}`, token, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.ok && res.data ? { ok: true as const, item: res.data.item } : { ok: false as const, error: res.error };
}

export async function fetchTutors(token: string | null) {
  const res = await apiFetch<{ items: ManagedTutorRecord[] }>('/api/admin/accounts/tutors', token);
  return res.ok && res.data ? { ok: true as const, items: res.data.items } : { ok: false as const, error: res.error };
}

export async function createTutor(token: string | null, payload: Record<string, unknown>) {
  const res = await apiFetch<{ item: ManagedTutorRecord }>('/api/admin/accounts/tutors', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.ok && res.data ? { ok: true as const, item: res.data.item } : { ok: false as const, error: res.error };
}

export async function updateTutor(token: string | null, id: string, payload: Record<string, unknown>) {
  const res = await apiFetch<{ item: ManagedTutorRecord }>(`/api/admin/accounts/tutors/${encodeURIComponent(id)}`, token, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.ok && res.data ? { ok: true as const, item: res.data.item } : { ok: false as const, error: res.error };
}

export async function updateAccountStatus<T>(
  token: string | null,
  category: ManagedAccountCategory,
  id: string,
  status: Exclude<ManagedAccountStatus, 'Archived'>,
  reason?: string
) {
  const res = await apiFetch<{ item: T }>(
    `/api/admin/accounts/${category}/${encodeURIComponent(id)}/status`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ status, reason }),
    }
  );
  return res.ok && res.data ? { ok: true as const, item: res.data.item } : { ok: false as const, error: res.error };
}

export async function archiveAccount<T>(
  token: string | null,
  category: ManagedAccountCategory,
  id: string
) {
  const res = await apiFetch<{ item: T }>(
    `/api/admin/accounts/${category}/${encodeURIComponent(id)}/archive`,
    token,
    { method: 'POST' }
  );
  return res.ok && res.data ? { ok: true as const, item: res.data.item } : { ok: false as const, error: res.error };
}

export async function restoreAccount<T>(
  token: string | null,
  category: ManagedAccountCategory,
  id: string
) {
  const res = await apiFetch<{ item: T }>(
    `/api/admin/accounts/${category}/${encodeURIComponent(id)}/restore`,
    token,
    { method: 'POST' }
  );
  return res.ok && res.data ? { ok: true as const, item: res.data.item } : { ok: false as const, error: res.error };
}

export async function permanentDeleteAccount(
  token: string | null,
  category: ManagedAccountCategory,
  id: string
) {
  return apiFetch(
    `/api/admin/accounts/${category}/${encodeURIComponent(id)}?confirmPermanent=true`,
    token,
    { method: 'DELETE' }
  );
}

export async function fetchAccountLinks(token: string | null) {
  const res = await apiFetch<{ items: StudentParentLinkRecord[] }>('/api/admin/accounts/links', token);
  return res.ok && res.data ? { ok: true as const, items: res.data.items } : { ok: false as const, error: res.error };
}

export async function createAccountLink(
  token: string | null,
  payload: {
    studentId: string;
    parentId: string;
    relationship: string;
    status: 'Pending Approval' | 'Authorised';
    permissions: LinkPermissions;
  }
) {
  const res = await apiFetch<{ item: StudentParentLinkRecord }>('/api/admin/accounts/links', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.ok && res.data ? { ok: true as const, item: res.data.item } : { ok: false as const, error: res.error };
}

export async function updateAccountLink(
  token: string | null,
  id: string,
  payload: {
    status?: 'Pending Approval' | 'Authorised' | 'Revoked';
    relationship?: string;
    permissions?: LinkPermissions;
  }
) {
  const res = await apiFetch<{ item: StudentParentLinkRecord }>(
    `/api/admin/accounts/links/${encodeURIComponent(id)}`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
  return res.ok && res.data ? { ok: true as const, item: res.data.item } : { ok: false as const, error: res.error };
}

export async function removeAccountLink(token: string | null, id: string) {
  return apiFetch(`/api/admin/accounts/links/${encodeURIComponent(id)}`, token, {
    method: 'DELETE',
  });
}
