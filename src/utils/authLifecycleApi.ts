import { ManagedAccountCategory } from '../types/accounts';

export interface EmailServiceStatus {
  configured: boolean;
  provider: 'resend' | 'none';
  fromAddress: string;
  setupHint: string | null;
}

export interface InvitationAccountRow {
  userId: string;
  accountId: string;
  category: ManagedAccountCategory;
  fullName: string;
  email: string;
  accountStatus: string;
  emailVerified: boolean;
  hasPasswordSet: boolean;
  invitationId: string | null;
  invitationStatus:
    | 'Awaiting Invitation'
    | 'Sent'
    | 'Verified'
    | 'Activated'
    | 'Expired'
    | 'Cancelled';
  deliveryStatus: 'sent' | 'not_configured' | 'failed' | 'pending';
  deliveryNote: string;
  invitedAt: string | null;
  expiresAt: string | null;
  lastResentAt: string | null;
  resendCount: number;
  verifiedAt: string | null;
  activatedAt: string | null;
}

export interface AuthEventItem {
  id: string;
  timestamp: string;
  actor: string;
  category: ManagedAccountCategory;
  userId: string;
  accountId: string;
  email: string;
  action: string;
  details: string;
}

async function jsonFetch<T>(url: string, options: RequestInit = {}, token?: string | null) {
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || data.ok === false) {
      return {
        ok: false as const,
        status: res.status,
        error: typeof data.error === 'string' ? data.error : `Request failed (${res.status}).`,
        data: data as unknown as T,
      };
    }
    return { ok: true as const, status: res.status, data: data as unknown as T };
  } catch {
    return {
      ok: false as const,
      status: 0,
      error: 'Unable to reach the server. Please try again.',
    };
  }
}

export function fetchUserAuthStatus() {
  return jsonFetch<{
    emailDeliveryConfigured: boolean;
    emailProvider: string;
    setupHint: string | null;
    otpExpirySeconds: number;
    resendCooldownSeconds: number;
  }>('/api/auth/status');
}

export function requestEmailOtp(payload: {
  email: string;
  purpose: 'activation' | 'password_reset';
  category?: ManagedAccountCategory;
}) {
  return jsonFetch<{
    deliveryMode: string;
    expiresInSeconds?: number;
    resendCooldownSeconds?: number;
    message?: string;
  }>('/api/auth/otp/request', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function verifyEmailOtp(payload: {
  email: string;
  otp: string;
  purpose: 'activation' | 'password_reset';
}) {
  return jsonFetch<{
    emailVerified: boolean;
    verificationToken?: string;
    accountStatus?: string;
    message?: string;
  }>('/api/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function activateInvitedAccount(payload: {
  verificationToken: string;
  password: string;
}) {
  return jsonFetch<{
    accountId: string;
    accountStatus: string;
    message: string;
  }>('/api/auth/activate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function confirmPasswordReset(payload: {
  verificationToken: string;
  newPassword: string;
}) {
  return jsonFetch<{ message: string }>('/api/auth/password/reset/confirm', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function portalSignIn(payload: {
  identifier: string;
  password: string;
  category?: ManagedAccountCategory;
}) {
  return jsonFetch<{
    token: string;
    user: {
      userId: string;
      accountId: string;
      category: ManagedAccountCategory;
      email: string;
      fullName: string;
      accountStatus: string;
      signedInAt: string;
      expiresAt: string;
    };
  }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function changeUserPassword(
  token: string,
  payload: { currentPassword: string; newPassword: string }
) {
  return jsonFetch<{ message: string }>(
    '/api/auth/password/change',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

// --- Admin Invitation Management APIs ---

export function fetchAdminInvitationsOverview(adminToken: string | null) {
  return jsonFetch<{
    emailService: EmailServiceStatus;
    accounts: InvitationAccountRow[];
    recentEvents: AuthEventItem[];
  }>('/api/admin/invitations/overview', {}, adminToken);
}

export function sendAdminInvitation(
  adminToken: string | null,
  payload: { category: ManagedAccountCategory; userId: string; isResend?: boolean }
) {
  return jsonFetch<{
    invitation: Record<string, unknown>;
    delivery: { delivered: boolean; deliveryMode: string; error?: string };
  }>(
    '/api/admin/invitations/send',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export function cancelAdminInvitation(adminToken: string | null, invitationId: string) {
  return jsonFetch(
    `/api/admin/invitations/${encodeURIComponent(invitationId)}/cancel`,
    { method: 'POST' },
    adminToken
  );
}

export function adminInitiatePasswordReset(
  adminToken: string | null,
  payload: { category: ManagedAccountCategory; userId: string }
) {
  return jsonFetch<{
    delivery: { delivered: boolean; deliveryMode: string; error?: string };
    message: string;
  }>(
    '/api/admin/invitations/admin-reset-password',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    adminToken
  );
}
