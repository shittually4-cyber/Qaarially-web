import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Strictly confined local data directory (contains NO passwords, OTPs, or secrets).
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'accounts-store.json');

export type AccountCategory = 'students' | 'parents' | 'tutors';
export type AccountStatus =
  | 'Invited'
  | 'Unverified'
  | 'Active'
  | 'Suspended'
  | 'Deactivated'
  | 'Archived';

export type AcademicStatus =
  | 'Pending Placement'
  | 'Enrolled'
  | 'On Leave'
  | 'Completed'
  | 'Withdrawn';

export interface AccountsStoreData {
  counters: {
    students: number;
    parents: number;
    tutors: number;
  };
  students: Record<string, any>[];
  parents: Record<string, any>[];
  tutors: Record<string, any>[];
  links: Record<string, any>[];
  auditLogs: Record<string, any>[];
}

const DEFAULT_STORE: AccountsStoreData = {
  counters: { students: 0, parents: 0, tutors: 0 },
  students: [],
  parents: [],
  tutors: [],
  links: [],
  auditLogs: [],
};

const VALID_STATUSES: AccountStatus[] = [
  'Invited',
  'Unverified',
  'Active',
  'Suspended',
  'Deactivated',
  'Archived',
];

const VALID_ACADEMIC_STATUSES: AcademicStatus[] = [
  'Pending Placement',
  'Enrolled',
  'On Leave',
  'Completed',
  'Withdrawn',
];

function ensureSafeStorePath(): string {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Resolved store path escapes allowed data directory.');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  return STORE_PATH;
}

export function loadAccountsStore(): AccountsStoreData {
  const safePath = ensureSafeStorePath();
  if (!fs.existsSync(safePath)) {
    return structuredClone(DEFAULT_STORE);
  }
  try {
    const raw = fs.readFileSync(safePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AccountsStoreData>;
    return {
      counters: {
        students: Number(parsed.counters?.students || 0),
        parents: Number(parsed.counters?.parents || 0),
        tutors: Number(parsed.counters?.tutors || 0),
      },
      students: Array.isArray(parsed.students) ? parsed.students : [],
      parents: Array.isArray(parsed.parents) ? parsed.parents : [],
      tutors: Array.isArray(parsed.tutors) ? parsed.tutors : [],
      links: Array.isArray(parsed.links) ? parsed.links : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
  } catch {
    return structuredClone(DEFAULT_STORE);
  }
}

export function saveAccountsStore(store: AccountsStoreData): void {
  const safePath = ensureSafeStorePath();
  const tmpPath = path.resolve(DATA_DIR, `accounts-store.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Resolved temporary path escapes allowed data directory.');
  }
  const serialized = JSON.stringify(store, null, 2);
  fs.writeFileSync(tmpPath, serialized, 'utf8');
  fs.renameSync(tmpPath, safePath);
}

export function cleanText(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function cleanEmail(value: unknown): string {
  const email = cleanText(value, 180).toLowerCase();
  return email;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function cleanStringArray(value: unknown, maxItems = 40, maxLen = 120): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    const cleaned = cleanText(item, maxLen);
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
      if (out.length >= maxItems) break;
    }
  }
  return out;
}

export function sanitizePhotoUrl(value: unknown): string {
  const url = cleanText(value, 600_000);
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(url)) {
    return url;
  }
  return '';
}

export function isValidAccountStatus(value: unknown): value is AccountStatus {
  return typeof value === 'string' && VALID_STATUSES.includes(value as AccountStatus);
}

export function isValidAcademicStatus(value: unknown): value is AcademicStatus {
  return typeof value === 'string' && VALID_ACADEMIC_STATUSES.includes(value as AcademicStatus);
}

export function generateUniqueAccountId(
  store: AccountsStoreData,
  category: AccountCategory
): string {
  store.counters[category] += 1;
  const seq = String(store.counters[category]).padStart(4, '0');
  const prefix = category === 'students' ? 'STU' : category === 'parents' ? 'PAR' : 'TUT';
  return `QAI-${prefix}-${seq}`;
}

export function generateRecordUuid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function appendAuditLog(
  store: AccountsStoreData,
  entry: {
    actor: string;
    category: 'students' | 'parents' | 'tutors' | 'links';
    action: string;
    targetId: string;
    targetLabel: string;
    details: string;
  }
): void {
  store.auditLogs.unshift({
    id: generateRecordUuid('aud'),
    timestamp: new Date().toISOString(),
    actor: entry.actor,
    category: entry.category,
    action: entry.action,
    targetId: entry.targetId,
    targetLabel: entry.targetLabel,
    details: entry.details,
  });
  if (store.auditLogs.length > 200) {
    store.auditLogs = store.auditLogs.slice(0, 200);
  }
}

export function hasDuplicateEmail(
  store: AccountsStoreData,
  category: AccountCategory,
  email: string,
  excludeId?: string
): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return store[category].some(
    (rec) => rec.id !== excludeId && String(rec.email || '').toLowerCase() === normalized
  );
}

export function syncStudentTutorAssignment(
  store: AccountsStoreData,
  studentId: string,
  nextTutorId: string | null
): void {
  for (const tutor of store.tutors) {
    const current = Array.isArray(tutor.assignedStudentIds) ? tutor.assignedStudentIds : [];
    const filtered = current.filter((id: string) => id !== studentId);
    if (nextTutorId && tutor.id === nextTutorId) {
      filtered.push(studentId);
    }
    tutor.assignedStudentIds = filtered;
  }
}

export function syncTutorStudentsList(
  store: AccountsStoreData,
  tutorId: string,
  nextStudentIds: string[]
): void {
  const validStudentIds = new Set(store.students.map((s) => s.id));
  const cleanedSet = new Set(nextStudentIds.filter((id) => validStudentIds.has(id)));
  for (const student of store.students) {
    if (cleanedSet.has(student.id)) {
      student.assignedTutorId = tutorId;
    } else if (student.assignedTutorId === tutorId) {
      student.assignedTutorId = null;
    }
  }
  const targetTutor = store.tutors.find((t) => t.id === tutorId);
  if (targetTutor) {
    targetTutor.assignedStudentIds = Array.from(cleanedSet);
  }
}

export function computeAccountsSummary(store: AccountsStoreData) {
  const nonArchivedStudents = store.students.filter((s) => s.accountStatus !== 'Archived');
  const nonArchivedParents = store.parents.filter((p) => p.accountStatus !== 'Archived');
  const nonArchivedTutors = store.tutors.filter((t) => t.accountStatus !== 'Archived');

  return {
    totalStudents: nonArchivedStudents.length,
    activeStudents: nonArchivedStudents.filter((s) => s.accountStatus === 'Active').length,
    archivedStudents: store.students.filter((s) => s.accountStatus === 'Archived').length,
    totalParents: nonArchivedParents.length,
    activeParents: nonArchivedParents.filter((p) => p.accountStatus === 'Active').length,
    archivedParents: store.parents.filter((p) => p.accountStatus === 'Archived').length,
    totalTutors: nonArchivedTutors.length,
    activeTutors: nonArchivedTutors.filter((t) => t.accountStatus === 'Active').length,
    archivedTutors: store.tutors.filter((t) => t.accountStatus === 'Archived').length,
    authorisedLinks: store.links.filter((l) => l.status === 'Authorised').length,
    pendingLinks: store.links.filter((l) => l.status === 'Pending Approval').length,
    persistenceMode: 'local_file_store' as const,
    recentAuditLogs: store.auditLogs.slice(0, 12),
  };
}
