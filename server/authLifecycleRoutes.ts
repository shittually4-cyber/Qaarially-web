import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  type AccountCategory,
  appendAuditLog,
  cleanEmail,
  cleanText,
  isValidEmail,
  loadAccountsStore,
  saveAccountsStore,
} from './accountsStore.ts';
import {
  INVITATION_EXPIRY_MS,
  OTP_EXPIRY_MS,
  OTP_RESEND_COOLDOWN_MS,
  USER_SESSION_TTL_MS,
  VERIFICATION_TOKEN_TTL_MS,
  type OtpPurpose,
  appendAuthEvent,
  canRequestOtp,
  getEffectiveInvitationStatus,
  hashSecretSha256,
  hashUserPassword,
  issueOtpChallenge,
  loadAuthStore,
  revokeUserSessions,
  saveAuthStore,
  verifyOtpHash,
  verifyUserPassword,
} from './authLifecycleStore.ts';
import {
  buildAccountActivatedEmail,
  buildNewAccountInvitationEmail,
  buildOtpVerificationEmail,
  buildPasswordChangedEmail,
  buildPasswordResetEmail,
  getEmailServiceStatus,
  sendTransactionalEmail,
} from './emailService.ts';

type AuthMiddleware = (req: Request, res: Response, next: NextFunction) => void;

const ROLE_LABELS: Record<AccountCategory, string> = {
  students: 'Student',
  parents: 'Parent/Guardian',
  tutors: 'Tutor',
};

function getAdminActor(res: Response): string {
  const session = res.locals.adminSession as { displayName?: string; email?: string } | undefined;
  return session?.displayName || session?.email || 'Administrator';
}

function findAccountByEmail(email: string, preferredCategory?: AccountCategory) {
  const store = loadAccountsStore();
  const normalized = email.trim().toLowerCase();
  const categories: AccountCategory[] = preferredCategory
    ? [preferredCategory, ...(['students', 'parents', 'tutors'] as AccountCategory[]).filter((c) => c !== preferredCategory)]
    : ['students', 'parents', 'tutors'];

  for (const cat of categories) {
    const found = store[cat].find(
      (r) => String(r.email || '').toLowerCase() === normalized && r.accountStatus !== 'Archived'
    );
    if (found) return { store, category: cat, record: found };
  }
  return null;
}

function findAccountByIdentifier(identifier: string, preferredCategory?: AccountCategory) {
  const store = loadAccountsStore();
  const clean = identifier.trim();
  const lower = clean.toLowerCase();
  const categories: AccountCategory[] = preferredCategory
    ? [preferredCategory]
    : ['students', 'parents', 'tutors'];

  for (const cat of categories) {
    const found = store[cat].find(
      (r) =>
        String(r.email || '').toLowerCase() === lower ||
        String(r.accountId || '').toLowerCase() === lower
    );
    if (found) return { store, category: cat, record: found };
  }
  return null;
}

function findAccountByUserId(category: AccountCategory, userId: string) {
  const store = loadAccountsStore();
  const record = store[category].find((r) => r.id === userId);
  if (!record) return null;
  return { store, category, record };
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const tok = header.slice('Bearer '.length).trim();
  return tok.length > 0 ? tok : null;
}

/**
 * Helper used when creating an Invited account under Stage 3 Account Management.
 * Never returns raw OTPs or passwords; honestly reports email delivery outcome.
 */
export async function initiateAccountInvitation(params: {
  userId: string;
  accountId: string;
  category: AccountCategory;
  fullName: string;
  email: string;
  invitedBy: string;
  isResend?: boolean;
}) {
  const authStore = loadAuthStore();
  const nowIso = new Date().toISOString();
  const expiresAtIso = new Date(Date.now() + INVITATION_EXPIRY_MS).toISOString();
  const { rawOtp } = issueOtpChallenge(authStore, {
    userId: params.userId,
    category: params.category,
    email: params.email,
    purpose: 'activation',
  });

  const emailTemplate = buildNewAccountInvitationEmail({
    fullName: params.fullName,
    roleLabel: ROLE_LABELS[params.category],
    accountId: params.accountId,
    otp: rawOtp,
    expiresInMinutes: Math.round(OTP_EXPIRY_MS / 60000),
  });

  const delivery = await sendTransactionalEmail({
    to: params.email,
    subject: emailTemplate.subject,
    html: emailTemplate.html,
    text: emailTemplate.text,
  });

  let inv = authStore.invitations.find(
    (i) => i.userId === params.userId && i.category === params.category && i.status !== 'Cancelled'
  );
  if (inv) {
    inv.email = params.email.toLowerCase();
    inv.fullName = params.fullName;
    inv.status = 'Sent';
    inv.expiresAt = expiresAtIso;
    inv.deliveryStatus = delivery.deliveryMode;
    inv.deliveryNote =
      delivery.deliveryMode === 'sent'
        ? 'Invitation and 6-digit OTP email delivered.'
        : delivery.error || 'Email delivery not configured.';
    if (params.isResend) {
      inv.lastResentAt = nowIso;
      inv.resendCount += 1;
    } else {
      inv.invitedAt = nowIso;
    }
  } else {
    inv = {
      id: `inv-${crypto.randomUUID()}`,
      userId: params.userId,
      accountId: params.accountId,
      category: params.category,
      fullName: params.fullName,
      email: params.email.toLowerCase(),
      status: 'Sent',
      invitedAt: nowIso,
      expiresAt: expiresAtIso,
      invitedBy: params.invitedBy,
      deliveryStatus: delivery.deliveryMode,
      deliveryNote:
        delivery.deliveryMode === 'sent'
          ? 'Invitation and 6-digit OTP email delivered.'
          : delivery.error || 'Email delivery not configured.',
      lastResentAt: null,
      resendCount: 0,
      verifiedAt: null,
      activatedAt: null,
      cancelledAt: null,
    };
    authStore.invitations.unshift(inv);
  }

  appendAuthEvent(authStore, {
    actor: params.invitedBy,
    category: params.category,
    userId: params.userId,
    accountId: params.accountId,
    email: params.email.toLowerCase(),
    action: params.isResend ? 'Invitation Resent' : 'Invitation Created',
    details:
      delivery.deliveryMode === 'sent'
        ? 'Invitation email and single-use OTP delivered.'
        : `Invitation recorded (email delivery: ${delivery.deliveryMode}).`,
  });

  saveAuthStore(authStore);

  // Sync account's honest invitationDelivered flag without auto-activating.
  const accStore = loadAccountsStore();
  const acc = accStore[params.category].find((r) => r.id === params.userId);
  if (acc) {
    acc.invitationDelivered = delivery.delivered;
    if (acc.accountStatus === 'Unverified') {
      acc.accountStatus = 'Invited';
    }
    acc.updatedAt = nowIso;
    saveAccountsStore(accStore);
  }

  return { invitation: inv, delivery };
}

/** Public user verification, activation, login, and password management endpoints. */
export function createUserAuthRouter() {
  const router = express.Router();
  router.use(express.json({ limit: '32kb' }));

  router.get('/status', (_req, res) => {
    const emailStatus = getEmailServiceStatus();
    res.json({
      ok: true,
      emailDeliveryConfigured: emailStatus.configured,
      emailProvider: emailStatus.provider,
      setupHint: emailStatus.setupHint,
      otpExpirySeconds: Math.round(OTP_EXPIRY_MS / 1000),
      resendCooldownSeconds: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
    });
  });

  // Request a fresh 6-digit OTP for email verification / activation or password reset.
  router.post('/otp/request', async (req, res) => {
    const email = cleanEmail(req.body?.email);
    const purpose: OtpPurpose =
      req.body?.purpose === 'password_reset' ? 'password_reset' : 'activation';
    const preferredCategory = ['students', 'parents', 'tutors'].includes(req.body?.category)
      ? (req.body.category as AccountCategory)
      : undefined;

    if (!email || !isValidEmail(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid registered email address.' });
      return;
    }

    const authStore = loadAuthStore();
    const rateCheck = canRequestOtp(authStore, email, purpose);
    if (!rateCheck.allowed) {
      res.status(429).json({
        ok: false,
        error: rateCheck.reason,
        retryAfterSec: rateCheck.retryAfterSec,
      });
      return;
    }

    const accountMatch = findAccountByEmail(email, preferredCategory);
    if (!accountMatch) {
      // Non-enumerating safe response.
      saveAuthStore(authStore);
      const emailStatus = getEmailServiceStatus();
      res.json({
        ok: true,
        deliveryMode: emailStatus.configured ? 'sent' : 'not_configured',
        expiresInSeconds: Math.round(OTP_EXPIRY_MS / 1000),
        resendCooldownSeconds: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
        message: emailStatus.configured
          ? 'If an eligible account matches that email address, a 6-digit verification code has been sent.'
          : emailStatus.setupHint || 'Email delivery is not configured yet in this environment.',
      });
      return;
    }

    const { category, record } = accountMatch;
    if (record.accountStatus === 'Archived') {
      res.status(403).json({
        ok: false,
        error: 'This account has been archived. Please contact the institute administrator.',
      });
      return;
    }

    const { rawOtp } = issueOtpChallenge(authStore, {
      userId: record.id,
      category,
      email,
      purpose,
    });

    const tpl =
      purpose === 'password_reset'
        ? buildPasswordResetEmail({
            fullName: record.fullName,
            otp: rawOtp,
            expiresInMinutes: Math.round(OTP_EXPIRY_MS / 60000),
            initiatedByAdmin: false,
          })
        : buildOtpVerificationEmail({
            fullName: record.fullName,
            otp: rawOtp,
            expiresInMinutes: Math.round(OTP_EXPIRY_MS / 60000),
            purpose,
          });

    const delivery = await sendTransactionalEmail({
      to: email,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
    });

    appendAuthEvent(authStore, {
      actor: 'User Request',
      category,
      userId: record.id,
      accountId: record.accountId,
      email,
      action: purpose === 'password_reset' ? 'Password Reset OTP Requested' : 'Verification OTP Requested',
      details:
        delivery.deliveryMode === 'sent'
          ? 'Single-use 6-digit OTP emailed successfully.'
          : `OTP generated (delivery: ${delivery.deliveryMode}).`,
    });
    saveAuthStore(authStore);

    if (delivery.deliveryMode === 'not_configured') {
      res.status(503).json({
        ok: false,
        deliveryMode: 'not_configured',
        error:
          delivery.error ||
          'Automated email delivery is not configured yet. Configure RESEND_API_KEY in server secrets to deliver 6-digit OTP emails.',
      });
      return;
    }

    if (!delivery.delivered) {
      res.status(502).json({
        ok: false,
        deliveryMode: 'failed',
        error: delivery.error || 'Could not deliver verification email. Please try again later.',
      });
      return;
    }

    res.json({
      ok: true,
      deliveryMode: 'sent',
      expiresInSeconds: Math.round(OTP_EXPIRY_MS / 1000),
      resendCooldownSeconds: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
      message: 'A 6-digit verification code has been sent to your registered email address.',
    });
  });

  // Verify a 6-digit OTP. Marks emailVerified=true without auto-activating Suspended/Deactivated/Archived accounts.
  router.post('/otp/verify', (req, res) => {
    const email = cleanEmail(req.body?.email);
    const otp = cleanText(req.body?.otp, 10).replace(/\s+/g, '');
    const purpose: OtpPurpose =
      req.body?.purpose === 'password_reset' ? 'password_reset' : 'activation';

    if (!email || !isValidEmail(email)) {
      res.status(400).json({ ok: false, error: 'Please provide a valid email address.' });
      return;
    }
    if (!/^\d{6}$/.test(otp)) {
      res.status(400).json({ ok: false, error: 'Please enter the exact 6-digit verification code.' });
      return;
    }

    const authStore = loadAuthStore();
    const challenge = authStore.otpChallenges.find(
      (c) => c.email === email && c.purpose === purpose && !c.invalidated && !c.used
    );

    if (!challenge) {
      res.status(400).json({
        ok: false,
        error: 'No active verification code was found for this email. Please request a new code.',
      });
      return;
    }

    if (challenge.expiresAtMs <= Date.now()) {
      challenge.invalidated = true;
      saveAuthStore(authStore);
      res.status(400).json({
        ok: false,
        error: 'This verification code has expired. Please request a fresh 6-digit code.',
      });
      return;
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      challenge.invalidated = true;
      saveAuthStore(authStore);
      res.status(429).json({
        ok: false,
        error: 'Maximum verification attempts exceeded. Please request a new code.',
      });
      return;
    }

    const matched = verifyOtpHash(otp, challenge.salt, challenge.otpHash);
    if (!matched) {
      challenge.attempts += 1;
      const remaining = Math.max(0, challenge.maxAttempts - challenge.attempts);
      if (remaining === 0) challenge.invalidated = true;
      saveAuthStore(authStore);
      res.status(400).json({
        ok: false,
        error:
          remaining > 0
            ? `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Too many incorrect attempts. This code has been invalidated — please request a new one.',
      });
      return;
    }

    // Consume OTP immediately so it can never be reused.
    challenge.used = true;
    challenge.invalidated = true;

    const nowIso = new Date().toISOString();
    const verificationToken = crypto.randomBytes(32).toString('base64url');
    authStore.verificationTokens.push({
      tokenHash: hashSecretSha256(verificationToken),
      userId: challenge.userId,
      category: challenge.category,
      email,
      purpose,
      expiresAtMs: Date.now() + VERIFICATION_TOKEN_TTL_MS,
      used: false,
    });

    // Mark emailVerified on the account record WITHOUT changing Suspended/Deactivated/Archived status!
    const accMatch = findAccountByUserId(challenge.category, challenge.userId);
    let currentAccountStatus = 'Unverified';
    if (accMatch) {
      accMatch.record.emailVerified = true;
      accMatch.record.updatedAt = nowIso;
      currentAccountStatus = accMatch.record.accountStatus;
      saveAccountsStore(accMatch.store);
    }

    const inv = authStore.invitations.find(
      (i) => i.userId === challenge.userId && i.category === challenge.category && i.status === 'Sent'
    );
    if (inv && purpose === 'activation') {
      inv.status = 'Verified';
      inv.verifiedAt = nowIso;
    }

    appendAuthEvent(authStore, {
      actor: 'Email Verification',
      category: challenge.category,
      userId: challenge.userId,
      accountId: accMatch?.record.accountId || challenge.userId,
      email,
      action: 'Email Verified via OTP',
      details: `Email ownership verified for ${purpose}. Current account status: ${currentAccountStatus}.`,
    });
    saveAuthStore(authStore);

    const blockedFromActivation = ['Suspended', 'Deactivated', 'Archived'].includes(
      currentAccountStatus
    );
    if (purpose === 'activation' && blockedFromActivation) {
      res.status(403).json({
        ok: false,
        emailVerified: true,
        accountStatus: currentAccountStatus,
        error: `Your email has been verified, but this account is currently ${currentAccountStatus}. Portal access remains blocked until an administrator restores it.`,
      });
      return;
    }

    res.json({
      ok: true,
      emailVerified: true,
      verificationToken,
      purpose,
      accountStatus: currentAccountStatus,
      message: 'Email verified successfully. You may now set your password.',
    });
  });

  // Set initial password & activate eligible Invited/Unverified accounts.
  router.post('/activate', async (req, res) => {
    const verificationToken = cleanText(req.body?.verificationToken, 200);
    const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!verificationToken || newPassword.length < 8) {
      res.status(400).json({
        ok: false,
        error: 'A valid verification session and a password of at least 8 characters are required.',
      });
      return;
    }

    const authStore = loadAuthStore();
    const tokHash = hashSecretSha256(verificationToken);
    const tokRecord = authStore.verificationTokens.find(
      (t) =>
        t.tokenHash === tokHash &&
        t.purpose === 'activation' &&
        !t.used &&
        t.expiresAtMs > Date.now()
    );
    if (!tokRecord) {
      res.status(400).json({
        ok: false,
        error: 'Verification session expired or already used. Please verify your email again.',
      });
      return;
    }

    const accMatch = findAccountByUserId(tokRecord.category, tokRecord.userId);
    if (!accMatch) {
      res.status(404).json({ ok: false, error: 'Account record not found.' });
      return;
    }

    // Strict safeguard: never reactivate Suspended, Deactivated, or Archived accounts.
    if (['Suspended', 'Deactivated', 'Archived'].includes(accMatch.record.accountStatus)) {
      tokRecord.used = true;
      saveAuthStore(authStore);
      res.status(403).json({
        ok: false,
        error: `This account is currently ${accMatch.record.accountStatus} and cannot be activated automatically.`,
      });
      return;
    }

    tokRecord.used = true;
    const nowIso = new Date().toISOString();
    const { salt, hashHex } = hashUserPassword(newPassword);

    authStore.credentials = authStore.credentials.filter(
      (c) => !(c.userId === tokRecord.userId && c.category === tokRecord.category)
    );
    authStore.credentials.push({
      userId: tokRecord.userId,
      category: tokRecord.category,
      email: tokRecord.email,
      salt,
      hashHex,
      passwordUpdatedAt: nowIso,
    });

    accMatch.record.emailVerified = true;
    accMatch.record.accountStatus = 'Active';
    accMatch.record.updatedAt = nowIso;
    saveAccountsStore(accMatch.store);

    const inv = authStore.invitations.find(
      (i) =>
        i.userId === tokRecord.userId &&
        i.category === tokRecord.category &&
        (i.status === 'Sent' || i.status === 'Verified')
    );
    if (inv) {
      inv.status = 'Activated';
      inv.activatedAt = nowIso;
    }

    appendAuthEvent(authStore, {
      actor: 'Account Activation',
      category: tokRecord.category,
      userId: tokRecord.userId,
      accountId: accMatch.record.accountId,
      email: tokRecord.email,
      action: 'Account Activated',
      details: 'Initial password set and account status moved to Active.',
    });
    saveAuthStore(authStore);

    // Best-effort activation confirmation email (does not block activation).
    const tpl = buildAccountActivatedEmail({
      fullName: accMatch.record.fullName,
      roleLabel: ROLE_LABELS[tokRecord.category],
      accountId: accMatch.record.accountId,
    });
    await sendTransactionalEmail({
      to: tokRecord.email,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
    });

    res.json({
      ok: true,
      accountId: accMatch.record.accountId,
      accountStatus: 'Active',
      message: 'Your account is now activated. You may sign in with your new password.',
    });
  });

  // Portal login for Students, Parents/Guardians, and Tutors.
  router.post('/login', (req, res) => {
    const identifier = cleanText(req.body?.identifier, 180);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const preferredCategory = ['students', 'parents', 'tutors'].includes(req.body?.category)
      ? (req.body.category as AccountCategory)
      : undefined;

    if (!identifier || !password) {
      res.status(400).json({ ok: false, error: 'Please enter your ID or email address and password.' });
      return;
    }

    const match = findAccountByIdentifier(identifier, preferredCategory);
    if (!match) {
      res.status(401).json({ ok: false, error: 'Invalid credentials. Please check your details.' });
      return;
    }

    const authStore = loadAuthStore();
    const cred = authStore.credentials.find(
      (c) => c.userId === match.record.id && c.category === match.category
    );
    if (!cred || !verifyUserPassword(password, cred.salt, cred.hashHex)) {
      res.status(401).json({ ok: false, error: 'Invalid credentials. Please check your details.' });
      return;
    }

    // Strictly enforce account lifecycle rules on portal sign-in.
    if (match.record.accountStatus !== 'Active') {
      res.status(403).json({
        ok: false,
        accountStatus: match.record.accountStatus,
        error:
          match.record.accountStatus === 'Suspended'
            ? 'Your account is currently suspended. Portal access is blocked — please contact the institute administrator.'
            : match.record.accountStatus === 'Deactivated' || match.record.accountStatus === 'Archived'
            ? 'This account is inactive and cannot access the portal.'
            : 'Please complete email verification and account activation before signing in.',
      });
      return;
    }

    const rawToken = crypto.randomBytes(32).toString('base64url');
    const signedInAt = new Date().toISOString();
    const expiresAtMs = Date.now() + USER_SESSION_TTL_MS;
    authStore.userSessions.push({
      tokenHash: hashSecretSha256(rawToken),
      userId: match.record.id,
      accountId: match.record.accountId,
      category: match.category,
      email: match.record.email,
      fullName: match.record.fullName,
      signedInAt,
      expiresAtMs,
    });
    saveAuthStore(authStore);

    res.json({
      ok: true,
      token: rawToken,
      user: {
        userId: match.record.id,
        accountId: match.record.accountId,
        category: match.category,
        email: match.record.email,
        fullName: match.record.fullName,
        accountStatus: match.record.accountStatus,
        signedInAt,
        expiresAt: new Date(expiresAtMs).toISOString(),
      },
    });
  });

  router.get('/session', (req, res) => {
    const token = extractBearer(req);
    if (!token) {
      res.status(401).json({ ok: false, authenticated: false });
      return;
    }
    const authStore = loadAuthStore();
    const session = authStore.userSessions.find(
      (s) => s.tokenHash === hashSecretSha256(token) && s.expiresAtMs > Date.now()
    );
    if (!session) {
      res.status(401).json({ ok: false, authenticated: false });
      return;
    }
    // Re-verify live account status so suspended/deactivated users lose access immediately.
    const accMatch = findAccountByUserId(session.category, session.userId);
    if (!accMatch || accMatch.record.accountStatus !== 'Active') {
      res.status(403).json({
        ok: false,
        authenticated: false,
        error: 'Your account is no longer active.',
      });
      return;
    }
    res.json({
      ok: true,
      authenticated: true,
      user: {
        userId: session.userId,
        accountId: session.accountId,
        category: session.category,
        email: session.email,
        fullName: session.fullName,
        accountStatus: accMatch.record.accountStatus,
        signedInAt: session.signedInAt,
        expiresAt: new Date(session.expiresAtMs).toISOString(),
      },
    });
  });

  router.post('/logout', (req, res) => {
    const token = extractBearer(req);
    if (token) {
      const authStore = loadAuthStore();
      const targetHash = hashSecretSha256(token);
      authStore.userSessions = authStore.userSessions.filter((s) => s.tokenHash !== targetHash);
      saveAuthStore(authStore);
    }
    res.json({ ok: true });
  });

  // Password reset confirmation after OTP verification.
  router.post('/password/reset/confirm', async (req, res) => {
    const verificationToken = cleanText(req.body?.verificationToken, 200);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!verificationToken || newPassword.length < 8) {
      res.status(400).json({
        ok: false,
        error: 'A valid verification session and a new password of at least 8 characters are required.',
      });
      return;
    }

    const authStore = loadAuthStore();
    const tokHash = hashSecretSha256(verificationToken);
    const tokRecord = authStore.verificationTokens.find(
      (t) =>
        t.tokenHash === tokHash &&
        t.purpose === 'password_reset' &&
        !t.used &&
        t.expiresAtMs > Date.now()
    );
    if (!tokRecord) {
      res.status(400).json({
        ok: false,
        error: 'Password reset session expired or already used. Please request a new code.',
      });
      return;
    }

    tokRecord.used = true;
    const nowIso = new Date().toISOString();
    const { salt, hashHex } = hashUserPassword(newPassword);

    authStore.credentials = authStore.credentials.filter(
      (c) => !(c.userId === tokRecord.userId && c.category === tokRecord.category)
    );
    authStore.credentials.push({
      userId: tokRecord.userId,
      category: tokRecord.category,
      email: tokRecord.email,
      salt,
      hashHex,
      passwordUpdatedAt: nowIso,
    });
    revokeUserSessions(authStore, tokRecord.userId);

    const accMatch = findAccountByUserId(tokRecord.category, tokRecord.userId);
    appendAuthEvent(authStore, {
      actor: 'Password Reset',
      category: tokRecord.category,
      userId: tokRecord.userId,
      accountId: accMatch?.record.accountId || tokRecord.userId,
      email: tokRecord.email,
      action: 'Password Reset Completed',
      details: 'Password updated via verified OTP; previous active sessions revoked.',
    });
    saveAuthStore(authStore);

    if (accMatch) {
      const tpl = buildPasswordChangedEmail({ fullName: accMatch.record.fullName });
      await sendTransactionalEmail({
        to: tokRecord.email,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
      });
    }

    res.json({
      ok: true,
      message: 'Your password has been updated. You may now sign in with your new password.',
    });
  });

  // Authenticated user password change.
  router.post('/password/change', async (req, res) => {
    const token = extractBearer(req);
    if (!token) {
      res.status(401).json({ ok: false, error: 'Please sign in to change your password.' });
      return;
    }
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!currentPassword || newPassword.length < 8) {
      res.status(400).json({
        ok: false,
        error: 'Current password and a new password of at least 8 characters are required.',
      });
      return;
    }

    const authStore = loadAuthStore();
    const tokenHash = hashSecretSha256(token);
    const session = authStore.userSessions.find(
      (s) => s.tokenHash === tokenHash && s.expiresAtMs > Date.now()
    );
    if (!session) {
      res.status(401).json({ ok: false, error: 'Session expired. Please sign in again.' });
      return;
    }

    const cred = authStore.credentials.find(
      (c) => c.userId === session.userId && c.category === session.category
    );
    if (!cred || !verifyUserPassword(currentPassword, cred.salt, cred.hashHex)) {
      res.status(400).json({ ok: false, error: 'Current password is incorrect.' });
      return;
    }

    const { salt, hashHex } = hashUserPassword(newPassword);
    cred.salt = salt;
    cred.hashHex = hashHex;
    cred.passwordUpdatedAt = new Date().toISOString();
    revokeUserSessions(authStore, session.userId, tokenHash);

    appendAuthEvent(authStore, {
      actor: session.fullName,
      category: session.category,
      userId: session.userId,
      accountId: session.accountId,
      email: session.email,
      action: 'Password Changed',
      details: 'User changed password from account settings; other sessions revoked.',
    });
    saveAuthStore(authStore);

    const tpl = buildPasswordChangedEmail({ fullName: session.fullName });
    await sendTransactionalEmail({
      to: session.email,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
    });

    res.json({ ok: true, message: 'Password updated successfully.' });
  });

  return router;
}

/** Administrator-only invitation & password-reset initiation endpoints. */
export function createAdminInvitationsRouter(requireAdminAuth: AuthMiddleware) {
  const router = express.Router();
  router.use(requireAdminAuth);
  router.use(express.json({ limit: '32kb' }));

  router.get('/overview', (_req, res) => {
    const accStore = loadAccountsStore();
    const authStore = loadAuthStore();
    const emailStatus = getEmailServiceStatus();

    const rows: Array<Record<string, unknown>> = [];
    for (const category of ['students', 'parents', 'tutors'] as AccountCategory[]) {
      for (const rec of accStore[category]) {
        if (rec.accountStatus === 'Archived') continue;
        const inv = authStore.invitations.find(
          (i) => i.userId === rec.id && i.category === category
        );
        const hasPassword = authStore.credentials.some(
          (c) => c.userId === rec.id && c.category === category
        );
        const effectiveStatus = inv ? getEffectiveInvitationStatus(inv) : 'Awaiting Invitation';
        rows.push({
          userId: rec.id,
          accountId: rec.accountId,
          category,
          fullName: rec.fullName,
          email: rec.email || '',
          accountStatus: rec.accountStatus,
          emailVerified: Boolean(rec.emailVerified),
          hasPasswordSet: hasPassword,
          invitationId: inv?.id || null,
          invitationStatus: effectiveStatus,
          deliveryStatus: inv?.deliveryStatus || 'pending',
          deliveryNote: inv?.deliveryNote || '',
          invitedAt: inv?.invitedAt || null,
          expiresAt: inv?.expiresAt || null,
          lastResentAt: inv?.lastResentAt || null,
          resendCount: inv?.resendCount || 0,
          verifiedAt: inv?.verifiedAt || null,
          activatedAt: inv?.activatedAt || null,
        });
      }
    }

    res.json({
      ok: true,
      emailService: emailStatus,
      accounts: rows,
      recentEvents: authStore.events.slice(0, 30),
    });
  });

  router.post('/send', async (req, res) => {
    const category = req.body?.category as AccountCategory;
    const userId = cleanText(req.body?.userId, 120);
    if (!['students', 'parents', 'tutors'].includes(category) || !userId) {
      res.status(400).json({ ok: false, error: 'Valid account category and user ID are required.' });
      return;
    }

    const match = findAccountByUserId(category, userId);
    if (!match) {
      res.status(404).json({ ok: false, error: 'Account record not found.' });
      return;
    }
    if (!match.record.email || !isValidEmail(match.record.email)) {
      res.status(400).json({
        ok: false,
        error: 'Add a valid email address to this account before sending an invitation.',
      });
      return;
    }
    if (['Suspended', 'Deactivated', 'Archived'].includes(match.record.accountStatus)) {
      res.status(409).json({
        ok: false,
        error: `Cannot invite an account whose status is ${match.record.accountStatus}.`,
      });
      return;
    }

    const actor = getAdminActor(res);
    const { invitation, delivery } = await initiateAccountInvitation({
      userId: match.record.id,
      accountId: match.record.accountId,
      category,
      fullName: match.record.fullName,
      email: match.record.email,
      invitedBy: actor,
      isResend: Boolean(req.body?.isResend),
    });

    appendAuditLog(match.store, {
      actor,
      category,
      action: req.body?.isResend ? 'Invitation Resent' : 'Invitation Sent',
      targetId: match.record.id,
      targetLabel: `${match.record.fullName} (${match.record.accountId})`,
      details:
        delivery.deliveryMode === 'sent'
          ? 'Invitation and 6-digit OTP email sent via Resend.'
          : `Invitation recorded (${delivery.deliveryMode}): email service not yet configured.`,
    });
    saveAccountsStore(match.store);

    res.json({
      ok: true,
      invitation,
      delivery,
    });
  });

  router.post('/:id/cancel', (req, res) => {
    const authStore = loadAuthStore();
    const inv = authStore.invitations.find((i) => i.id === req.params.id);
    if (!inv) {
      res.status(404).json({ ok: false, error: 'Invitation record not found.' });
      return;
    }
    if (inv.status === 'Activated') {
      res.status(409).json({ ok: false, error: 'Activated accounts cannot have their invitation cancelled.' });
      return;
    }

    const nowIso = new Date().toISOString();
    inv.status = 'Cancelled';
    inv.cancelledAt = nowIso;
    // Invalidate all active activation OTPs for this user.
    for (const ch of authStore.otpChallenges) {
      if (ch.userId === inv.userId && ch.purpose === 'activation' && !ch.used) {
        ch.invalidated = true;
      }
    }

    appendAuthEvent(authStore, {
      actor: getAdminActor(res),
      category: inv.category,
      userId: inv.userId,
      accountId: inv.accountId,
      email: inv.email,
      action: 'Invitation Cancelled',
      details: 'Outstanding invitation and active OTP codes invalidated by administrator.',
    });
    saveAuthStore(authStore);

    res.json({ ok: true, invitation: inv });
  });

  router.post('/admin-reset-password', async (req, res) => {
    const category = req.body?.category as AccountCategory;
    const userId = cleanText(req.body?.userId, 120);
    if (!['students', 'parents', 'tutors'].includes(category) || !userId) {
      res.status(400).json({ ok: false, error: 'Valid account category and user ID are required.' });
      return;
    }

    const match = findAccountByUserId(category, userId);
    if (!match) {
      res.status(404).json({ ok: false, error: 'Account record not found.' });
      return;
    }
    if (!match.record.email || !isValidEmail(match.record.email)) {
      res.status(400).json({ ok: false, error: 'This account does not have a valid email address.' });
      return;
    }

    const authStore = loadAuthStore();
    const { rawOtp } = issueOtpChallenge(authStore, {
      userId: match.record.id,
      category,
      email: match.record.email,
      purpose: 'password_reset',
    });

    const tpl = buildPasswordResetEmail({
      fullName: match.record.fullName,
      otp: rawOtp,
      expiresInMinutes: Math.round(OTP_EXPIRY_MS / 60000),
      initiatedByAdmin: true,
    });
    const delivery = await sendTransactionalEmail({
      to: match.record.email,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
    });

    appendAuthEvent(authStore, {
      actor: getAdminActor(res),
      category,
      userId: match.record.id,
      accountId: match.record.accountId,
      email: match.record.email,
      action: 'Admin Initiated Password Reset',
      details:
        delivery.deliveryMode === 'sent'
          ? 'Single-use password reset OTP email sent.'
          : `Reset code generated (email delivery: ${delivery.deliveryMode}).`,
    });
    saveAuthStore(authStore);

    res.json({
      ok: true,
      delivery,
      message:
        delivery.deliveryMode === 'sent'
          ? 'Password reset verification code emailed to the user.'
          : delivery.error || 'Email delivery is not configured yet, so no reset email was sent.',
    });
  });

  return router;
}
