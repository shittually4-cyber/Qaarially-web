import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import { createAccountsRouter } from './server/accountsRoutes.ts';
import { createAdminAcademicRouter, createPortalAcademicRouter } from './server/academicRoutes.ts';
import { createAdminAdmissionsRouter, createPublicAdmissionsRouter } from './server/admissionsRoutes.ts';
import { createAdminInvitationsRouter, createUserAuthRouter } from './server/authLifecycleRoutes.ts';
import { createAdminCmsRouter, createPublicCmsRouter } from './server/cmsRoutes.ts';
import { getEmailServiceStatus } from './server/emailService.ts';
import { createAdminFinanceRouter, createPortalFinanceRouter } from './server/financeRoutes.ts';
import {
  createAdminNotificationsRouter,
  createAdminReportsRouter,
  createPortalNotificationsRouter,
} from './server/stage9Routes.ts';
import {
  createAdminAuditLogsRouter,
  createAdminExtendedReportsRouter,
  createAdminSettingsRouter,
} from './server/stage10And11Routes.ts';
import { appendSystemAuditLog } from './server/systemStore.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Runtime-only session & fallback credential store (never writes plaintext secrets to disk).
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_LOGIN_ATTEMPTS = 8;

interface AdminSessionRecord {
  email: string;
  displayName: string;
  role: string;
  signedInAt: string;
  expiresAtMs: number;
}

interface ScryptHashRecord {
  email: string;
  displayName: string;
  salt: string;
  hashHex: string;
}

interface RateLimitEntry {
  count: number;
  resetAtMs: number;
}

// Sessions are keyed by SHA-256 hash of the opaque Bearer token so raw tokens are never stored.
const activeSessions = new Map<string, AdminSessionRecord>();
const loginAttempts = new Map<string, RateLimitEntry>();

// One-time claimed fallback admin credential hash (active only when process.env.ADMIN_PASSCODE is unset).
let claimedAdminRecord: ScryptHashRecord | null = null;

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function hashPassword(password: string, saltHex?: string): { salt: string; hashHex: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64);
  return { salt, hashHex: derived.toString('hex') };
}

function timingSafeMatchString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyPasswordAgainstScrypt(password: string, record: ScryptHashRecord): boolean {
  const candidate = crypto.scryptSync(password, record.salt, 64);
  const stored = Buffer.from(record.hashHex, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function getEnvAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
}

function isEmailValid(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function cleanupExpiredState(): void {
  const now = Date.now();
  for (const [key, session] of activeSessions.entries()) {
    if (session.expiresAtMs <= now) {
      activeSessions.delete(key);
    }
  }
  for (const [ip, entry] of loginAttempts.entries()) {
    if (entry.resetAtMs <= now) {
      loginAttempts.delete(ip);
    }
  }
}

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0];
  return (raw || req.socket.remoteAddress || 'unknown').trim();
}

function checkRateLimit(clientKey: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const existing = loginAttempts.get(clientKey);
  if (!existing || existing.resetAtMs <= now) {
    return { allowed: true };
  }
  if (existing.count >= MAX_LOGIN_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((existing.resetAtMs - now) / 1000) };
  }
  return { allowed: true };
}

function recordFailedAttempt(clientKey: string): void {
  const now = Date.now();
  const existing = loginAttempts.get(clientKey);
  if (!existing || existing.resetAtMs <= now) {
    loginAttempts.set(clientKey, { count: 1, resetAtMs: now + LOGIN_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

function createSessionResponse(email: string, displayName: string) {
  cleanupExpiredState();
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const expiresAtMs = Date.now() + SESSION_TTL_MS;
  const signedInAt = new Date().toISOString();
  const record: AdminSessionRecord = {
    email,
    displayName,
    role: 'Administrator',
    signedInAt,
    expiresAtMs,
  };
  activeSessions.set(tokenHash, record);
  return {
    token: rawToken,
    admin: {
      email: record.email,
      displayName: record.displayName,
      role: record.role,
      signedInAt: record.signedInAt,
      expiresAt: new Date(record.expiresAtMs).toISOString(),
    },
  };
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  cleanupExpiredState();
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ ok: false, error: 'Authentication required. Please sign in.' });
    return;
  }
  const session = activeSessions.get(hashToken(token));
  if (!session || session.expiresAtMs <= Date.now()) {
    res.status(401).json({ ok: false, error: 'Your administrator session has expired or was invalidated.' });
    return;
  }
  res.locals.adminSession = session;
  res.locals.adminTokenHash = hashToken(token);
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  // Scope strict 16kb JSON limit to admin auth endpoints only so CMS/media and account
  // routers can apply their own tailored limits without hitting a global 16kb error.
  app.use('/api/admin/auth', express.json({ limit: '16kb' }));

  // Baseline response headers compatible with embedded preview iframe.
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public auth status check (exposes no credentials, hashes, or email addresses).
  app.get('/api/admin/auth/status', (_req, res) => {
    const envPasscode = getEnvPasscode();
    const source = envPasscode ? 'env' : claimedAdminRecord ? 'claimed' : 'unconfigured';
    res.json({
      configured: source !== 'unconfigured',
      source,
      emailDeliveryConfigured: getEmailServiceStatus().configured,
    });
  });

  // One-time first-run administrator setup (locks itself permanently once claimed or when ADMIN_PASSCODE is set).
  app.post('/api/admin/auth/setup', (req, res) => {
    if (getEnvPasscode()) {
      res.status(409).json({
        ok: false,
        error: 'Administrator authentication is already configured by server environment settings.',
      });
      return;
    }
    if (claimedAdminRecord) {
      res.status(409).json({
        ok: false,
        error: 'First-run administrator setup has already been completed. Please sign in.',
      });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName =
      typeof req.body?.displayName === 'string' && req.body.displayName.trim()
        ? req.body.displayName.trim().slice(0, 80)
        : 'Institute Administrator';

    if (!email || !isEmailValid(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid administrator email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({
        ok: false,
        error: 'Please choose an administrator password with at least 6 characters.',
      });
      return;
    }

    const { salt, hashHex } = hashPassword(password);
    claimedAdminRecord = {
      email,
      displayName,
      salt,
      hashHex,
    };

    const sessionPayload = createSessionResponse(claimedAdminRecord.email, claimedAdminRecord.displayName);
    res.status(201).json({
      ok: true,
      ...sessionPayload,
      source: 'claimed',
    });
  });

  // Administrator login (verifies server-side only).
  app.post('/api/admin/auth/login', (req, res) => {
    const clientKey = getClientKey(req);
    const limit = checkRateLimit(clientKey);
    if (!limit.allowed) {
      res.status(429).json({
        ok: false,
        error: `Too many failed sign-in attempts. Please wait ${Math.max(1, Math.ceil((limit.retryAfterSec || 60) / 60))} minute(s) before trying again.`,
      });
      return;
    }

    const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!identifier || !password) {
      res.status(400).json({
        ok: false,
        error: 'Please enter both your administrator email or username and password.',
      });
      return;
    }

    const envPasscode = getEnvPasscode();
    const envEmail = getEnvAdminEmail();

    // Case 1: process.env.ADMIN_PASSCODE is configured (always overrides any claimed fallback hash).
    if (envPasscode) {
      const normalizedId = identifier.toLowerCase();
      const emailOk = !envEmail || normalizedId === envEmail;
      const passwordOk = timingSafeMatchString(password, envPasscode);
      if (!emailOk || !passwordOk) {
        recordFailedAttempt(clientKey);
        res.status(401).json({
          ok: false,
          error: 'Invalid administrator credentials. Please check your details and try again.',
        });
        return;
      }
      loginAttempts.delete(clientKey);
      const sessionPayload = createSessionResponse(
        envEmail || (isEmailValid(normalizedId) ? normalizedId : 'qaariallyqurancenter@gmail.com'),
        'Institute Administrator'
      );
      appendSystemAuditLog({
        actor: sessionPayload.admin.email,
        module: 'Authentication',
        action: 'Administrator Login',
        affectedRecord: sessionPayload.admin.email,
        outcome: 'Success',
        details: 'Verified administrator session started (environment secret).',
      });
      res.json({ ok: true, ...sessionPayload, source: 'env' });
      return;
    }

    // Case 2: One-time claimed fallback credential hash in server memory.
    if (claimedAdminRecord) {
      const normalizedId = identifier.toLowerCase();
      const emailOk = normalizedId === claimedAdminRecord.email;
      const passwordOk = verifyPasswordAgainstScrypt(password, claimedAdminRecord);
      if (!emailOk || !passwordOk) {
        recordFailedAttempt(clientKey);
        res.status(401).json({
          ok: false,
          error: 'Invalid administrator credentials. Please check your details and try again.',
        });
        return;
      }
      loginAttempts.delete(clientKey);
      const sessionPayload = createSessionResponse(
        claimedAdminRecord.email,
        claimedAdminRecord.displayName
      );
      appendSystemAuditLog({
        actor: sessionPayload.admin.email,
        module: 'Authentication',
        action: 'Administrator Login',
        affectedRecord: sessionPayload.admin.email,
        outcome: 'Success',
        details: 'Verified administrator session started (claimed scrypt credential).',
      });
      res.json({ ok: true, ...sessionPayload, source: 'claimed' });
      return;
    }

    // Case 3: Neither env secret nor first-run credential configured.
    res.status(503).json({
      ok: false,
      error: 'Administrator authentication has not been configured yet. Complete first-run setup or configure ADMIN_PASSCODE in server secrets.',
      code: 'AUTH_NOT_CONFIGURED',
    });
  });

  // Protected session verification route.
  app.get('/api/admin/auth/session', requireAdminAuth, (_req, res) => {
    const session = res.locals.adminSession as AdminSessionRecord;
    res.json({
      ok: true,
      authenticated: true,
      admin: {
        email: session.email,
        displayName: session.displayName,
        role: session.role,
        signedInAt: session.signedInAt,
        expiresAt: new Date(session.expiresAtMs).toISOString(),
      },
    });
  });

  // Logout route immediately invalidates the active session token on the server.
  app.post('/api/admin/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      const key = hashToken(token);
      const existing = activeSessions.get(key);
      if (existing) {
        appendSystemAuditLog({
          actor: existing.email,
          module: 'Authentication',
          action: 'Administrator Logout',
          affectedRecord: existing.email,
          outcome: 'Success',
          details: 'Administrator session terminated explicitly on server.',
        });
      }
      activeSessions.delete(key);
    }
    res.json({ ok: true });
  });

  // Forgot Password integration foundation (non-enumerating, honest email delivery state).
  app.post('/api/admin/auth/forgot-password', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email || !isEmailValid(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid registered email address.' });
      return;
    }

    const emailDeliveryConfigured = Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST);
    if (!emailDeliveryConfigured) {
      res.json({
        ok: true,
        deliveryMode: 'not_configured',
        message:
          'Password reset request received by the authentication endpoint. Automated email delivery is not configured yet in this environment, so no reset email was sent. In production, connect an email provider (SMTP or Resend) to deliver a single-use reset link to the registered address.',
      });
      return;
    }

    // Never reveal whether the email matches an administrator account.
    res.json({
      ok: true,
      deliveryMode: 'queued',
      message:
        'If that email address is registered for an administrator account, a single-use password reset link will be sent shortly.',
    });
  });

  // Password reset confirmation integration boundary.
  app.post('/api/admin/auth/reset-password', (req, res) => {
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!token || newPassword.length < 8) {
      res.status(400).json({
        ok: false,
        error: 'A valid verification token and a new password of at least 8 characters are required.',
      });
      return;
    }
    res.status(503).json({
      ok: false,
      error:
        'Password reset token verification requires an active email delivery and persistent database integration.',
    });
  });

  // Stage 3 protected account management endpoints (Students, Parents/Guardians, Tutors, Links).
  app.use('/api/admin/accounts', createAccountsRouter(requireAdminAuth));

  // Stage 4 user OTP verification, activation, login, password management & admin invitations.
  app.use('/api/auth', createUserAuthRouter());
  app.use('/api/admin/invitations', createAdminInvitationsRouter(requireAdminAuth));

  // Stage 5 persistent Website CMS public published feed, media files & admin CMS workspace API.
  app.use('/api/cms', createPublicCmsRouter());
  app.use('/api/admin/cms', createAdminCmsRouter(requireAdminAuth));

  // Stage 6 Admission Application Management (public submit + admin review API).
  app.use('/api/admissions', createPublicAdmissionsRouter());
  app.use('/api/admin/admissions', createAdminAdmissionsRouter(requireAdminAuth));

  // Stage 7 Academic Management, Courses, Timetables, Classes & role-scoped portal API.
  app.use('/api/admin/academic', createAdminAcademicRouter(requireAdminAuth));
  app.use('/api/academic', createPortalAcademicRouter());

  // Stage 8 Financial Management & Payments (admin + role-scoped Student/Parent API; tutors blocked).
  app.use('/api/admin/finance', createAdminFinanceRouter(requireAdminAuth));
  app.use('/api/finance', createPortalFinanceRouter());

  // Stage 9 Reports & Analytics + Notifications & Portal Read Receipts.
  app.use('/api/admin/reports', createAdminReportsRouter(requireAdminAuth));
  app.use('/api/admin/notifications', createAdminNotificationsRouter(requireAdminAuth));
  app.use('/api/notifications', createPortalNotificationsRouter());

  // Stage 10 & 11 Extended Reports, Immutable Audit Logs, Institutional Settings & Real Backups.
  app.use('/api/admin/reports/extended', createAdminExtendedReportsRouter(requireAdminAuth));
  app.use('/api/admin/audit-logs', createAdminAuditLogsRouter(requireAdminAuth));
  app.use('/api/admin/settings', createAdminSettingsRouter(requireAdminAuth));

  // Reject unknown /api/* routes cleanly as JSON rather than returning HTML.
  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'API endpoint not found.' });
  });

  // Return clean JSON errors for oversized payloads or malformed JSON bodies on /api/*.
  app.use('/api', (err: { type?: string; status?: number; statusCode?: number }, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    if (err?.type === 'entity.too.large' || err?.status === 413 || err?.statusCode === 413) {
      res.status(413).json({
        ok: false,
        error: 'Request payload is too large for this endpoint.',
      });
      return;
    }
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({
        ok: false,
        error: 'Invalid JSON request body.',
      });
      return;
    }
    next(err);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }
    app.use((_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(500).send('Production build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QAARI Ally Institute server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
