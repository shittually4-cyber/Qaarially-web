import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AccountCategory } from './accountsStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Strictly confined local store (gitignored; contains ONLY salted hashes, NEVER plaintext passwords or raw OTPs).
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const AUTH_STORE_PATH = path.resolve(DATA_DIR, 'auth-lifecycle.json');

export const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const OTP_MAX_REQUESTS_PER_WINDOW = 5;
export const INVITATION_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const VERIFICATION_TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const USER_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

export type OtpPurpose = 'activation' | 'password_reset';
export type InvitationStatus =
  | 'Awaiting Invitation'
  | 'Sent'
  | 'Verified'
  | 'Activated'
  | 'Expired'
  | 'Cancelled';

export interface UserCredentialRecord {
  userId: string;
  category: AccountCategory;
  email: string;
  salt: string;
  hashHex: string;
  passwordUpdatedAt: string;
}

export interface InvitationRecord {
  id: string;
  userId: string;
  accountId: string;
  category: AccountCategory;
  fullName: string;
  email: string;
  status: InvitationStatus;
  invitedAt: string;
  expiresAt: string;
  invitedBy: string;
  deliveryStatus: 'sent' | 'not_configured' | 'failed' | 'pending';
  deliveryNote: string;
  lastResentAt: string | null;
  resendCount: number;
  verifiedAt: string | null;
  activatedAt: string | null;
  cancelledAt: string | null;
}

export interface OtpChallengeRecord {
  id: string;
  userId: string;
  category: AccountCategory;
  email: string;
  purpose: OtpPurpose;
  salt: string;
  otpHash: string;
  expiresAtMs: number;
  resendCooldownUntilMs: number;
  attempts: number;
  maxAttempts: number;
  used: boolean;
  invalidated: boolean;
  createdAt: string;
}

export interface VerificationTokenRecord {
  tokenHash: string;
  userId: string;
  category: AccountCategory;
  email: string;
  purpose: OtpPurpose;
  expiresAtMs: number;
  used: boolean;
}

export interface UserSessionRecord {
  tokenHash: string;
  userId: string;
  accountId: string;
  category: AccountCategory;
  email: string;
  fullName: string;
  signedInAt: string;
  expiresAtMs: number;
}

export interface AuthEventEntry {
  id: string;
  timestamp: string;
  actor: string;
  category: AccountCategory;
  userId: string;
  accountId: string;
  email: string;
  action: string;
  details: string;
}

export interface AuthLifecycleData {
  credentials: UserCredentialRecord[];
  invitations: InvitationRecord[];
  otpChallenges: OtpChallengeRecord[];
  verificationTokens: VerificationTokenRecord[];
  userSessions: UserSessionRecord[];
  otpRequestLogs: Record<string, number[]>;
  events: AuthEventEntry[];
}

const DEFAULT_DATA: AuthLifecycleData = {
  credentials: [],
  invitations: [],
  otpChallenges: [],
  verificationTokens: [],
  userSessions: [],
  otpRequestLogs: {},
  events: [],
};

function ensureSafePath(): string {
  if (!AUTH_STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Auth store path escapes allowed data directory.');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  return AUTH_STORE_PATH;
}

export function loadAuthStore(): AuthLifecycleData {
  const safePath = ensureSafePath();
  if (!fs.existsSync(safePath)) {
    return structuredClone(DEFAULT_DATA);
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(safePath, 'utf8')) as Partial<AuthLifecycleData>;
    return {
      credentials: Array.isArray(parsed.credentials) ? parsed.credentials : [],
      invitations: Array.isArray(parsed.invitations) ? parsed.invitations : [],
      otpChallenges: Array.isArray(parsed.otpChallenges) ? parsed.otpChallenges : [],
      verificationTokens: Array.isArray(parsed.verificationTokens) ? parsed.verificationTokens : [],
      userSessions: Array.isArray(parsed.userSessions) ? parsed.userSessions : [],
      otpRequestLogs:
        parsed.otpRequestLogs && typeof parsed.otpRequestLogs === 'object'
          ? parsed.otpRequestLogs
          : {},
      events: Array.isArray(parsed.events) ? parsed.events : [],
    };
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

export function saveAuthStore(data: AuthLifecycleData): void {
  const safePath = ensureSafePath();
  const tmpPath = path.resolve(DATA_DIR, `auth-lifecycle.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Temp auth store path escapes allowed data directory.');
  }
  // Prune stale expired tokens/sessions opportunistically.
  const now = Date.now();
  data.verificationTokens = data.verificationTokens.filter((t) => !t.used && t.expiresAtMs > now);
  data.userSessions = data.userSessions.filter((s) => s.expiresAtMs > now);
  if (data.otpChallenges.length > 250) {
    data.otpChallenges = data.otpChallenges.slice(0, 250);
  }
  if (data.events.length > 250) {
    data.events = data.events.slice(0, 250);
  }
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, safePath);
}

export function hashSecretSha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtpWithSalt(otp: string, saltHex?: string): { salt: string; hashHex: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.createHmac('sha256', salt).update(otp).digest('hex');
  return { salt, hashHex };
}

export function verifyOtpHash(otp: string, salt: string, storedHashHex: string): boolean {
  const candidate = Buffer.from(crypto.createHmac('sha256', salt).update(otp).digest('hex'), 'hex');
  const stored = Buffer.from(storedHashHex, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

export function hashUserPassword(password: string, saltHex?: string): { salt: string; hashHex: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hashHex };
}

export function verifyUserPassword(password: string, salt: string, storedHashHex: string): boolean {
  const candidate = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(storedHashHex, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

export function appendAuthEvent(
  data: AuthLifecycleData,
  entry: Omit<AuthEventEntry, 'id' | 'timestamp'>
): void {
  data.events.unshift({
    id: `evt-${crypto.randomUUID()}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
}

export function canRequestOtp(
  data: AuthLifecycleData,
  email: string,
  purpose: OtpPurpose
): { allowed: boolean; retryAfterSec?: number; reason?: string } {
  const key = `${email.toLowerCase()}:${purpose}`;
  const now = Date.now();
  const windowStart = now - OTP_RATE_WINDOW_MS;
  const recent = (data.otpRequestLogs[key] || []).filter((ts) => ts > windowStart);
  data.otpRequestLogs[key] = recent;

  // Check active cooldown on latest challenge
  const latest = data.otpChallenges.find(
    (c) => c.email === email.toLowerCase() && c.purpose === purpose && !c.invalidated && !c.used
  );
  if (latest && latest.resendCooldownUntilMs > now) {
    const retryAfterSec = Math.ceil((latest.resendCooldownUntilMs - now) / 1000);
    return {
      allowed: false,
      retryAfterSec,
      reason: `Please wait ${retryAfterSec} second(s) before requesting another verification code.`,
    };
  }

  if (recent.length >= OTP_MAX_REQUESTS_PER_WINDOW) {
    const oldest = Math.min(...recent);
    const retryAfterSec = Math.max(1, Math.ceil((oldest + OTP_RATE_WINDOW_MS - now) / 1000));
    return {
      allowed: false,
      retryAfterSec,
      reason: 'Too many verification code requests. Please try again in a few minutes.',
    };
  }

  return { allowed: true };
}

export function issueOtpChallenge(
  data: AuthLifecycleData,
  params: {
    userId: string;
    category: AccountCategory;
    email: string;
    purpose: OtpPurpose;
  }
): { rawOtp: string; challenge: OtpChallengeRecord } {
  const email = params.email.toLowerCase();
  const now = Date.now();

  // Invalidate every prior active OTP for the same email and purpose.
  for (const existing of data.otpChallenges) {
    if (existing.email === email && existing.purpose === params.purpose && !existing.used) {
      existing.invalidated = true;
    }
  }

  const rawOtp = generateSixDigitOtp();
  const { salt, hashHex } = hashOtpWithSalt(rawOtp);
  const challenge: OtpChallengeRecord = {
    id: `otp-${crypto.randomUUID()}`,
    userId: params.userId,
    category: params.category,
    email,
    purpose: params.purpose,
    salt,
    otpHash: hashHex,
    expiresAtMs: now + OTP_EXPIRY_MS,
    resendCooldownUntilMs: now + OTP_RESEND_COOLDOWN_MS,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    used: false,
    invalidated: false,
    createdAt: new Date(now).toISOString(),
  };

  data.otpChallenges.unshift(challenge);
  const rateKey = `${email}:${params.purpose}`;
  data.otpRequestLogs[rateKey] = [...(data.otpRequestLogs[rateKey] || []), now];

  return { rawOtp, challenge };
}

export function revokeUserSessions(data: AuthLifecycleData, userId: string, keepTokenHash?: string): void {
  data.userSessions = data.userSessions.filter(
    (s) => s.userId !== userId || (keepTokenHash && s.tokenHash === keepTokenHash)
  );
}

export function getEffectiveInvitationStatus(inv: InvitationRecord): InvitationStatus {
  if (inv.status === 'Sent' && new Date(inv.expiresAt).getTime() <= Date.now()) {
    return 'Expired';
  }
  return inv.status;
}
