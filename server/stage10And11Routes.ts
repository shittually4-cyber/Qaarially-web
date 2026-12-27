import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type RequestHandler, type Response } from 'express';
import { cleanStringArray, cleanText, loadAccountsStore } from './accountsStore.ts';
import { loadAcademicStore } from './academicStore.ts';
import { loadAdmissionsStore, sanitizeCsvCell } from './admissionsStore.ts';
import { getEmailServiceStatus } from './emailService.ts';
import {
  getOnlinePaymentProviderStatus,
  getTodayYmd,
  isValidDateYmd,
  loadFinanceStore,
  recalculateAllFees,
} from './financeStore.ts';
import {
  getSupabaseSummaryStatus,
  testSupabaseConnection,
  trySyncSettingsToSupabase,
} from './supabaseClient.ts';
import {
  appendSystemAuditLog,
  createRealDataBackupSnapshot,
  getDataStoreHealth,
  loadAuditStore,
  loadSettingsStore,
  resolveSafeBackupPath,
  saveSettingsStore,
} from './systemStore.ts';

const __stage10Filename = fileURLToPath(import.meta.url);
const __stage10Dirname = path.dirname(__stage10Filename);
const SUPABASE_SCHEMA_PATH = path.resolve(__stage10Dirname, '..', 'supabase', 'schema.sql');

function getAdminActor(res: Response): string {
  return String(res.locals.adminSession?.email || 'Administrator');
}

function inDateRange(dateStr: string | undefined, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (!dateStr) return false;
  const ymd = dateStr.slice(0, 10);
  if (from && isValidDateYmd(from) && ymd < from) return false;
  if (to && isValidDateYmd(to) && ymd > to) return false;
  return true;
}

// --- STAGE 10 EXTENDED REPORTS (STUDENT, ATTENDANCE, ADMISSIONS, HONEST HIFZ/ASSESSMENT STATUS) ---
export function createAdminExtendedReportsRouter(requireAdminAuth: RequestHandler) {
  const router = express.Router();
  router.use(requireAdminAuth);

  // Student individual & group report directory with live academic/attendance history.
  router.get('/students', (req: Request, res: Response) => {
    const accounts = loadAccountsStore();
    const academic = loadAcademicStore();
    const search = cleanText(req.query.search, 120).toLowerCase();
    const courseId = cleanText(req.query.courseId, 80);
    const tutorId = cleanText(req.query.tutorId, 80);
    const sessionId = cleanText(req.query.sessionId, 80);
    const semesterId = cleanText(req.query.semesterId, 80);

    const coursesMap = new Map(academic.courses.map((c) => [c.id, c]));
    const tutorsMap = new Map(accounts.tutors.map((t) => [t.id, t]));

    let rows = accounts.students
      .filter((s) => s.accountStatus !== 'Archived')
      .map((s) => {
        const enrolments = academic.enrolments.filter((e) => e.studentId === s.id);
        const attendance = academic.attendanceRecords.filter((a) => a.studentId === s.id);
        const studentClasses = academic.classes.filter((c) => c.studentIds.includes(s.id));
        const activeScheduled = academic.timetableEntries.filter(
          (tt) => tt.studentIds.includes(s.id) && tt.status !== 'Cancelled'
        ).length;
        const presentCount = attendance.filter((a) => a.status === 'Present').length;
        const lateCount = attendance.filter((a) => a.status === 'Late').length;
        const absentCount = attendance.filter((a) => a.status === 'Absent').length;
        const excusedCount = attendance.filter((a) => a.status === 'Excused').length;
        const attendancePercent =
          attendance.length > 0 ? Math.round(((presentCount + lateCount) / attendance.length) * 100) : 0;

        const enrolledCourseIds = Array.from(
          new Set([
            ...(Array.isArray(s.selectedCourseIds) ? s.selectedCourseIds : []),
            ...enrolments.map((e) => e.courseId),
          ])
        );
        const tutor = s.assignedTutorId ? tutorsMap.get(s.assignedTutorId) : null;

        return {
          id: s.id,
          accountId: s.accountId,
          fullName: s.fullName,
          email: s.email,
          registrationDate: (s.createdAt || '').slice(0, 10),
          accountStatus: s.accountStatus,
          academicStatus: s.academicStatus,
          assignedTutorId: s.assignedTutorId || null,
          assignedTutorName: tutor?.fullName || 'Unassigned',
          enrolledCourses: enrolledCourseIds.map((cid) => coursesMap.get(cid)?.title || cid),
          enrolledCourseIds,
          enrolments: enrolments.map((e) => ({
            id: e.id,
            courseTitle: coursesMap.get(e.courseId)?.title || e.courseId,
            sessionId: e.sessionId,
            semesterId: e.semesterId,
            status: e.status,
            enrolmentDate: e.enrolmentDate,
          })),
          classesCount: studentClasses.length,
          scheduledSlotsCount: activeScheduled,
          attendance: {
            total: attendance.length,
            present: presentCount,
            late: lateCount,
            absent: absentCount,
            excused: excusedCount,
            attendancePercent,
          },
          academicRemarks: s.academicNotes || '',
          // Honest status: dedicated assessment & Hifz/Muraja'ah tracking stores are not yet connected.
          assessmentStatus: 'No assessment records connected yet',
          hifzTrackingStatus: 'Hifz/Muraja’ah logging module not yet connected to live backend records',
        };
      });

    if (courseId) rows = rows.filter((r) => r.enrolledCourseIds.includes(courseId));
    if (tutorId) rows = rows.filter((r) => r.assignedTutorId === tutorId);
    if (sessionId) rows = rows.filter((r) => r.enrolments.some((e) => e.sessionId === sessionId));
    if (semesterId) rows = rows.filter((r) => r.enrolments.some((e) => e.semesterId === semesterId));
    if (search) {
      rows = rows.filter((r) =>
        [r.fullName, r.accountId, r.email, r.assignedTutorName, ...r.enrolledCourses]
          .join(' ')
          .toLowerCase()
          .includes(search)
      );
    }

    res.json({
      ok: true,
      students: rows,
      filters: {
        courses: academic.courses.map((c) => ({ id: c.id, title: c.title, code: c.code })),
        tutors: accounts.tutors
          .filter((t) => t.accountStatus !== 'Archived')
          .map((t) => ({ id: t.id, fullName: t.fullName, accountId: t.accountId })),
        sessions: academic.sessions.map((ses) => ({ id: ses.id, name: ses.name })),
        semesters: academic.semesters.map((sem) => ({ id: sem.id, name: sem.name })),
      },
    });
  });

  // Detailed Attendance report (individual, class, course, tutor; cancelled classes excluded from absences).
  router.get('/attendance', (req: Request, res: Response) => {
    const academic = loadAcademicStore();
    const accounts = loadAccountsStore();
    const dateFrom = cleanText(req.query.dateFrom, 12);
    const dateTo = cleanText(req.query.dateTo, 12);
    const studentId = cleanText(req.query.studentId, 80);
    const tutorId = cleanText(req.query.tutorId, 80);
    const courseId = cleanText(req.query.courseId, 80);
    const classId = cleanText(req.query.classId, 80);

    const studentsMap = new Map(accounts.students.map((s) => [s.id, s]));
    const tutorsMap = new Map(accounts.tutors.map((t) => [t.id, t]));
    const coursesMap = new Map(academic.courses.map((c) => [c.id, c]));
    const classesMap = new Map(academic.classes.map((c) => [c.id, c]));

    const cancelledClassIds = new Set(
      academic.classes.filter((c) => c.status === 'Cancelled').map((c) => c.id)
    );
    const activeScheduledSlots = academic.timetableEntries.filter(
      (tt) => tt.status !== 'Cancelled' && (!courseId || tt.courseId === courseId) && (!classId || tt.classId === classId) && (!tutorId || tt.tutorId === tutorId) && (!studentId || tt.studentIds.includes(studentId))
    ).length;

    const cancelledSlotsCount = academic.timetableEntries.filter(
      (tt) => tt.status === 'Cancelled' && (!courseId || tt.courseId === courseId) && (!classId || tt.classId === classId) && (!tutorId || tt.tutorId === tutorId) && (!studentId || tt.studentIds.includes(studentId))
    ).length;

    const records = academic.attendanceRecords
      .filter((a) => {
        if (!inDateRange(a.date, dateFrom, dateTo)) return false;
        if (studentId && a.studentId !== studentId) return false;
        if (courseId && a.courseId !== courseId) return false;
        if (classId && a.classId !== classId) return false;
        if (tutorId) {
          const cls = classesMap.get(a.classId);
          if (!cls || cls.tutorId !== tutorId) return false;
        }
        return true;
      })
      .map((a) => {
        const cls = classesMap.get(a.classId);
        const s = studentsMap.get(a.studentId);
        const t = cls?.tutorId ? tutorsMap.get(cls.tutorId) : null;
        return {
          ...a,
          studentName: s?.fullName || a.studentId,
          studentAccountId: s?.accountId || '',
          className: cls?.name || a.classId,
          courseTitle: coursesMap.get(a.courseId)?.title || a.courseId,
          tutorName: t?.fullName || 'Unassigned',
          classCancelled: cancelledClassIds.has(a.classId),
        };
      });

    const countable = records.filter((r) => !r.classCancelled);
    const present = countable.filter((r) => r.status === 'Present').length;
    const late = countable.filter((r) => r.status === 'Late').length;
    const excused = countable.filter((r) => r.status === 'Excused').length;
    const absent = countable.filter((r) => r.status === 'Absent').length;
    const attendancePercent =
      countable.length > 0 ? Math.round(((present + late) / countable.length) * 100) : 0;

    res.json({
      ok: true,
      summary: {
        totalScheduledClasses: activeScheduledSlots,
        cancelledClassesExcluded: cancelledSlotsCount,
        recordedCount: countable.length,
        present,
        late,
        excused,
        absent,
        attendancePercent,
      },
      records: records.slice(0, 200),
      filters: {
        classes: academic.classes.map((c) => ({ id: c.id, name: c.name, referenceCode: c.referenceCode })),
        courses: academic.courses.map((c) => ({ id: c.id, title: c.title })),
        students: accounts.students
          .filter((s) => s.accountStatus !== 'Archived')
          .map((s) => ({ id: s.id, fullName: s.fullName, accountId: s.accountId })),
        tutors: accounts.tutors
          .filter((t) => t.accountStatus !== 'Archived')
          .map((t) => ({ id: t.id, fullName: t.fullName, accountId: t.accountId })),
      },
    });
  });

  // Admission detailed report (explicitly confirms approved != enrolled student).
  router.get('/admissions', (req: Request, res: Response) => {
    const admissions = loadAdmissionsStore();
    const dateFrom = cleanText(req.query.dateFrom, 12);
    const dateTo = cleanText(req.query.dateTo, 12);
    const status = cleanText(req.query.status, 40);
    const course = cleanText(req.query.course, 120).toLowerCase();
    const classMode = cleanText(req.query.classMode, 40);

    const items = admissions.applications.filter((a) => {
      if (!inDateRange(a.submittedAt, dateFrom, dateTo)) return false;
      if (status && a.status !== status) return false;
      if (classMode && a.classMode !== classMode) return false;
      if (course && !a.selectedCourseTitles.join(' ').toLowerCase().includes(course)) return false;
      return true;
    });

    res.json({
      ok: true,
      summary: {
        total: items.length,
        pending: items.filter((a) => a.status === 'Pending').length,
        underReview: items.filter((a) => a.status === 'Under Review').length,
        awaitingInfo: items.filter((a) => a.status === 'Awaiting Information').length,
        approved: items.filter((a) => a.status === 'Approved').length,
        rejected: items.filter((a) => a.status === 'Rejected').length,
        enrolledFromApproved: items.filter((a) => a.status === 'Approved' && Boolean(a.linkedStudentAccountId)).length,
      },
      items: items.slice(0, 100).map((a) => ({
        id: a.id,
        referenceCode: a.referenceCode,
        fullName: a.fullName,
        status: a.status,
        submittedAt: a.submittedAt,
        selectedCourseTitles: a.selectedCourseTitles,
        classFormat: a.classFormat,
        classMode: a.classMode,
        linkedStudentAccountId: a.linkedStudentAccountId,
      })),
    });
  });

  // Honest institutional overview indicator snapshot including inactive students.
  router.get('/indicators', (_req: Request, res: Response) => {
    const accounts = loadAccountsStore();
    const admissions = loadAdmissionsStore();
    const academic = loadAcademicStore();
    const finance = loadFinanceStore();
    recalculateAllFees(finance);

    const nonArchivedStudents = accounts.students.filter((s) => s.accountStatus !== 'Archived');
    const activeStudents = nonArchivedStudents.filter((s) => s.accountStatus === 'Active').length;
    const inactiveStudents = nonArchivedStudents.filter((s) => s.accountStatus !== 'Active').length;

    res.json({
      ok: true,
      indicators: {
        totalRegisteredStudents: nonArchivedStudents.length,
        activeStudents,
        inactiveStudents,
        totalTutors: accounts.tutors.filter((t) => t.accountStatus !== 'Archived').length,
        totalParents: accounts.parents.filter((p) => p.accountStatus !== 'Archived').length,
        pendingAdmissions: admissions.applications.filter((a) => a.status === 'Pending').length,
        activeCourses: academic.courses.filter((c) => c.active).length,
        totalAttendanceRecords: academic.attendanceRecords.length,
        hifzTrackingConnected: false,
        assessmentsConnected: false,
        financeCurrency: finance.settings.currency,
        confirmedRevenueCount: finance.transactions.filter((t) => t.status === 'Confirmed').length,
      },
    });
  });

  return router;
}

// --- STAGE 10 AUDIT LOGS (IMMUTABLE READ-ONLY CONSOLE) ---
export function createAdminAuditLogsRouter(requireAdminAuth: RequestHandler) {
  const router = express.Router();
  router.use(requireAdminAuth);

  function collectUnifiedAuditLogs() {
    const system = loadAuditStore().logs;
    const accounts = loadAccountsStore().auditLogs || [];
    const academic = loadAcademicStore().auditLogs || [];
    const finance = loadFinanceStore().auditLogs || [];

    const normalized = [
      ...system.map((l) => ({
        id: l.id,
        referenceCode: l.referenceCode,
        timestamp: l.timestamp,
        actor: l.actor,
        module: l.module,
        action: l.action,
        affectedRecord: l.affectedRecord,
        outcome: l.outcome,
        details: l.details,
        previousValue: l.previousValue ?? null,
        newValue: l.newValue ?? null,
      })),
      ...accounts.map((l: any, idx: number) => ({
        id: l.id || `acc-aud-${idx}`,
        referenceCode: `QAI-ACC-${String(idx + 1).padStart(4, '0')}`,
        timestamp: l.timestamp,
        actor: l.actor || 'Administrator',
        module: 'Accounts',
        action: l.action || 'Account Update',
        affectedRecord: l.targetLabel || l.targetId || '',
        outcome: 'Recorded',
        details: l.details || '',
        previousValue: null,
        newValue: null,
      })),
      ...academic.map((l: any, idx: number) => ({
        id: l.id || `acd-aud-${idx}`,
        referenceCode: `QAI-ACD-${String(idx + 1).padStart(4, '0')}`,
        timestamp: l.timestamp,
        actor: l.actor || 'Administrator',
        module: 'Academic',
        action: l.action || 'Academic Update',
        affectedRecord: l.targetId || '',
        outcome: 'Recorded',
        details: l.details || '',
        previousValue: null,
        newValue: null,
      })),
      ...finance.map((l, idx) => ({
        id: l.id || `fin-aud-${idx}`,
        referenceCode: `QAI-FIN-${String(idx + 1).padStart(4, '0')}`,
        timestamp: l.timestamp,
        actor: l.actor || 'Administrator',
        module: 'Finance',
        action: l.action,
        affectedRecord: l.targetLabel || l.targetId,
        outcome: 'Recorded',
        details: l.details,
        previousValue: null,
        newValue: null,
      })),
    ];

    normalized.sort((a, b) => Date.parse(b.timestamp || '') - Date.parse(a.timestamp || ''));
    return normalized;
  }

  router.get('/', (req: Request, res: Response) => {
    const search = cleanText(req.query.search, 120).toLowerCase();
    const actorFilter = cleanText(req.query.actor, 120).toLowerCase();
    const moduleFilter = cleanText(req.query.module, 40);
    const actionFilter = cleanText(req.query.action, 80).toLowerCase();
    const dateFrom = cleanText(req.query.dateFrom, 12);
    const dateTo = cleanText(req.query.dateTo, 12);
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(100, Math.max(10, Number(req.query.pageSize || 25)));

    const all = collectUnifiedAuditLogs();
    const actors = Array.from(new Set(all.map((l) => l.actor).filter(Boolean))).sort();
    const modules = Array.from(new Set(all.map((l) => l.module).filter(Boolean))).sort();

    let filtered = all;
    if (actorFilter) filtered = filtered.filter((l) => l.actor.toLowerCase().includes(actorFilter));
    if (moduleFilter) filtered = filtered.filter((l) => l.module === moduleFilter);
    if (actionFilter) filtered = filtered.filter((l) => l.action.toLowerCase().includes(actionFilter));
    if (dateFrom || dateTo) filtered = filtered.filter((l) => inDateRange(l.timestamp, dateFrom, dateTo));
    if (search) {
      filtered = filtered.filter((l) =>
        [l.referenceCode, l.actor, l.module, l.action, l.affectedRecord, l.details]
          .join(' ')
          .toLowerCase()
          .includes(search)
      );
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;

    res.json({
      ok: true,
      page: safePage,
      pageSize,
      total,
      totalPages,
      actors,
      modules,
      items: filtered.slice(start, start + pageSize),
    });
  });

  router.get('/export.csv', (_req: Request, res: Response) => {
    const all = collectUnifiedAuditLogs();
    const header = ['Reference', 'Timestamp', 'Module', 'Action', 'Affected Record', 'Outcome', 'Actor', 'Details'];
    const rows = all.map((l) => [
      l.referenceCode,
      l.timestamp,
      l.module,
      l.action,
      l.affectedRecord,
      l.outcome,
      l.actor,
      l.details,
    ]);
    const csv = [header, ...rows].map((line) => line.map(sanitizeCsvCell).join(',')).join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="qai-audit-logs-${getTodayYmd()}.csv"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(csv);
  });

  // Intentionally NO edit/delete routes: audit logs are immutable to administrators and users.
  return router;
}

// --- STAGE 11 INSTITUTIONAL SETTINGS, SYSTEM CONFIG & REAL BACKUPS ---
export function createAdminSettingsRouter(requireAdminAuth: RequestHandler) {
  const router = express.Router();
  router.use(requireAdminAuth);
  router.use(express.json({ limit: '256kb' }));

  router.get('/', (_req: Request, res: Response) => {
    const settings = loadSettingsStore();
    const health = getDataStoreHealth();
    const emailStatus = getEmailServiceStatus();
    const paymentStatus = getOnlinePaymentProviderStatus();
    const authConfiguredByEnv = Boolean((process.env.ADMIN_PASSCODE || '').trim());
    const supabaseStatus = getSupabaseSummaryStatus();

    res.json({
      ok: true,
      settings,
      systemConfig: {
        environment: process.env.NODE_ENV || 'development',
        nodeVersion: process.version,
        databaseMode: supabaseStatus.configured
          ? `Hybrid: Local JSON + Supabase (${supabaseStatus.keyTier})`
          : 'Local JSON File Store (data/*.json — connect Supabase via Settings → Secrets)',
        fileStorageStatus: health.stores.some((s) => s.exists) ? 'Active (Local data/ directory)' : 'Initialized (Empty)',
        stores: health.stores,
        emailService: {
          configured: emailStatus.configured,
          provider: emailStatus.provider,
          fromAddress: emailStatus.fromAddress,
          setupHint: emailStatus.setupHint,
        },
        paymentService: {
          configured: paymentStatus.configured,
          providers: paymentStatus.providers,
          mode: paymentStatus.mode,
          message: paymentStatus.message,
        },
        authService: {
          mode: authConfiguredByEnv ? 'Server Environment Passcode (ADMIN_PASSCODE)' : 'First-Run Claimed scrypt Hash (In-Memory)',
          sessionExpiryHours: 8,
          rateLimitPolicy: '8 attempts / 15 min per IP',
        },
        supabaseService: supabaseStatus,
        lastBackup: settings.backups[0] || null,
        totalBackups: health.backupFilesCount,
      },
    });
  });

  // Admin-only live Supabase connection probe (never exposes keys).
  router.get('/supabase', async (_req: Request, res: Response) => {
    const status = await testSupabaseConnection();
    res.json({ ok: true, supabaseService: status });
  });

  // Admin-only download of the idempotent Supabase SQL schema (RLS enabled on every table).
  router.get('/supabase/schema.sql', (_req: Request, res: Response) => {
    const rootDir = path.resolve(__stage10Dirname, '..');
    if (!SUPABASE_SCHEMA_PATH.startsWith(rootDir + path.sep) || !fs.existsSync(SUPABASE_SCHEMA_PATH)) {
      res.status(404).json({ ok: false, error: 'Supabase schema file not found.' });
      return;
    }
    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="qaari-ally-supabase-schema.sql"');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(SUPABASE_SCHEMA_PATH);
  });

  router.patch('/:section', (req: Request, res: Response) => {
    const section = req.params.section;
    const settings = loadSettingsStore();
    const actor = getAdminActor(res);
    let previousVal: unknown;
    let newVal: unknown;

    if (section === 'profile') {
      previousVal = { ...settings.profile };
      settings.profile = {
        englishName: cleanText(req.body?.englishName, 160) || settings.profile.englishName,
        arabicName: cleanText(req.body?.arabicName, 160) || settings.profile.arabicName,
        motto: cleanText(req.body?.motto, 180) || settings.profile.motto,
        email: cleanText(req.body?.email, 160) || settings.profile.email,
        phones: Array.isArray(req.body?.phones)
          ? cleanStringArray(req.body.phones, 6, 40)
          : settings.profile.phones,
        websiteUrl: cleanText(req.body?.websiteUrl, 240),
        address: cleanText(req.body?.address, 300),
        description: cleanText(req.body?.description, 1000),
        onlineLearningAvailable:
          typeof req.body?.onlineLearningAvailable === 'boolean'
            ? req.body.onlineLearningAvailable
            : settings.profile.onlineLearningAvailable,
        physicalLearningAvailable:
          typeof req.body?.physicalLearningAvailable === 'boolean'
            ? req.body.physicalLearningAvailable
            : settings.profile.physicalLearningAvailable,
      };
      newVal = { ...settings.profile };
    } else if (section === 'academic') {
      previousVal = { ...settings.academic };
      settings.academic = {
        ...settings.academic,
        semesterDurationMonths: Math.min(12, Math.max(1, Number(req.body?.semesterDurationMonths || settings.academic.semesterDurationMonths))),
        assessmentsEnabled:
          typeof req.body?.assessmentsEnabled === 'boolean'
            ? req.body.assessmentsEnabled
            : settings.academic.assessmentsEnabled,
        hifzSeparateFromMurajaah:
          typeof req.body?.hifzSeparateFromMurajaah === 'boolean'
            ? req.body.hifzSeparateFromMurajaah
            : settings.academic.hifzSeparateFromMurajaah,
      };
      newVal = { ...settings.academic };
    } else if (section === 'notifications') {
      previousVal = { ...settings.notifications };
      settings.notifications = {
        ...settings.notifications,
        automatedEmailsEnabled:
          typeof req.body?.automatedEmailsEnabled === 'boolean'
            ? req.body.automatedEmailsEnabled
            : settings.notifications.automatedEmailsEnabled,
        admissionAlertsEnabled:
          typeof req.body?.admissionAlertsEnabled === 'boolean'
            ? req.body.admissionAlertsEnabled
            : settings.notifications.admissionAlertsEnabled,
        scheduleChangeAlertsEnabled:
          typeof req.body?.scheduleChangeAlertsEnabled === 'boolean'
            ? req.body.scheduleChangeAlertsEnabled
            : settings.notifications.scheduleChangeAlertsEnabled,
        paymentRemindersEnabled:
          typeof req.body?.paymentRemindersEnabled === 'boolean'
            ? req.body.paymentRemindersEnabled
            : settings.notifications.paymentRemindersEnabled,
        paymentReminderDaysBeforeDue: Math.min(
          60,
          Math.max(1, Number(req.body?.paymentReminderDaysBeforeDue || settings.notifications.paymentReminderDaysBeforeDue))
        ),
        senderDisplayName: cleanText(req.body?.senderDisplayName, 120) || settings.notifications.senderDisplayName,
      };
      newVal = { ...settings.notifications };
    } else if (section === 'finance') {
      previousVal = { ...settings.finance };
      settings.finance = {
        ...settings.finance,
        monthlySubscriptionEnabled:
          typeof req.body?.monthlySubscriptionEnabled === 'boolean'
            ? req.body.monthlySubscriptionEnabled
            : settings.finance.monthlySubscriptionEnabled,
        semesterSubscriptionEnabled:
          typeof req.body?.semesterSubscriptionEnabled === 'boolean'
            ? req.body.semesterSubscriptionEnabled
            : settings.finance.semesterSubscriptionEnabled,
        allowApprovedAdjustments:
          typeof req.body?.allowApprovedAdjustments === 'boolean'
            ? req.body.allowApprovedAdjustments
            : settings.finance.allowApprovedAdjustments,
        requireReasonForAdjustments: true,
        paymentReminderNotice: cleanText(req.body?.paymentReminderNotice, 400),
      };
      newVal = { ...settings.finance };
    } else if (section === 'website') {
      previousVal = { ...settings.website };
      settings.website = {
        globalNoticeEnabled:
          typeof req.body?.globalNoticeEnabled === 'boolean'
            ? req.body.globalNoticeEnabled
            : settings.website.globalNoticeEnabled,
        globalNoticeText: cleanText(req.body?.globalNoticeText, 400),
        footerCopyright: cleanText(req.body?.footerCopyright, 200) || settings.website.footerCopyright,
        syncProfileToFooter:
          typeof req.body?.syncProfileToFooter === 'boolean'
            ? req.body.syncProfileToFooter
            : settings.website.syncProfileToFooter,
      };
      newVal = { ...settings.website };
    } else {
      res.status(400).json({ ok: false, error: 'Unsupported settings section.' });
      return;
    }

    settings.updatedAt = new Date().toISOString();
    settings.updatedBy = actor;
    saveSettingsStore(settings);
    void trySyncSettingsToSupabase(settings as unknown as Record<string, unknown>);

    appendSystemAuditLog({
      actor,
      module: 'Settings',
      action: `Institutional Settings Updated (${section})`,
      affectedRecord: `settings:${section}`,
      outcome: 'Success',
      details: `Updated ${section} configuration without altering historical records.`,
      previousValue: previousVal,
      newValue: newVal,
    });

    res.json({ ok: true, settings });
  });

  // Real checksummed backup snapshot creation (never a fake success message!).
  router.post('/backups', (_req: Request, res: Response) => {
    try {
      const backup = createRealDataBackupSnapshot(getAdminActor(res));
      res.status(201).json({ ok: true, backup });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to create backup snapshot.',
      });
    }
  });

  router.get('/backups/:fileName', (req: Request, res: Response) => {
    const safePath = resolveSafeBackupPath(req.params.fileName);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ ok: false, error: 'Backup file not found.' });
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.fileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(safePath);
  });

  return router;
}
