import crypto from 'node:crypto';
import fs from 'node:fs';
import express, { type Request, type Response, type RequestHandler } from 'express';
import { cleanEmail, cleanStringArray, cleanText, isValidEmail, loadAccountsStore } from './accountsStore.ts';
import {
  MAX_DOCS_PER_APPLICATION,
  computeAdmissionsSummary,
  deleteAdmissionDocumentFile,
  generateAdmissionReferenceCode,
  isValidAdmissionStatus,
  loadAdmissionsStore,
  resolveSafeDocPath,
  sanitizeCsvCell,
  saveAdmissionDocument,
  saveAdmissionsStore,
  type AdmissionApplicationRecord,
  type AdmissionDocumentMeta,
} from './admissionsStore.ts';
import {
  buildAdmissionReceivedEmail,
  buildAdmissionStatusEmail,
  sendTransactionalEmail,
} from './emailService.ts';

// Lightweight per-IP rate limiting for public admission submissions (10 per 15 min).
const SUBMISSION_WINDOW_MS = 15 * 60 * 1000;
const MAX_SUBMISSIONS_PER_WINDOW = 10;
const submissionRateMap = new Map<string, number[]>();

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0];
  return (raw || req.socket.remoteAddress || 'unknown').trim();
}

function checkSubmissionRate(ip: string): boolean {
  const now = Date.now();
  const windowStart = now - SUBMISSION_WINDOW_MS;
  const recent = (submissionRateMap.get(ip) || []).filter((ts) => ts > windowStart);
  if (recent.length >= MAX_SUBMISSIONS_PER_WINDOW) {
    submissionRateMap.set(ip, recent);
    return false;
  }
  recent.push(now);
  submissionRateMap.set(ip, recent);
  return true;
}

function getAdminActor(res: Response): string {
  return String(res.locals.adminSession?.email || 'Administrator');
}

export function createPublicAdmissionsRouter() {
  const router = express.Router();
  router.use(express.json({ limit: '4mb' }));

  // Submit a new admission application (never auto-creates or auto-activates a student account).
  router.post('/', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkSubmissionRate(ip)) {
      res.status(429).json({
        ok: false,
        error: 'Too many admission submissions from this connection. Please wait a few minutes and try again.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, any>;
    const fullName = cleanText(body.fullName, 140);
    const dateOfBirth = cleanText(body.dateOfBirth, 30);
    const gender = cleanText(body.gender, 40);
    const nationality = cleanText(body.nationality, 80);
    const country = cleanText(body.country, 80);
    const stateAndCity = cleanText(body.stateAndCity, 120);
    const residentialAddress = cleanText(body.residentialAddress, 320);
    const email = cleanEmail(body.email);
    const phone = cleanText(body.phone, 50);
    const whatsapp = cleanText(body.whatsapp, 50);

    if (!fullName || !email || !isValidEmail(email)) {
      res.status(400).json({
        ok: false,
        error: 'Please provide the applicant full name and a valid email address.',
      });
      return;
    }
    if (!dateOfBirth || !gender || !country || !phone) {
      res.status(400).json({
        ok: false,
        error: 'Please complete date of birth, gender, country, and phone number.',
      });
      return;
    }

    const selectedCourseIds = cleanStringArray(body.selectedCourseIds, 12, 80);
    const selectedCourseTitles = cleanStringArray(body.selectedCourseTitles, 12, 140);
    if (selectedCourseIds.length === 0 && selectedCourseTitles.length === 0) {
      res.status(400).json({
        ok: false,
        error: 'Please select at least one course or programme of interest.',
      });
      return;
    }

    const classFormatRaw = cleanText(body.classFormat, 30);
    const classFormat =
      classFormatRaw === 'Physical' || classFormatRaw === 'Hybrid' ? classFormatRaw : 'Online';
    const classModeRaw = cleanText(body.classMode, 30);
    const classMode = classModeRaw === 'Group' ? 'Group' : 'Individual';

    // Handle optional supporting documents safely.
    const uploadedDocs: AdmissionDocumentMeta[] = [];
    const rawDocs = Array.isArray(body.supportingDocs) ? body.supportingDocs : [];
    if (rawDocs.length > MAX_DOCS_PER_APPLICATION) {
      res.status(400).json({
        ok: false,
        error: `A maximum of ${MAX_DOCS_PER_APPLICATION} supporting documents may be attached.`,
      });
      return;
    }

    for (const doc of rawDocs) {
      const saved = saveAdmissionDocument({
        originalName: doc?.originalName,
        mimeType: doc?.mimeType,
        dataUrl: doc?.dataUrl,
      });
      if (!saved.ok) {
        // Roll back any docs already saved for this failed request.
        for (const prev of uploadedDocs) {
          deleteAdmissionDocumentFile(prev.storedFileName);
        }
        res.status(400).json({ ok: false, error: saved.error });
        return;
      }
      uploadedDocs.push(saved.meta);
    }

    const sponsorshipRaw = body.sponsorship && typeof body.sponsorship === 'object' ? body.sponsorship : {};
    const hasSponsor = Boolean(sponsorshipRaw.hasSponsor);

    const store = loadAdmissionsStore();
    const referenceCode = generateAdmissionReferenceCode(store);
    const nowIso = new Date().toISOString();

    const record: AdmissionApplicationRecord = {
      id: `adm-${crypto.randomUUID()}`,
      referenceCode,
      submittedAt: nowIso,
      updatedAt: nowIso,
      status: 'Pending',

      fullName,
      dateOfBirth,
      gender,
      nationality,
      country,
      stateAndCity,
      residentialAddress,
      email,
      phone,
      whatsapp,

      previousQuranExperience: cleanText(body.previousQuranExperience, 1000),
      currentReadingAbility: cleanText(body.currentReadingAbility, 300),
      currentMemorizationLevel: cleanText(body.currentMemorizationLevel, 300),
      previousIslamicEducation: cleanText(body.previousIslamicEducation, 1000),
      otherEducationalExperience: cleanText(body.otherEducationalExperience, 1000),

      selectedCourseIds,
      selectedCourseTitles: selectedCourseTitles.length ? selectedCourseTitles : selectedCourseIds,
      learningGoals: cleanText(body.learningGoals, 1500),
      classFormat,
      classMode,
      preferredDays: cleanStringArray(body.preferredDays, 10, 40),
      preferredTimes: cleanText(body.preferredTimes, 200),
      additionalInfo: cleanText(body.additionalInfo, 1500),

      sponsorship: hasSponsor
        ? {
            hasSponsor: true,
            sponsorType: cleanText(sponsorshipRaw.sponsorType, 80),
            sponsorName: cleanText(sponsorshipRaw.sponsorName, 140),
            sponsorRelationship: cleanText(sponsorshipRaw.sponsorRelationship, 80),
            sponsorEmail: cleanEmail(sponsorshipRaw.sponsorEmail),
            sponsorPhone: cleanText(sponsorshipRaw.sponsorPhone, 50),
            billingPreference: cleanText(sponsorshipRaw.billingPreference, 120),
          }
        : { hasSponsor: false },

      supportingDocs: uploadedDocs,
      internalNotes: [],
      statusHistory: [
        {
          id: `hst-${crypto.randomUUID()}`,
          fromStatus: null,
          toStatus: 'Pending',
          changedBy: 'Applicant Submission',
          changedAt: nowIso,
          reason: 'Online admission application submitted.',
        },
      ],
      decision: null,
      linkedStudentAccountId: null,
      linkedAt: null,
      linkedBy: null,
    };

    store.applications.unshift(record);
    saveAdmissionsStore(store);

    // Optional confirmation email (honestly reports not_configured when RESEND_API_KEY is absent).
    const emailPayload = buildAdmissionReceivedEmail({
      fullName: record.fullName,
      referenceCode: record.referenceCode,
      courses: record.selectedCourseTitles,
      submittedAt: record.submittedAt,
    });
    const emailDelivery = await sendTransactionalEmail({
      to: record.email,
      ...emailPayload,
    });

    // Return ONLY applicant-facing confirmation fields (never internal notes or full records).
    res.status(201).json({
      ok: true,
      referenceCode: record.referenceCode,
      submittedAt: record.submittedAt,
      status: record.status,
      emailDelivery: {
        deliveryMode: emailDelivery.deliveryMode,
        delivered: emailDelivery.delivered,
      },
    });
  });

  return router;
}

export function createAdminAdmissionsRouter(requireAdminAuth: RequestHandler) {
  const router = express.Router();
  // Enforce authentication before parsing larger JSON bodies.
  router.use(requireAdminAuth);
  router.use(express.json({ limit: '4mb' }));

  // Overview counts and recent applications.
  router.get('/summary', (_req: Request, res: Response) => {
    const store = loadAdmissionsStore();
    res.json({ ok: true, summary: computeAdmissionsSummary(store) });
  });

  // CSV export (neutralizes spreadsheet formula injection).
  router.get('/export.csv', (req: Request, res: Response) => {
    const store = loadAdmissionsStore();
    const statusFilter = cleanText(req.query.status, 40);
    const courseFilter = cleanText(req.query.course, 100).toLowerCase();
    const rows = store.applications.filter((app) => {
      if (statusFilter && statusFilter !== 'All' && app.status !== statusFilter) return false;
      if (
        courseFilter &&
        !app.selectedCourseIds.some((id) => id.toLowerCase().includes(courseFilter)) &&
        !app.selectedCourseTitles.some((t) => t.toLowerCase().includes(courseFilter))
      ) {
        return false;
      }
      return true;
    });

    const headers = [
      'Reference Code',
      'Submitted At',
      'Status',
      'Full Name',
      'Email',
      'Phone',
      'Country',
      'City/State',
      'Courses',
      'Format',
      'Mode',
      'Reading Ability',
      'Memorization Level',
      'Has Sponsor',
      'Linked Student ID',
      'Decided By',
      'Decided At',
    ];

    const lines = [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map((a) =>
        [
          a.referenceCode,
          a.submittedAt,
          a.status,
          a.fullName,
          a.email,
          a.phone,
          a.country,
          a.stateAndCity,
          a.selectedCourseTitles.join('; '),
          a.classFormat,
          a.classMode,
          a.currentReadingAbility,
          a.currentMemorizationLevel,
          a.sponsorship?.hasSponsor ? 'Yes' : 'No',
          a.linkedStudentAccountId || '',
          a.decision?.decidedBy || '',
          a.decision?.decidedAt || '',
        ]
          .map(sanitizeCsvCell)
          .join(',')
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="qaari-admissions-export.csv"');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(lines.join('\r\n'));
  });

  // List applications with search & filtering.
  router.get('/', (req: Request, res: Response) => {
    const store = loadAdmissionsStore();
    const search = cleanText(req.query.search, 120).toLowerCase();
    const status = cleanText(req.query.status, 40);
    const course = cleanText(req.query.course, 100).toLowerCase();
    const dateFrom = cleanText(req.query.dateFrom, 30);
    const dateTo = cleanText(req.query.dateTo, 30);

    const filtered = store.applications.filter((app) => {
      if (status && status !== 'All' && app.status !== status) return false;
      if (course && course !== 'all') {
        const matchesCourse =
          app.selectedCourseIds.some((id) => id.toLowerCase() === course) ||
          app.selectedCourseTitles.some((title) => title.toLowerCase().includes(course));
        if (!matchesCourse) return false;
      }
      if (dateFrom) {
        const fromMs = new Date(`${dateFrom}T00:00:00.000Z`).getTime();
        if (!Number.isNaN(fromMs) && new Date(app.submittedAt).getTime() < fromMs) return false;
      }
      if (dateTo) {
        const toMs = new Date(`${dateTo}T23:59:59.999Z`).getTime();
        if (!Number.isNaN(toMs) && new Date(app.submittedAt).getTime() > toMs) return false;
      }
      if (search) {
        const haystack = `${app.referenceCode} ${app.fullName} ${app.email} ${app.phone} ${app.country}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    res.json({
      ok: true,
      applications: filtered,
      summary: computeAdmissionsSummary(store),
    });
  });

  // Single application full review record.
  router.get('/:id', (req: Request, res: Response) => {
    const store = loadAdmissionsStore();
    const app = store.applications.find((a) => a.id === req.params.id);
    if (!app) {
      res.status(404).json({ ok: false, error: 'Admission application not found.' });
      return;
    }
    res.json({ ok: true, application: app });
  });

  // Download attached supporting document safely (always attachment + nosniff).
  router.get('/:id/docs/:filename', (req: Request, res: Response) => {
    const store = loadAdmissionsStore();
    const app = store.applications.find((a) => a.id === req.params.id);
    if (!app) {
      res.status(404).json({ ok: false, error: 'Admission application not found.' });
      return;
    }
    const docMeta = app.supportingDocs.find((d) => d.storedFileName === req.params.filename);
    if (!docMeta) {
      res.status(404).json({ ok: false, error: 'Supporting document not found.' });
      return;
    }
    const safePath = resolveSafeDocPath(docMeta.storedFileName);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ ok: false, error: 'Supporting document file is unavailable on disk.' });
      return;
    }
    res.setHeader('Content-Type', docMeta.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${docMeta.originalName.replace(/"/g, '')}"`
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(safePath);
  });

  // Add internal administrative note (strictly admin-only).
  router.post('/:id/notes', (req: Request, res: Response) => {
    const note = cleanText(req.body?.note, 2000);
    if (!note) {
      res.status(400).json({ ok: false, error: 'Please enter an administrative note.' });
      return;
    }
    const store = loadAdmissionsStore();
    const app = store.applications.find((a) => a.id === req.params.id);
    if (!app) {
      res.status(404).json({ ok: false, error: 'Admission application not found.' });
      return;
    }
    app.internalNotes.unshift({
      id: `note-${crypto.randomUUID()}`,
      author: getAdminActor(res),
      createdAt: new Date().toISOString(),
      note,
    });
    app.updatedAt = new Date().toISOString();
    saveAdmissionsStore(store);
    res.status(201).json({ ok: true, application: app });
  });

  // Update application status / record decision / request additional information.
  // Approval NEVER auto-creates or auto-activates a student account.
  router.patch('/:id/status', async (req: Request, res: Response) => {
    const nextStatus = req.body?.status;
    if (!isValidAdmissionStatus(nextStatus)) {
      res.status(400).json({ ok: false, error: 'Invalid admission status specified.' });
      return;
    }
    const reason = cleanText(req.body?.reason, 1000);
    const applicantMessage = cleanText(req.body?.applicantMessage, 1500);
    const rejectionReason = cleanText(req.body?.rejectionReason, 1000);
    const notifyApplicant = Boolean(req.body?.notifyApplicant);

    if (nextStatus === 'Rejected' && !rejectionReason && !reason) {
      res.status(400).json({
        ok: false,
        error: 'Please record an internal rejection reason before rejecting an application.',
      });
      return;
    }

    const store = loadAdmissionsStore();
    const app = store.applications.find((a) => a.id === req.params.id);
    if (!app) {
      res.status(404).json({ ok: false, error: 'Admission application not found.' });
      return;
    }

    const actor = getAdminActor(res);
    const nowIso = new Date().toISOString();
    const prevStatus = app.status;
    app.status = nextStatus;
    app.updatedAt = nowIso;

    app.statusHistory.unshift({
      id: `hst-${crypto.randomUUID()}`,
      fromStatus: prevStatus,
      toStatus: nextStatus,
      changedBy: actor,
      changedAt: nowIso,
      reason: reason || (nextStatus === 'Rejected' ? rejectionReason : undefined),
      applicantMessage: applicantMessage || undefined,
    });

    if (nextStatus === 'Approved' || nextStatus === 'Rejected') {
      app.decision = {
        outcome: nextStatus,
        decidedBy: actor,
        decidedAt: nowIso,
        rejectionReason: nextStatus === 'Rejected' ? rejectionReason || reason : undefined,
        internalSummary: reason || undefined,
      };
    }

    saveAdmissionsStore(store);

    let emailDelivery: { deliveryMode: string; delivered: boolean; error?: string } | null = null;
    if (notifyApplicant) {
      const payload = buildAdmissionStatusEmail({
        fullName: app.fullName,
        referenceCode: app.referenceCode,
        status: nextStatus,
        applicantMessage: applicantMessage || undefined,
      });
      const result = await sendTransactionalEmail({
        to: app.email,
        ...payload,
      });
      emailDelivery = {
        deliveryMode: result.deliveryMode,
        delivered: result.delivered,
        error: result.error,
      };
    }

    res.json({
      ok: true,
      application: app,
      summary: computeAdmissionsSummary(store),
      emailDelivery,
    });
  });

  // Link an explicitly created Student Account ID to an approved application to prevent duplicate accounts.
  router.post('/:id/link-student', (req: Request, res: Response) => {
    const studentAccountId = cleanText(req.body?.studentAccountId, 80);
    if (!studentAccountId) {
      res.status(400).json({ ok: false, error: 'A valid student account ID is required.' });
      return;
    }

    const store = loadAdmissionsStore();
    const app = store.applications.find((a) => a.id === req.params.id);
    if (!app) {
      res.status(404).json({ ok: false, error: 'Admission application not found.' });
      return;
    }
    if (app.linkedStudentAccountId && app.linkedStudentAccountId !== studentAccountId) {
      res.status(409).json({
        ok: false,
        error: `This application is already linked to student account ${app.linkedStudentAccountId}.`,
      });
      return;
    }

    const accountsStore = loadAccountsStore();
    const studentExists = accountsStore.students.some(
      (s) => s.id === studentAccountId || s.accountId === studentAccountId
    );
    if (!studentExists) {
      res.status(404).json({ ok: false, error: 'Referenced student account was not found.' });
      return;
    }

    const matchedStudent = accountsStore.students.find(
      (s) => s.id === studentAccountId || s.accountId === studentAccountId
    );
    const canonicalId = String(matchedStudent?.accountId || studentAccountId);
    const actor = getAdminActor(res);
    const nowIso = new Date().toISOString();

    app.linkedStudentAccountId = canonicalId;
    app.linkedAt = nowIso;
    app.linkedBy = actor;
    app.updatedAt = nowIso;
    app.statusHistory.unshift({
      id: `hst-${crypto.randomUUID()}`,
      fromStatus: app.status,
      toStatus: app.status,
      changedBy: actor,
      changedAt: nowIso,
      reason: `Linked explicitly created student account ${canonicalId}.`,
    });

    saveAdmissionsStore(store);
    res.json({ ok: true, application: app });
  });

  return router;
}
