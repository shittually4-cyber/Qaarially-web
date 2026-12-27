import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type SupabaseConnectionState =
  | 'not_configured'
  | 'connected'
  | 'tables_missing'
  | 'auth_error'
  | 'invalid_url'
  | 'unreachable';

export interface SupabaseStatusInfo {
  configured: boolean;
  state: SupabaseConnectionState;
  projectHost: string | null;
  keyTier: 'service_role' | 'anon' | 'none';
  message: string;
  checkedAt: string;
  latencyMs?: number;
  setupHint?: string | null;
}

const BLOCKED_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '169.254.169.254', '[::1]']);

function isPrivateIpv4(hostname: string): boolean {
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(hostname);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

/**
 * Normalizes either a Supabase project URL (https://<ref>.supabase.co)
 * or a PostgREST URL (https://<ref>.supabase.co/rest/v1/) to the base origin.
 * Strictly allows HTTPS only and rejects private/loopback hosts.
 */
export function normalizeSupabaseUrl(raw: string | undefined): {
  baseUrl: string | null;
  host: string | null;
  error: string | null;
} {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { baseUrl: null, host: null, error: null };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { baseUrl: null, host: null, error: 'SUPABASE_URL is not a valid URL.' };
  }

  if (parsed.protocol !== 'https:') {
    return { baseUrl: null, host: null, error: 'SUPABASE_URL must use https://.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || isPrivateIpv4(host)) {
    return { baseUrl: null, host: null, error: 'SUPABASE_URL cannot target a private or loopback address.' };
  }

  // Only allow Supabase hosted domains or explicit custom HTTPS domains (no path segments like /rest/v1).
  return {
    baseUrl: parsed.origin,
    host: parsed.host,
    error: null,
  };
}

export function getSupabaseConfig(): {
  url: string | null;
  host: string | null;
  urlError: string | null;
  key: string | null;
  keyTier: 'service_role' | 'anon' | 'none';
} {
  const { baseUrl, host, error } = normalizeSupabaseUrl(process.env.SUPABASE_URL);
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || '').trim();

  if (serviceKey) {
    return { url: baseUrl, host, urlError: error, key: serviceKey, keyTier: 'service_role' };
  }
  if (anonKey) {
    return { url: baseUrl, host, urlError: error, key: anonKey, keyTier: 'anon' };
  }
  return { url: baseUrl, host, urlError: error, key: null, keyTier: 'none' };
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

/**
 * Returns a lazily initialized server-side Supabase client without exposing keys.
 */
export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.key) return null;

  const signature = `${cfg.url}|${cfg.keyTier}|${cfg.key.length}`;
  if (cachedClient && cachedSignature === signature) {
    return cachedClient;
  }

  cachedClient = createClient(cfg.url, cfg.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  cachedSignature = signature;
  return cachedClient;
}

export function getSupabaseSummaryStatus(): SupabaseStatusInfo {
  const cfg = getSupabaseConfig();
  const checkedAt = new Date().toISOString();

  if (cfg.urlError) {
    return {
      configured: false,
      state: 'invalid_url',
      projectHost: null,
      keyTier: cfg.keyTier,
      message: cfg.urlError,
      checkedAt,
      setupHint: 'Set SUPABASE_URL in Settings → Secrets using your https://<project-ref>.supabase.co URL.',
    };
  }

  if (!cfg.url || !cfg.key) {
    return {
      configured: false,
      state: 'not_configured',
      projectHost: cfg.host,
      keyTier: cfg.keyTier,
      message:
        'Supabase is not configured yet. The platform is currently running safely on local JSON storage (data/*.json).',
      checkedAt,
      setupHint:
        'Add SUPABASE_URL and SUPABASE_ANON_KEY (plus optional server-only SUPABASE_SERVICE_ROLE_KEY) in Settings → Secrets.',
    };
  }

  return {
    configured: true,
    state: 'connected',
    projectHost: cfg.host,
    keyTier: cfg.keyTier,
    message:
      cfg.keyTier === 'service_role'
        ? 'Supabase credentials configured (server-side service role).'
        : 'Supabase credentials configured (anon key — read/write respects RLS policies).',
    checkedAt,
    setupHint:
      cfg.keyTier === 'anon'
        ? 'Add server-only SUPABASE_SERVICE_ROLE_KEY in Settings → Secrets for protected admin table writes while keeping RLS locked down.'
        : null,
  };
}

/**
 * Performs a real lightweight probe against the configured Supabase project.
 * Never logs or returns key literals.
 */
export async function testSupabaseConnection(): Promise<SupabaseStatusInfo> {
  const cfg = getSupabaseConfig();
  const checkedAt = new Date().toISOString();

  if (cfg.urlError) {
    return {
      configured: false,
      state: 'invalid_url',
      projectHost: null,
      keyTier: cfg.keyTier,
      message: cfg.urlError,
      checkedAt,
      setupHint: 'Check SUPABASE_URL in Settings → Secrets.',
    };
  }

  if (!cfg.url || !cfg.key) {
    return getSupabaseSummaryStatus();
  }

  const startedAt = Date.now();
  try {
    const client = getSupabaseClient();
    if (!client) {
      return getSupabaseSummaryStatus();
    }

    const { error } = await client.from('institute_settings').select('id').limit(1);
    const latencyMs = Date.now() - startedAt;

    if (!error) {
      return {
        configured: true,
        state: 'connected',
        projectHost: cfg.host,
        keyTier: cfg.keyTier,
        latencyMs,
        message: 'Connected to Supabase and verified the institute_settings table is reachable.',
        checkedAt,
        setupHint:
          cfg.keyTier === 'anon'
            ? 'Connected with anon key. For admin backend sync with strict RLS enabled, add SUPABASE_SERVICE_ROLE_KEY in Settings → Secrets.'
            : null,
      };
    }

    const code = (error.code || '').toUpperCase();
    const msg = (error.message || '').toLowerCase();

    if (code === '42P01' || code === 'PGRST205' || msg.includes('does not exist') || msg.includes('schema cache')) {
      return {
        configured: true,
        state: 'tables_missing',
        projectHost: cfg.host,
        keyTier: cfg.keyTier,
        latencyMs,
        message:
          'Supabase project is reachable, but institutional tables have not been created yet.',
        checkedAt,
        setupHint:
          'Download supabase/schema.sql below and run it in your Supabase SQL Editor, then test the connection again.',
      };
    }

    if (code === '401' || code === '403' || code === '42501' || msg.includes('jwt') || msg.includes('permission denied') || msg.includes('api key')) {
      return {
        configured: true,
        state: 'auth_error',
        projectHost: cfg.host,
        keyTier: cfg.keyTier,
        latencyMs,
        message:
          'Supabase rejected the request due to API key authentication or Row Level Security permissions.',
        checkedAt,
        setupHint:
          'Verify SUPABASE_ANON_KEY or add server-side SUPABASE_SERVICE_ROLE_KEY in Settings → Secrets.',
      };
    }

    return {
      configured: true,
      state: 'unreachable',
      projectHost: cfg.host,
      keyTier: cfg.keyTier,
      latencyMs,
      message: `Supabase returned an error: ${error.message || 'Unknown response.'}`,
      checkedAt,
      setupHint: 'Verify your Supabase project is active and the SQL schema has been applied.',
    };
  } catch (err) {
    return {
      configured: true,
      state: 'unreachable',
      projectHost: cfg.host,
      keyTier: cfg.keyTier,
      latencyMs: Date.now() - startedAt,
      message: `Could not reach Supabase: ${err instanceof Error ? err.message : 'Network error.'}`,
      checkedAt,
      setupHint: 'Confirm SUPABASE_URL is correct and the Supabase project is online.',
    };
  }
}

/**
 * Best-effort sync of non-secret institutional settings to Supabase when configured with service_role.
 */
export async function trySyncSettingsToSupabase(settings: Record<string, unknown>): Promise<void> {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.key || cfg.keyTier !== 'service_role') return;
  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client.from('institute_settings').upsert(
      {
        id: 'default',
        data: settings,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // Non-fatal: local JSON store remains authoritative until full migration.
  }
}

/**
 * Best-effort append of immutable sanitized audit log entry to Supabase when configured with service_role.
 */
export async function trySyncAuditLogToSupabase(entry: {
  id: string;
  referenceCode: string;
  timestamp: string;
  actor: string;
  module: string;
  action: string;
  affectedRecord: string;
  outcome: string;
  details: string;
  previousValue?: string | null;
  newValue?: string | null;
}): Promise<void> {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.key || cfg.keyTier !== 'service_role') return;
  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client.from('audit_logs').insert({
      id: entry.id,
      reference_code: entry.referenceCode,
      created_at: entry.timestamp,
      actor: entry.actor,
      module: entry.module,
      action: entry.action,
      affected_record: entry.affectedRecord,
      outcome: entry.outcome,
      details: entry.details,
      previous_value: entry.previousValue ?? null,
      new_value: entry.newValue ?? null,
    });
  } catch {
    // Non-fatal: local JSON audit log remains recorded.
  }
}
