import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import { cleanStringArray, cleanText, loadAccountsStore, type AccountCategory } from './accountsStore.ts';
import { loadAcademicStore } from './academicStore.ts';
import { loadAdmissionsStore, sanitizeCsvCell } from './admissionsStore.ts';
import { hashSecretSha256, loadAuthStore } from './authLifecycleStore.ts';
import {
  buildInstitutionalAnnouncementEmail,
  getEmailServiceStatus,
  sendTransactionalEmail,
} from './emailService.ts';
import { fromMinorUnits, getTodayYmd, isValidDateYmd, loadFinanceStore, recalculateAllFees, toMinorUnits } from './financeStore.ts';
import {
  appendDeliveryLog,
  generateNotificationRef,
  isUserTargetedByNotification,
  loadNotificationsStore,
  promoteDueScheduledNotifications,
  saveNotificationsStore,
  type NotificationAudience,
  type NotificationCategory,
  type NotificationRecord,
} from './notificationsStore.ts';

function getAdminActor(res: Response): string {
  return String(res.locals.adminSession?.email || 'Administrator');
}

function inRange(dateStr: string | undefined, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (!dateStr) return false;
  const ymd = dateStr.slice(0, 10);
  if (from && isValidDateYmd(from) && ymd < from) return false;
  if (to && isValidDateYmd(to) && ymd > to) return false;
  return true;
}

const VALID_AUDIENCES: NotificationAudience[] = [
  'All',
  'Students',
  'Parents',
  'Tutors',
  'Specific Users',
];
const VALID_CATEGORIES: NotificationCategory[] = [
  'General Announcement',
  'Admission Update',
  'Schedule Change',
  'Report Published',
  'Tuition Reminder',
  'Academic Notice',
];

function computeInstitutionalReport(dateFrom: string, dateTo: string) {
  const accounts = loadAccountsStore();
  const admissions = loadAdmissionsStore();
  const academic = loadAcademicStore();
  const finance = loadFinanceStore();
  recalculateAllFees(finance);

  const nonArchivedStudents = accounts.students.filter((s) => s.accountStatus !== 'Archived');
  const activeStudents = nonArchivedStudents.filter((s) => s.accountStatus === 'Active');
  const enrolledAcademicStudents = nonArchivedStudents.filter((s) => s.academicStatus === 'Enrolled');
  const completedStudents = nonArchivedStudents.filter((s) => s.academicStatus === 'Completed');
  const withdrawnStudents = nonArchivedStudents.filter((s) => s.academicStatus === 'Withdrawn');

  const retainedDenominator = enrolledAcademicStudents.length + completedStudents.length + withdrawnStudents.length;
  const retentionRatePercent =
    retainedDenominator > 0
      ? Math.round(((enrolledAcademicStudents.length + completedStudents.length) / retainedDenominator) * 100)
      : 0;

  // Admissions funnel
  const filteredApps = admissions.applications.filter((a) => inRange(a.submittedAt, dateFrom, dateTo));
  const admissionsFunnel = {
    total: filteredApps.length,
    pending: filteredApps.filter((a) => a.status === 'Pending').length,
    underReview: filteredApps.filter((a) => a.status === 'Under Review').length,
    awaitingInfo: filteredApps.filter((a) => a.status === 'Awaiting Information').length,
    approved: filteredApps.filter((a) => a.status === 'Approved').length,
    rejected: filteredApps.filter((a) => a.status === 'Rejected').length,
    convertedToStudent: filteredApps.filter((a) => Boolean(a.linkedStudentAccountId)).length,
  };

  // Course distribution (real enrolments + active classes)
  const courseDistribution = academic.courses.map((course) => {
    const activeEnrolments = academic.enrolments.filter(
      (e) => e.courseId === course.id && e.status === 'Active' && inRange(e.enrolmentDate, dateFrom, dateTo)
    ).length;
    const totalEnrolments = academic.enrolments.filter(
      (e) => e.courseId === course.id && inRange(e.enrolmentDate, dateFrom, dateTo)
    ).length;
    const classesCount = academic.classes.filter((c) => c.courseId === course.id).length;
    return {
      courseId: course.id,
      code: course.code,
      title: course.title,
      category: course.category,
      active: course.active,
      activeEnrolments,
      totalEnrolments,
      classesCount,
    };
  });

  // Attendance trend summary
  const filteredAttendance = academic.attendanceRecords.filter((a) => inRange(a.date, dateFrom, dateTo));
  const attCounts = {
    total: filteredAttendance.length,
    present: filteredAttendance.filter((a) => a.status === 'Present').length,
    absent: filteredAttendance.filter((a) => a.status === 'Absent').length,
    late: filteredAttendance.filter((a) => a.status === 'Late').length,
    excused: filteredAttendance.filter((a) => a.status === 'Excused').length,
  };
  const attendanceRatePercent =
    attCounts.total > 0
      ? Math.round(((attCounts.present + attCounts.late) / attCounts.total) * 100)
      : 0;

  // Attendance grouped by month
  const attByMonth = new Map<string, { present: number; absent: number; late: number; excused: number; total: number }>();
  for (const rec of filteredAttendance) {
    const ym = rec.date.slice(0, 7);
    const cur = attByMonth.get(ym) || { present: 0, absent: 0, late: 0, excused: 0, total: 0 };
    cur.total += 1;
    if (rec.status === 'Present') cur.present += 1;
    if (rec.status === 'Absent') cur.absent += 1;
    if (rec.status === 'Late') cur.late += 1;
    if (rec.status === 'Excused') cur.excused += 1;
    attByMonth.set(ym, cur);
  }

  // Tutor session completion & workload
  const tutorMetrics = accounts.tutors
    .filter((t) => t.accountStatus !== 'Archived')
    .map((tutor) => {
      const assignedClasses = academic.classes.filter((c) => c.tutorId === tutor.id);
      const assignedSlots = academic.timetableEntries.filter((tt) => tt.tutorId === tutor.id);
      const completedSlots = assignedSlots.filter((tt) => tt.status === 'Completed').length;
      const cancelledSlots = assignedSlots.filter((tt) => tt.status === 'Cancelled').length;
      const scheduledActive = assignedSlots.filter((tt) => tt.status !== 'Cancelled').length;
      const completionRatePercent =
        scheduledActive > 0 ? Math.round((completedSlots / scheduledActive) * 100) : 0;
      const attendanceMarked = filteredAttendance.filter(
        (a) => assignedClasses.some((c) => c.id === a.classId)
      ).length;
      return {
        tutorId: tutor.id,
        accountId: tutor.accountId,
        fullName: tutor.fullName,
        accountStatus: tutor.accountStatus,
        assignedStudents: Array.isArray(tutor.assignedStudentIds) ? tutor.assignedStudentIds.length : 0,
        assignedClasses: assignedClasses.length,
        totalTimetableSlots: assignedSlots.length,
        completedSlots,
        cancelledSlots,
        completionRatePercent,
        attendanceMarked,
      };
    });

  // High-level financial summary (strictly aggregated from confirmed Stage 8 records)
  const confirmedTxns = finance.transactions.filter(
    (t) => t.status === 'Confirmed' && inRange(t.paymentDate, dateFrom, dateTo)
  );
  const outstandingFees = finance.fees.filter(
    (f) => f.paymentStatus !== 'Paid' && f.paymentStatus !== 'Cancelled' && f.paymentStatus !== 'Refunded' && f.outstandingBalance > 0
  );

  return {
    generatedAt: new Date().toISOString(),
    filters: { dateFrom, dateTo },
    enrolmentSummary: {
      totalStudents: nonArchivedStudents.length,
      activeStudents: activeStudents.length,
      enrolledAcademicStudents: enrolledAcademicStudents.length,
      completedStudents: completedStudents.length,
      withdrawnStudents: withdrawnStudents.length,
      onLeaveStudents: nonArchivedStudents.filter((s) => s.academicStatus === 'On Leave').length,
      retentionRatePercent,
      totalParents: accounts.parents.filter((p) => p.accountStatus !== 'Archived').length,
      authorisedLinks: accounts.links.filter((l) => l.status === 'Authorised').length,
      totalTutors: accounts.tutors.filter((t) => t.accountStatus !== 'Archived').length,
    },
    admissionsFunnel,
    courseDistribution,
    attendanceSummary: {
      ...attCounts,
      attendanceRatePercent,
      monthlyTrend: Array.from(attByMonth.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, counts]) => ({ month, ...counts })),
    },
    tutorMetrics,
    financialSnapshot: {
      currency: finance.settings.currency,
      totalConfirmedRevenue: fromMinorUnits(
        confirmedTxns.reduce((sum, t) => sum + toMinorUnits(t.amount), 0)
      ),
      confirmedTransactionsCount: confirmedTxns.length,
      outstandingTotal: fromMinorUnits(
        outstandingFees.reduce((sum, f) => sum + toMinorUnits(f.outstandingBalance), 0)
      ),
      outstandingFeesCount: outstandingFees.length,
    },
  };
}

// --- STAGE 9A: REPORTS & ANALYTICS (ADMIN ONLY) ---
export function createAdminReportsRouter(requireAdminAuth: RequestHandler) {
  const router = express.Router();
  router.use(requireAdminAuth);

  router.get('/analytics', (req: Request, res: Response) => {
    const dateFrom = cleanText(req.query.dateFrom, 12);
    const dateTo = cleanText(req.query.dateTo, 12);
    const report = computeInstitutionalReport(dateFrom, dateTo);
    res.json({ ok: true, report });
  });

  router.get('/export.csv', (req: Request, res: Response) => {
    const dateFrom = cleanText(req.query.dateFrom, 12);
    const dateTo = cleanText(req.query.dateTo, 12);
    const section = cleanText(req.query.section, 40) || 'courses';
    const report = computeInstitutionalReport(dateFrom, dateTo);

    let header: string[] = [];
    let rows: string[][] = [];

    if (section === 'tutors') {
      header = [
        'Tutor ID',
        'Tutor Name',
        'Status',
        'Assigned Students',
        'Assigned Classes',
        'Total Slots',
        'Completed Slots',
        'Cancelled Slots',
        'Completion Rate (%)',
        'Attendance Logged',
      ];
      rows = report.tutorMetrics.map((t) => [
        t.accountId,
        t.fullName,
        t.accountStatus,
        String(t.assignedStudents),
        String(t.assignedClasses),
        String(t.totalTimetableSlots),
        String(t.completedSlots),
        String(t.cancelledSlots),
        String(t.completionRatePercent),
        String(t.attendanceMarked),
      ]);
    } else if (section === 'attendance') {
      header = ['Month', 'Total Records', 'Present', 'Late', 'Excused', 'Absent'];
      rows = report.attendanceSummary.monthlyTrend.map((m) => [
        m.month,
        String(m.total),
        String(m.present),
        String(m.late),
        String(m.excused),
        String(m.absent),
      ]);
    } else {
      header = ['Course Code', 'Course Title', 'Category', 'Active', 'Active Enrolments', 'Total Enrolments', 'Classes'];
      rows = report.courseDistribution.map((c) => [
        c.code,
        c.title,
        c.category,
        c.active ? 'Yes' : 'No',
        String(c.activeEnrolments),
        String(c.totalEnrolments),
        String(c.classesCount),
      ]);
    }

    const csv = [header, ...rows].map((line) => line.map(sanitizeCsvCell).join(',')).join('\r\n');
    const safeName = section === 'tutors' ? 'tutor-sessions' : section === 'attendance' ? 'attendance-trends' : 'course-enrolments';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="qai-analytics-${safeName}-${getTodayYmd()}.csv"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(csv);
  });

  return router;
}

// --- STAGE 9B: NOTIFICATIONS & ANNOUNCEMENTS (ADMIN ONLY) ---
export function createAdminNotificationsRouter(requireAdminAuth: RequestHandler) {
  const router = express.Router();
  router.use(requireAdminAuth);
  router.use(express.json({ limit: '512kb' }));

  router.get('/overview', (_req: Request, res: Response) => {
    const store = loadNotificationsStore();
    if (promoteDueScheduledNotifications(store)) {
      saveNotificationsStore(store);
    }
    const accounts = loadAccountsStore();

    const recipientDirectory = [
      ...accounts.students
        .filter((s) => s.accountStatus === 'Active')
        .map((s) => ({ id: s.id, accountId: s.accountId, fullName: s.fullName, email: s.email, role: 'students' as const })),
      ...accounts.parents
        .filter((p) => p.accountStatus === 'Active')
        .map((p) => ({ id: p.id, accountId: p.accountId, fullName: p.fullName, email: p.email, role: 'parents' as const })),
      ...accounts.tutors
        .filter((t) => t.accountStatus === 'Active')
        .map((t) => ({ id: t.id, accountId: t.accountId, fullName: t.fullName, email: t.email, role: 'tutors' as const })),
    ];

    res.json({
      ok: true,
      emailStatus: getEmailServiceStatus(),
      templates: store.templates,
      notifications: store.notifications,
      deliveryLogs: store.deliveryLogs.slice(0, 150),
      recipientDirectory,
      summary: {
        totalSent: store.notifications.filter((n) => n.status === 'Sent').length,
        scheduledCount: store.notifications.filter((n) => n.status === 'Scheduled').length,
        draftCount: store.notifications.filter((n) => n.status === 'Draft').length,
        totalReadReceipts: store.notifications.reduce((s, n) => s + n.readReceipts.length, 0),
      },
    });
  });

  // Save/update a reusable template.
  router.post('/templates', (req: Request, res: Response) => {
    const name = cleanText(req.body?.name, 100);
    const subject = cleanText(req.body?.subject, 160);
    const body = cleanText(req.body?.body, 2000);
    const categoryRaw = req.body?.category;
    const category: NotificationCategory = VALID_CATEGORIES.includes(categoryRaw)
      ? categoryRaw
      : 'General Announcement';

    if (!name || !subject || !body) {
      res.status(400).json({ ok: false, error: 'Template name, subject, and message body are required.' });
      return;
    }

    const store = loadNotificationsStore();
    const id = cleanText(req.body?.id, 80);
    const now = new Date().toISOString();

    if (id) {
      const existing = store.templates.find((t) => t.id === id);
      if (existing) {
        existing.name = name;
        existing.category = category;
        existing.subject = subject;
        existing.body = body;
        existing.updatedAt = now;
        saveNotificationsStore(store);
        res.json({ ok: true, template: existing });
        return;
      }
    }

    const created = {
      id: `tpl-${crypto.randomUUID()}`,
      name,
      category,
      subject,
      body,
      updatedAt: now,
    };
    store.templates.unshift(created);
    saveNotificationsStore(store);
    res.status(201).json({ ok: true, template: created });
  });

  // Create, schedule, or send a targeted notification / announcement.
  router.post('/', async (req: Request, res: Response) => {
    const title = cleanText(req.body?.title, 160);
    const message = cleanText(req.body?.message, 3000);
    const audienceRaw = req.body?.audience;
    const categoryRaw = req.body?.category;
    const targetUserIds = cleanStringArray(req.body?.targetUserIds, 200, 80);
    const saveAsDraft = Boolean(req.body?.saveAsDraft);
    const scheduledForRaw = cleanText(req.body?.scheduledFor, 40);
    const sendEmail = Boolean(req.body?.sendEmail);

    if (!title || !message) {
      res.status(400).json({ ok: false, error: 'Notification title and message are required.' });
      return;
    }
    if (!VALID_AUDIENCES.includes(audienceRaw)) {
      res.status(400).json({ ok: false, error: 'Please select a valid target audience.' });
      return;
    }
    const audience = audienceRaw as NotificationAudience;
    if (audience === 'Specific Users' && targetUserIds.length === 0) {
      res.status(400).json({
        ok: false,
        error: 'Select at least one recipient when targeting specific users.',
      });
      return;
    }
    const category: NotificationCategory = VALID_CATEGORIES.includes(categoryRaw)
      ? categoryRaw
      : 'General Announcement';

    let status: NotificationRecord['status'] = 'Sent';
    let scheduledFor: string | null = null;
    if (saveAsDraft) {
      status = 'Draft';
    } else if (scheduledForRaw) {
      const parsedMs = Date.parse(scheduledForRaw);
      if (Number.isNaN(parsedMs)) {
        res.status(400).json({ ok: false, error: 'Invalid schedule date/time.' });
        return;
      }
      if (parsedMs > Date.now()) {
        status = 'Scheduled';
        scheduledFor = new Date(parsedMs).toISOString();
      }
    }

    const accounts = loadAccountsStore();
    const resolveRecipients = () => {
      const list: Array<{ id: string; fullName: string; email: string; role: AccountCategory }> = [];
      const addFrom = (cat: AccountCategory) => {
        for (const r of accounts[cat]) {
          if (r.accountStatus !== 'Active') continue;
          if (audience === 'Specific Users' && !targetUserIds.includes(r.id)) continue;
          list.push({ id: r.id, fullName: r.fullName, email: r.email, role: cat });
        }
      };
      if (audience === 'All' || audience === 'Students' || audience === 'Specific Users') addFrom('students');
      if (audience === 'All' || audience === 'Parents' || audience === 'Specific Users') addFrom('parents');
      if (audience === 'All' || audience === 'Tutors' || audience === 'Specific Users') addFrom('tutors');
      return list;
    };

    const recipients = resolveRecipients();
    const store = loadNotificationsStore();
    const now = new Date().toISOString();
    const notification: NotificationRecord = {
      id: `ntf-${crypto.randomUUID()}`,
      referenceCode: generateNotificationRef(store),
      title,
      category,
      message,
      audience,
      targetUserIds: audience === 'Specific Users' ? targetUserIds : [],
      targetRoleSummary:
        audience === 'Specific Users'
          ? `${recipients.length} selected recipient${recipients.length === 1 ? '' : 's'}`
          : `${audience} (${recipients.length} active account${recipients.length === 1 ? '' : 's'})`,
      status,
      scheduledFor,
      sendEmail,
      emailSummary: { attempted: 0, sent: 0, notConfigured: 0, failed: 0 },
      readReceipts: [],
      createdBy: getAdminActor(res),
      createdAt: now,
      publishedAt: status === 'Sent' ? now : null,
      updatedAt: now,
    };

    // Record honest portal + optional email dispatch logs when published now.
    if (status === 'Sent') {
      for (const r of recipients) {
        appendDeliveryLog(store, {
          notificationId: notification.id,
          notificationTitle: notification.title,
          recipientUserId: r.id,
          recipientEmail: r.email,
          recipientName: r.fullName,
          channel: 'portal',
          status: 'delivered',
          provider: 'portal',
        });
      }

      if (sendEmail && recipients.length > 0) {
        // Bound single-request email dispatch safely to avoid runaway API loops.
        const emailTargets = recipients.slice(0, 50);
        const emailStatus = getEmailServiceStatus();
        for (const r of emailTargets) {
          notification.emailSummary.attempted += 1;
          if (!emailStatus.configured) {
            notification.emailSummary.notConfigured += 1;
            appendDeliveryLog(store, {
              notificationId: notification.id,
              notificationTitle: notification.title,
              recipientUserId: r.id,
              recipientEmail: r.email,
              recipientName: r.fullName,
              channel: 'email',
              status: 'not_configured',
              provider: 'none',
              error: 'RESEND_API_KEY is not configured in server secrets.',
            });
          } else {
            const tpl = buildInstitutionalAnnouncementEmail({
              recipientName: r.fullName,
              title: notification.title,
              category: notification.category,
              message: notification.message,
              referenceNote: `Reference: ${notification.referenceCode}`,
            });
            const sent = await sendTransactionalEmail({ to: r.email, ...tpl });
            if (sent.delivered) {
              notification.emailSummary.sent += 1;
              appendDeliveryLog(store, {
                notificationId: notification.id,
                notificationTitle: notification.title,
                recipientUserId: r.id,
                recipientEmail: r.email,
                recipientName: r.fullName,
                channel: 'email',
                status: 'delivered',
                provider: 'resend',
                messageId: sent.messageId,
              });
            } else {
              notification.emailSummary.failed += 1;
              appendDeliveryLog(store, {
                notificationId: notification.id,
                notificationTitle: notification.title,
                recipientUserId: r.id,
                recipientEmail: r.email,
                recipientName: r.fullName,
                channel: 'email',
                status: 'failed',
                provider: 'resend',
                error: sent.error,
              });
            }
          }
        }
      }
    }

    store.notifications.unshift(notification);
    saveNotificationsStore(store);

    res.status(201).json({
      ok: true,
      notification,
      emailStatus: getEmailServiceStatus(),
    });
  });

  // Publish a Draft or Scheduled notification immediately.
  router.post('/:id/publish', (req: Request, res: Response) => {
    const store = loadNotificationsStore();
    const n = store.notifications.find((item) => item.id === req.params.id);
    if (!n) {
      res.status(404).json({ ok: false, error: 'Notification not found.' });
      return;
    }
    if (n.status === 'Sent') {
      res.status(409).json({ ok: false, error: 'Notification has already been published.' });
      return;
    }
    n.status = 'Sent';
    n.scheduledFor = null;
    n.publishedAt = new Date().toISOString();
    n.updatedAt = n.publishedAt;
    saveNotificationsStore(store);
    res.json({ ok: true, notification: n });
  });

  router.delete('/:id', (req: Request, res: Response) => {
    const store = loadNotificationsStore();
    const idx = store.notifications.findIndex((item) => item.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Notification not found.' });
      return;
    }
    store.notifications.splice(idx, 1);
    saveNotificationsStore(store);
    res.json({ ok: true });
  });

  return router;
}

// --- PORTAL USER NOTIFICATIONS & READ RECEIPTS ---
interface PortalUserContext {
  userId: string;
  accountId: string;
  category: AccountCategory;
  email: string;
  fullName: string;
}

function requirePortalUserAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const token = header && header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
  if (!token) {
    res.status(401).json({ ok: false, error: 'Portal authentication required. Please sign in.' });
    return;
  }

  const tokenHash = hashSecretSha256(token);
  const authStore = loadAuthStore();
  const session = authStore.userSessions.find(
    (s) => s.tokenHash === tokenHash && s.expiresAtMs > Date.now()
  );
  if (!session) {
    res.status(401).json({ ok: false, error: 'Your portal session has expired. Please sign in again.' });
    return;
  }

  const accounts = loadAccountsStore();
  const record = accounts[session.category].find((r) => r.id === session.userId);
  if (!record || record.accountStatus !== 'Active') {
    res.status(403).json({
      ok: false,
      error: 'Your account is not active. Please contact the institute administrator.',
    });
    return;
  }

  res.locals.portalUser = {
    userId: session.userId,
    accountId: session.accountId,
    category: session.category,
    email: session.email,
    fullName: session.fullName,
  } satisfies PortalUserContext;
  next();
}

export function createPortalNotificationsRouter() {
  const router = express.Router();
  router.use(requirePortalUserAuth);
  router.use(express.json({ limit: '32kb' }));

  router.get('/me', (_req: Request, res: Response) => {
    const user = res.locals.portalUser as PortalUserContext;
    const store = loadNotificationsStore();
    if (promoteDueScheduledNotifications(store)) {
      saveNotificationsStore(store);
    }

    const visible = store.notifications
      .filter((n) => isUserTargetedByNotification(n, user.userId, user.category))
      .map((n) => {
        const myReceipt = n.readReceipts.find((r) => r.userId === user.userId);
        return {
          id: n.id,
          referenceCode: n.referenceCode,
          title: n.title,
          category: n.category,
          message: n.message,
          publishedAt: n.publishedAt || n.createdAt,
          read: Boolean(myReceipt),
          readAt: myReceipt?.readAt || null,
        };
      });

    res.json({
      ok: true,
      unreadCount: visible.filter((v) => !v.read).length,
      items: visible,
    });
  });

  router.post('/me/:id/read', (req: Request, res: Response) => {
    const user = res.locals.portalUser as PortalUserContext;
    const store = loadNotificationsStore();
    const n = store.notifications.find((item) => item.id === req.params.id);
    if (!n || !isUserTargetedByNotification(n, user.userId, user.category)) {
      res.status(404).json({ ok: false, error: 'Announcement not found.' });
      return;
    }

    const existing = n.readReceipts.find((r) => r.userId === user.userId);
    if (!existing) {
      n.readReceipts.push({
        userId: user.userId,
        accountId: user.accountId,
        fullName: user.fullName,
        role: user.category,
        readAt: new Date().toISOString(),
      });
      n.updatedAt = new Date().toISOString();
      saveNotificationsStore(store);
    }

    res.json({ ok: true, read: true });
  });

  return router;
}
