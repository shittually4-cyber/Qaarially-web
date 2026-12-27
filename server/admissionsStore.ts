import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'admissions-store.json');
const DOCS_DIR = path.resolve(DATA_DIR, 'admission-docs');

export const MAX_DOC_BYTES = 3 * 1024 * 1024; // 3 MB per document
export const MAX_DOCS_PER_APPLICATION = 3;

export const ALLOWED_DOC_MIMES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

export type AdmissionStatus =
  | 'Pending'
  | 'Under Review'
  | 'Awaiting Information'
  | 'Approved'
  | 'Rejected';

export const VALID_ADMISSION_STATUSES: AdmissionStatus[] = [
  'Pending',
  'Under Review',
  'Awaiting Information',
  'Approved',
  'Rejected',
];

export interface AdmissionDocumentMeta {
  id: string;
  originalName: string;
  storedFileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface AdmissionInternalNote {
  id: string;
  author: string;
  createdAt: string;
  note: string;
}

export interface AdmissionStatusHistoryEntry {
  id: string;
  fromStatus: AdmissionStatus | null;
  toStatus: AdmissionStatus;
  changedBy: string;
  changedAt: string;
  reason?: string;
  applicantMessage?: string;
}

export interface AdmissionDecisionRecord {
  outcome: 'Approved' | 'Rejected';
  decidedBy: string;
  decidedAt: string;
  rejectionReason?: string;
  internalSummary?: string;
}

export interface AdmissionSponsorshipInfo {
  hasSponsor: boolean;
  sponsorType?: string;
  sponsorName?: string;
  sponsorRelationship?: string;
  sponsorEmail?: string;
  sponsorPhone?: string;
  billingPreference?: string;
}

export interface AdmissionApplicationRecord {
  id: string;
  referenceCode: string;
  submittedAt: string;
  updatedAt: string;
  status: AdmissionStatus;

  // Personal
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

  // Educational Background
  previousQuranExperience: string;
  currentReadingAbility: string;
  currentMemorizationLevel: string;
  previousIslamicEducation: string;
  otherEducationalExperience: string;

  // Learning Preferences
  selectedCourseIds: string[];
  selectedCourseTitles: string[];
  learningGoals: string;
  classFormat: 'Online' | 'Physical' | 'Hybrid' | string;
  classMode: 'Individual' | 'Group' | string;
  preferredDays: string[];
  preferredTimes: string;
  additionalInfo: string;

  // Optional Tuition / Sponsorship (parent/guardian details NEVER required)
  sponsorship: AdmissionSponsorshipInfo;

  // Optional Supporting Documents (metadata only; bytes live in data/admission-docs/)
  supportingDocs: AdmissionDocumentMeta[];

  // Admin-only fields (never returned to public submission callers)
  internalNotes: AdmissionInternalNote[];
  statusHistory: AdmissionStatusHistoryEntry[];
  decision: AdmissionDecisionRecord | null;
  linkedStudentAccountId: string | null;
  linkedAt: string | null;
  linkedBy: string | null;
}

export interface AdmissionsStoreData {
  counters: Record<string, number>;
  applications: AdmissionApplicationRecord[];
}

const DEFAULT_STORE: AdmissionsStoreData = {
  counters: {},
  applications: [],
};

function ensureSafeDirs(): void {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Admissions store path escapes allowed data directory.');
  }
  if (!DOCS_DIR.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Admission docs path escapes allowed data directory.');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DOCS_DIR)) {
    fs.mkdirSync(DOCS_DIR, { recursive: true });
  }
}

export function loadAdmissionsStore(): AdmissionsStoreData {
  ensureSafeDirs();
  if (!fs.existsSync(STORE_PATH)) {
    return structuredClone(DEFAULT_STORE);
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<AdmissionsStoreData>;
    return {
      counters: parsed.counters && typeof parsed.counters === 'object' ? parsed.counters : {},
      applications: Array.isArray(parsed.applications) ? parsed.applications : [],
    };
  } catch {
    return structuredClone(DEFAULT_STORE);
  }
}

export function saveAdmissionsStore(store: AdmissionsStoreData): void {
  ensureSafeDirs();
  const tmpPath = path.resolve(DATA_DIR, `admissions-store.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Temp admissions store path escapes allowed data directory.');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function generateAdmissionReferenceCode(store: AdmissionsStoreData): string {
  const year = String(new Date().getUTCFullYear());
  const next = Number(store.counters[year] || 0) + 1;
  store.counters[year] = next;
  return `QAI-ADM-${year}-${String(next).padStart(4, '0')}`;
}

export function resolveSafeDocPath(storedFileName: string): string | null {
  if (!storedFileName || typeof storedFileName !== 'string') return null;
  // Disallow any separators or traversal patterns.
  if (!/^[a-zA-Z0-9._-]+$/.test(storedFileName) || storedFileName.includes('..')) {
    return null;
  }
  const resolved = path.resolve(DOCS_DIR, storedFileName);
  if (!resolved.startsWith(DOCS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

export function saveAdmissionDocument(input: {
  originalName: string;
  mimeType: string;
  dataUrl: string;
}): { ok: true; meta: AdmissionDocumentMeta } | { ok: false; error: string } {
  ensureSafeDirs();
  const mime = String(input.mimeType || '').trim().toLowerCase();
  const ext = ALLOWED_DOC_MIMES[mime];
  if (!ext) {
    return {
      ok: false,
      error: 'Unsupported document type. Allowed formats: PDF, PNG, JPEG, or WebP.',
    };
  }
  const rawUrl = String(input.dataUrl || '').trim();
  const match = rawUrl.match(/^data:([a-zA-Z0-9/+\-.]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    return { ok: false, error: 'Invalid supporting document encoding.' };
  }
  const declaredMime = match[1].toLowerCase();
  if (declaredMime !== mime && !(declaredMime === 'image/jpg' && mime === 'image/jpeg')) {
    return { ok: false, error: 'Document content type does not match its declared MIME type.' };
  }
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0) {
    return { ok: false, error: 'Supporting document is empty.' };
  }
  if (buffer.length > MAX_DOC_BYTES) {
    return { ok: false, error: 'Supporting document exceeds the 3 MB size limit.' };
  }

  // Basic magic-byte sanity verification for PDF/PNG/JPEG/WebP.
  const validMagic =
    (mime === 'application/pdf' && buffer.subarray(0, 4).toString('ascii') === '%PDF') ||
    (mime === 'image/png' && buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) ||
    (mime === 'image/jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8) ||
    (mime === 'image/webp' &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP');
  if (!validMagic) {
    return { ok: false, error: 'Document file content does not match the selected file format.' };
  }

  const docId = `doc-${crypto.randomUUID()}`;
  const storedFileName = `${docId}.${ext}`;
  const targetPath = resolveSafeDocPath(storedFileName);
  if (!targetPath) {
    return { ok: false, error: 'Invalid document destination path.' };
  }
  fs.writeFileSync(targetPath, buffer);

  const safeOriginal = path
    .basename(String(input.originalName || `document.${ext}`))
    .replace(/[^\w.\- ()]/g, '_')
    .slice(0, 120);

  return {
    ok: true,
    meta: {
      id: docId,
      originalName: safeOriginal || `document.${ext}`,
      storedFileName,
      mimeType: mime,
      sizeBytes: buffer.length,
      uploadedAt: new Date().toISOString(),
    },
  };
}

export function deleteAdmissionDocumentFile(storedFileName: string): void {
  const safePath = resolveSafeDocPath(storedFileName);
  if (safePath && fs.existsSync(safePath)) {
    try {
      fs.unlinkSync(safePath);
    } catch {
      // Ignore cleanup errors on missing files.
    }
  }
}

export function computeAdmissionsSummary(store: AdmissionsStoreData) {
  const counts: Record<AdmissionStatus, number> = {
    Pending: 0,
    'Under Review': 0,
    'Awaiting Information': 0,
    Approved: 0,
    Rejected: 0,
  };
  for (const app of store.applications) {
    if (counts[app.status] !== undefined) {
      counts[app.status] += 1;
    }
  }
  const recent = store.applications.slice(0, 6).map((a) => ({
    id: a.id,
    referenceCode: a.referenceCode,
    fullName: a.fullName,
    email: a.email,
    status: a.status,
    submittedAt: a.submittedAt,
    selectedCourseTitles: a.selectedCourseTitles,
    classFormat: a.classFormat,
    linkedStudentAccountId: a.linkedStudentAccountId,
  }));
  return {
    total: store.applications.length,
    pending: counts.Pending,
    underReview: counts['Under Review'],
    awaitingInformation: counts['Awaiting Information'],
    approved: counts.Approved,
    rejected: counts.Rejected,
    linkedAccountsCount: store.applications.filter((a) => Boolean(a.linkedStudentAccountId)).length,
    recent,
  };
}

export function isValidAdmissionStatus(value: unknown): value is AdmissionStatus {
  return typeof value === 'string' && VALID_ADMISSION_STATUSES.includes(value as AdmissionStatus);
}

export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR).
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
