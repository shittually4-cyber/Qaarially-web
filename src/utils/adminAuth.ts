/**
 * Administrator Authentication API Client.
 *
 * All credential verification, password hashing, and session revocation occur
 * exclusively on the Express backend (`/api/admin/auth/*`). Session bearer
 * tokens are kept strictly in React memory — never in localStorage or sessionStorage.
 */

export const CMS_STORAGE_KEY = 'qaari_ally_cms_v1';
const LEGACY_ADMIN_SESSION_KEY = 'qaari_ally_admin_session_v1';

export interface AdminAuthStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
  emailDeliveryConfigured: boolean;
}

export interface AdminSessionInfo {
  email: string;
  displayName: string;
  role: string;
  signedInAt: string;
  expiresAt: string;
}

export interface AdminLoginApiResult {
  ok: boolean;
  token?: string;
  admin?: AdminSessionInfo;
  source?: 'env' | 'claimed';
  error?: string;
  code?: string;
}

export interface ForgotPasswordApiResult {
  ok: boolean;
  deliveryMode?: 'not_configured' | 'queued';
  message?: string;
  error?: string;
}

export function clearLegacyAdminStorage(): void {
  try {
    localStorage.removeItem(LEGACY_ADMIN_SESSION_KEY);
    sessionStorage.removeItem(LEGACY_ADMIN_SESSION_KEY);
  } catch {
    // Ignore storage access errors
  }
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function fetchAdminAuthStatus(): Promise<AdminAuthStatus | null> {
  try {
    const res = await fetch('/api/admin/auth/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = await parseJsonSafe(res);
    return {
      configured: Boolean(data.configured),
      source:
        data.source === 'env' || data.source === 'claimed' ? data.source : 'unconfigured',
      emailDeliveryConfigured: Boolean(data.emailDeliveryConfigured),
    };
  } catch {
    return null;
  }
}

export async function setupFirstRunAdminRequest(
  displayName: string,
  email: string,
  password: string
): Promise<AdminLoginApiResult> {
  try {
    const res = await fetch('/api/admin/auth/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ displayName, email, password }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error:
          typeof data.error === 'string'
            ? data.error
            : 'Could not complete administrator setup.',
      };
    }
    return {
      ok: true,
      token: typeof data.token === 'string' ? data.token : undefined,
      admin: data.admin as AdminSessionInfo,
      source: data.source === 'claimed' ? 'claimed' : undefined,
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the authentication server. Please try again.',
    };
  }
}

export async function loginAdminRequest(
  identifier: string,
  password: string
): Promise<AdminLoginApiResult> {
  try {
    const res = await fetch('/api/admin/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error:
          typeof data.error === 'string'
            ? data.error
            : 'Invalid administrator credentials. Please try again.',
        code: typeof data.code === 'string' ? data.code : undefined,
      };
    }
    return {
      ok: true,
      token: typeof data.token === 'string' ? data.token : undefined,
      admin: data.admin as AdminSessionInfo,
      source: data.source === 'env' || data.source === 'claimed' ? data.source : undefined,
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the authentication server. Please try again.',
    };
  }
}

export async function verifyAdminSessionRequest(token: string): Promise<{
  authenticated: boolean;
  admin?: AdminSessionInfo;
}> {
  if (!token) return { authenticated: false };
  try {
    const res = await fetch('/api/admin/auth/session', {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return { authenticated: false };
    const data = await parseJsonSafe(res);
    if (!data.authenticated || !data.admin) return { authenticated: false };
    return {
      authenticated: true,
      admin: data.admin as AdminSessionInfo,
    };
  } catch {
    return { authenticated: false };
  }
}

export async function logoutAdminRequest(token: string | null): Promise<void> {
  if (!token) return;
  try {
    await fetch('/api/admin/auth/logout', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    // Clearing client memory token still signs out locally on network errors
  }
}

export async function requestAdminPasswordReset(
  email: string
): Promise<ForgotPasswordApiResult> {
  try {
    const res = await fetch('/api/admin/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error:
          typeof data.error === 'string'
            ? data.error
            : 'Unable to process your password reset request.',
      };
    }
    return {
      ok: true,
      deliveryMode:
        data.deliveryMode === 'queued' ? 'queued' : 'not_configured',
      message: typeof data.message === 'string' ? data.message : undefined,
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the authentication server. Please try again.',
    };
  }
}
