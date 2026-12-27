import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { trySyncAuditLogToSupabase } from './supabaseClient.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const AUDIT_STORE_PATH = path.resolve(DATA_DIR, 'audit-logs-store.json');
const SETTINGS_STORE_PATH = path.resolve(DATA_DIR, 'settings-store.json');
const BACKUPS_DIR = path.resolve(DATA_DIR, 'backups');

export type AuditOutcome = 'Success' | 'Denied' | 'Failed' | 'Recorded';

export interface SystemAuditLogRecord {
  id: string;
  referenceCode: string; // QAI-AUD-YYYY-XXXX
  timestamp: string;
  actor: string;
  module:
    | 'Authentication'
    | 'Accounts'
    | 'Admissions'
    | 'Academic'
    | 'Finance'
    | 'CMS'
    | 'Notifications'
    | 'Settings'
    | 'Security'
    | 'Backup';
  action: string;
  affectedRecord: string;
  outcome: AuditOutcome;
  details: string;
  previousValue?: string | null;
  newValue?: string | null;
}

export interface AuditLogsStoreData {
  counters: Record<string, number>;
  logs: SystemAuditLogRecord[];
}

export interface BackupMetadata {
  id: string;
  fileName: string;
  createdAt: string;
  createdBy: string;
  sizeBytes: number;
  sha256: string;
  includedStores: string[];
  excludedReason: string;
}

export interface InstitutionalSettingsData {
  profile: {
    englishName: string;
    arabicName: string;
    motto: string;
    email: string;
    phones: string[];
    websiteUrl: string;
    address: string;
    description: string;
    onlineLearningAvailable: boolean;
    physicalLearningAvailable: boolean;
  };
  academic: {
    semesterDurationMonths: number;
    defaultClassFormats: string[];
    defaultClassArrangements: string[];
    attendanceStatuses: string[];
    assessmentsEnabled: boolean;
    hifzSeparateFromMurajaah: boolean;
  };
  notifications: {
    automatedEmailsEnabled: boolean;
    admissionAlertsEnabled: boolean;
    scheduleChangeAlertsEnabled: boolean;
    paymentRemindersEnabled: boolean;
    paymentReminderDaysBeforeDue: number;
    defaultChannels: string[];
    senderDisplayName: string;
  };
  finance: {
    monthlySubscriptionEnabled: boolean;
    semesterSubscriptionEnabled: boolean;
    allowApprovedAdjustments: boolean;
    requireReasonForAdjustments: boolean;
    paymentReminderNotice: string;
  };
  website: {
    globalNoticeEnabled: boolean;
    globalNoticeText: string;
    footerCopyright: string;
    syncProfileToFooter: boolean;
  };
  security: {
    sessionTimeoutHours: number;
    maxFailedLoginAttempts: number;
    rateLimitWindowMinutes: number;
    enforceServerSideRbac: boolean;
    auditLoggingEnabled: boolean;
    mfaNote: string;
  };
  backups: BackupMetadata[];
  updatedAt: string;
  updatedBy: string;
}

const DEFAULT_SETTINGS: InstitutionalSettingsData = {
  profile: {
    englishName: "QAARI Ally Institute for Qur’an Memorization and Islamic Studies",
    arabicName: 'معهد قاري علي لتحفيظ القرآن الكريم والدراسات الإسلامية',
    motto: 'Unlock the Treasure of the Qur’an.',
    email: 'qaariallyqurancenter@gmail.com',
    phones: ['+2347042721835', '+2348053220997'],
    websiteUrl: '',
    address: '',
    description:
      'Dedicated to structured Qur’an memorization (Hifz), disciplined revision (Muraja’ah), fluent recitation (Qira’ah), and foundational Islamic and Arabic studies.',
    onlineLearningAvailable: true,
    physicalLearningAvailable: true,
  },
  academic: {
    semesterDurationMonths: 4,
    defaultClassFormats: ['Online', 'Physical'],
    defaultClassArrangements: ['Individual', 'Group'],
    attendanceStatuses: ['Present', 'Absent', 'Late', 'Excused'],
    assessmentsEnabled: true,
    hifzSeparateFromMurajaah: true,
  },
  notifications: {
    automatedEmailsEnabled: true,
    admissionAlertsEnabled: true,
    scheduleChangeAlertsEnabled: true,
    paymentRemindersEnabled: true,
    paymentReminderDaysBeforeDue: 7,
    defaultChannels: ['In-Portal Announcements', 'Email (Resend)'],
    senderDisplayName: 'QAARI Ally Institute',
  },
  finance: {
    monthlySubscriptionEnabled: true,
    semesterSubscriptionEnabled: true,
    allowApprovedAdjustments: true,
    requireReasonForAdjustments: true,
    paymentReminderNotice:
      'Please settle tuition prior to the due date and share bank transfer references with administration for verification and official receipt issuance.',
  },
  website: {
    globalNoticeEnabled: false,
    globalNoticeText: '',
    footerCopyright: "QAARI Ally Institute for Qur’an Memorization and Islamic Studies",
    syncProfileToFooter: true,
  },
  security: {
    sessionTimeoutHours: 8,
    maxFailedLoginAttempts: 8,
    rateLimitWindowMinutes: 15,
    enforceServerSideRbac: true,
    auditLoggingEnabled: true,
    mfaNote:
      'Administrator authentication uses server-side scrypt hashing or environment passcode verification with Bearer session tokens held in memory. For provider-managed MFA, connect an enterprise identity provider.',
  },
  backups: [],
  updatedAt: '2026-01-01T00:00:00.000Z',
  updatedBy: 'System Defaults',
};

const SECRET_KEY_PATTERN =
  /(password|passcode|secret|token|hash|salt|otp|cvv|cvc|cardnumber|card_number|apikey|api_key|privatekey)/i;

function scrubSensitiveString(value: unknown, maxLen = 500): string {
  if (value === null || value === undefined) return '';
  let str = typeof value === 'string' ? value : JSON.stringify(value);
  if (str.length > maxLen) str = `${str.slice(0, maxLen)}…`;
  // Redact obvious Bearer tokens or API key patterns defensively.
  str = str.replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, 'Bearer [REDACTED]');
  str = str.replace(/re_[A-Za-z0-9_]{12,}/g, '[REDACTED_KEY]');
  str = str.replace(/sk_(live|test)_[A-Za-z0-9_]{12,}/g, '[REDACTED_KEY]');
  str = str.replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, '[REDACTED_JWT]');
  return str.trim();
}

export function sanitizeForAudit(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'object') return scrubSensitiveString(value, 400);
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEY_PATTERN.test(k)) {
      clean[k] = '[REDACTED]';
    } else if (typeof v === 'object' && v !== null) {
      clean[k] = scrubSensitiveString(v, 200);
    } else {
      clean[k] = v;
    }
  }
  return scrubSensitiveString(clean, 500);
}

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(BACKUPS_DIR)) fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  if (!AUDIT_STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Audit store path escapes allowed data directory.');
  }
  if (!SETTINGS_STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Settings store path escapes allowed data directory.');
  }
  if (!BACKUPS_DIR.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Backups dir escapes allowed data directory.');
  }
}

export function loadAuditStore(): AuditLogsStoreData {
  ensureDirs();
  if (!fs.existsSync(AUDIT_STORE_PATH)) {
    return { counters: {}, logs: [] };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(AUDIT_STORE_PATH, 'utf8')) as Partial<AuditLogsStoreData>;
    return {
      counters: parsed.counters && typeof parsed.counters === 'object' ? parsed.counters : {},
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
    };
  } catch {
    return { counters: {}, logs: [] };
  }
}

function saveAuditStore(store: AuditLogsStoreData): void {
  ensureDirs();
  const tmpPath = path.resolve(DATA_DIR, `audit-logs-store.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Temp audit path escapes allowed data directory.');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, AUDIT_STORE_PATH);
}

export function appendSystemAuditLog(entry: {
  actor: string;
  module: SystemAuditLogRecord['module'];
  action: string;
  affectedRecord: string;
  outcome?: AuditOutcome;
  details: string;
  previousValue?: unknown;
  newValue?: unknown;
}): SystemAuditLogRecord {
  const store = loadAuditStore();
  const year = String(new Date().getUTCFullYear());
  const seq = Number(store.counters[year] || 0) + 1;
  store.counters[year] = seq;
  const record: SystemAuditLogRecord = {
    id: `aud-${crypto.randomUUID()}`,
    referenceCode: `QAI-AUD-${year}-${String(seq).padStart(4, '0')}`,
    timestamp: new Date().toISOString(),
    actor: scrubSensitiveString(entry.actor, 160) || 'System',
    module: entry.module,
    action: scrubSensitiveString(entry.action, 140),
    affectedRecord: scrubSensitiveString(entry.affectedRecord, 180),
    outcome: entry.outcome || 'Success',
    details: scrubSensitiveString(entry.details, 600),
    previousValue: entry.previousValue !== undefined ? sanitizeForAudit(entry.previousValue) : null,
    newValue: entry.newValue !== undefined ? sanitizeForAudit(entry.newValue) : null,
  };
  store.logs.unshift(record);
  if (store.logs.length > 2000) {
    store.logs = store.logs.slice(0, 2000);
  }
  saveAuditStore(store);
  void trySyncAuditLogToSupabase(record);
  return record;
}

export function loadSettingsStore(): InstitutionalSettingsData {
  ensureDirs();
  if (!fs.existsSync(SETTINGS_STORE_PATH)) {
    return structuredClone(DEFAULT_SETTINGS);
  }
  try {
    const parsed = JSON.parse(
      fs.readFileSync(SETTINGS_STORE_PATH, 'utf8')
    ) as Partial<InstitutionalSettingsData>;
    return {
      profile: { ...DEFAULT_SETTINGS.profile, ...(parsed.profile || {}) },
      academic: { ...DEFAULT_SETTINGS.academic, ...(parsed.academic || {}) },
      notifications: { ...DEFAULT_SETTINGS.notifications, ...(parsed.notifications || {}) },
      finance: { ...DEFAULT_SETTINGS.finance, ...(parsed.finance || {}) },
      website: { ...DEFAULT_SETTINGS.website, ...(parsed.website || {}) },
      security: { ...DEFAULT_SETTINGS.security, ...(parsed.security || {}) },
      backups: Array.isArray(parsed.backups) ? parsed.backups : [],
      updatedAt: parsed.updatedAt || DEFAULT_SETTINGS.updatedAt,
      updatedBy: parsed.updatedBy || DEFAULT_SETTINGS.updatedBy,
    };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettingsStore(settings: InstitutionalSettingsData): void {
  ensureDirs();
  const tmpPath = path.resolve(DATA_DIR, `settings-store.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Temp settings path escapes allowed data directory.');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(settings, null, 2), 'utf8');
  fs.renameSync(tmpPath, SETTINGS_STORE_PATH);
}

// Non-secret platform JSON stores included in real server-side backup snapshots.
// Explicitly excludes auth-lifecycle.json (password hashes, OTPs, session token hashes).
const BACKUP_SOURCE_FILES = [
  'accounts-store.json',
  'admissions-store.json',
  'academic-store.json',
  'finance-store.json',
  'notifications-store.json',
  'cms-store.json',
  'settings-store.json',
  'audit-logs-store.json',
];

export function resolveSafeBackupPath(fileName: string): string | null {
  if (!fileName || typeof fileName !== 'string') return null;
  if (!/^qai-backup-[a-zA-Z0-9._-]+\.json$/.test(fileName) || fileName.includes('..')) {
    return null;
  }
  const resolved = path.resolve(BACKUPS_DIR, fileName);
  if (!resolved.startsWith(BACKUPS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

export function createRealDataBackupSnapshot(actor: string): BackupMetadata {
  ensureDirs();
  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const id = `bkp-${crypto.randomUUID().slice(0, 8)}`;
  const fileName = `qai-backup-${stamp}-${id}.json`;
  const targetPath = resolveSafeBackupPath(fileName);
  if (!targetPath) {
    throw new Error('Invalid backup target path.');
  }

  const includedStores: string[] = [];
  const snapshotData: Record<string, unknown> = {};

  for (const rel of BACKUP_SOURCE_FILES) {
    const src = path.resolve(DATA_DIR, rel);
    if (!src.startsWith(DATA_DIR + path.sep)) continue;
    if (fs.existsSync(src)) {
      try {
        snapshotData[rel] = JSON.parse(fs.readFileSync(src, 'utf8'));
        includedStores.push(rel);
      } catch {
        // Skip unreadable JSON file rather than aborting entire backup.
      }
    }
  }

  const payload = JSON.stringify(
    {
      format: 'qaari-ally-institute-backup-v1',
      createdAt: now.toISOString(),
      createdBy: actor,
      includedStores,
      excludedReason:
        'Authentication secrets, password hashes, OTP records, session tokens, and environment API keys are excluded from data backup archives for security.',
      data: snapshotData,
    },
    null,
    2
  );

  fs.writeFileSync(targetPath, payload, 'utf8');
  const sha256 = crypto.createHash('sha256').update(payload).digest('hex');
  const meta: BackupMetadata = {
    id,
    fileName,
    createdAt: now.toISOString(),
    createdBy: actor,
    sizeBytes: Buffer.byteLength(payload, 'utf8'),
    sha256,
    includedStores,
    excludedReason: 'Excludes password hashes, OTPs, session tokens, and environment secrets.',
  };

  const settings = loadSettingsStore();
  settings.backups.unshift(meta);
  if (settings.backups.length > 30) settings.backups = settings.backups.slice(0, 30);
  settings.updatedAt = now.toISOString();
  settings.updatedBy = actor;
  saveSettingsStore(settings);

  appendSystemAuditLog({
    actor,
    module: 'Backup',
    action: 'Backup Snapshot Created',
    affectedRecord: fileName,
    outcome: 'Success',
    details: `Created SHA-256 verified backup (${meta.sizeBytes} bytes, ${includedStores.length} data stores).`,
  });

  return meta;
}

export function getDataStoreHealth() {
  ensureDirs();
  const stores = BACKUP_SOURCE_FILES.map((name) => {
    const p = path.resolve(DATA_DIR, name);
    if (fs.existsSync(p)) {
      const stat = fs.statSync(p);
      return { name, exists: true, sizeBytes: stat.size, modifiedAt: stat.mtime.toISOString() };
    }
    return { name, exists: false, sizeBytes: 0, modifiedAt: null };
  });
  const backupFiles = fs.existsSync(BACKUPS_DIR)
    ? fs.readdirSync(BACKUPS_DIR).filter((f) => f.endsWith('.json')).length
    : 0;
  return { stores, backupFilesCount: backupFiles };
}
