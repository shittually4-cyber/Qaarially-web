import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import {
  cleanStringArray,
  cleanText,
  loadAccountsStore,
  saveAccountsStore,
  syncStudentTutorAssignment,
  type AccountCategory,
} from './accountsStore.ts';
import {
  appendAcademicAudit,
  detectTimetableConflicts,
  generateClassReferenceCode,
  isValidDayOfWeek,
  loadAcademicStore,
  parseTimeToMinutes,
  saveAcademicStore,
  type AcademicStoreData,
  type AttendanceStatus,
  type ClassFormat,
  type ClassStatus,
  type ClassType,
  type CourseCategory,
  type EnrolmentStatus,
  type TimetableStatus,
} from './academicStore.ts';
import { hashSecretSha256, loadAuthStore } from './authLifecycleStore.ts';

function getAdminActor(res: Response): string {
  return String(res.locals.adminSession?.email || 'Administrator');
}

function isValidCourseCategory(value: unknown): value is CourseCategory {
  return (
    value === "Qur'anic Studies" || value === 'Islamic Studies' || value === 'Language Studies'
  );
}

function isValidEnrolmentStatus(value: unknown): value is EnrolmentStatus {
  return value === 'Active' || value === 'Pending' || value === 'Completed' || value === 'Withdrawn';
}

function isValidAttendanceStatus(value: unknown): value is AttendanceStatus {
  return value === 'Present' || value === 'Absent' || value === 'Late' || value === 'Excused';
}

function safeMeetingUrl(url: string): string {
  const cleaned = url.trim();
  if (!cleaned) return '';
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  return '';
}

function buildDirectoryMaps() {
  const accounts = loadAccountsStore();
  const students = new Map<string, Record<string, any>>();
  const tutors = new Map<string, Record<string, any>>();
  const parents = new Map<string, Record<string, any>>();
  for (const s of accounts.students) students.set(s.id, s);
  for (const t of accounts.tutors) tutors.set(t.id, t);
  for (const p of accounts.parents) parents.set(p.id, p);
  return { accounts, students, tutors, parents };
}

function enrichTimetableEntry(
  entry: Record<string, any>,
  store: AcademicStoreData,
  studentsMap: Map<string, Record<string, any>>,
  tutorsMap: Map<string, Record<string, any>>,
  opts?: { maskOtherStudentsForId?: string }
) {
  const cls = store.classes.find((c) => c.id === entry.classId);
  const course = store.courses.find((c) => c.id === entry.courseId);
  const tutor = entry.tutorId ? tutorsMap.get(entry.tutorId) : null;
  const visibleStudentIds = opts?.maskOtherStudentsForId
    ? entry.studentIds.filter((id: string) => id === opts.maskOtherStudentsForId)
    : entry.studentIds;

  return {
    ...entry,
    className: cls?.name || 'Class',
    classReferenceCode: cls?.referenceCode || '',
    classType: cls?.type || 'Individual',
    courseTitle: course?.title || entry.courseId,
    courseCode: course?.code || '',
    tutorName: tutor?.fullName || (entry.tutorId ? entry.tutorId : 'Unassigned'),
    students: visibleStudentIds.map((id: string) => {
      const s = studentsMap.get(id);
      return {
        id,
        accountId: s?.accountId || '',
        fullName: s?.fullName || id,
      };
    }),
  };
}

export function createAdminAcademicRouter(requireAdminAuth: RequestHandler) {
  const router = express.Router();
  router.use(requireAdminAuth);
  router.use(express.json({ limit: '1mb' }));

  // Lightweight reference directory for selectors (never exposes sensitive credentials).
  router.get('/directory', (_req: Request, res: Response) => {
    const accounts = loadAccountsStore();
    res.json({
      ok: true,
      students: accounts.students
        .filter((s) => s.accountStatus !== 'Archived')
        .map((s) => ({
          id: s.id,
          accountId: s.accountId,
          fullName: s.fullName,
          email: s.email,
          accountStatus: s.accountStatus,
          academicStatus: s.academicStatus,
          assignedTutorId: s.assignedTutorId || null,
        })),
      tutors: accounts.tutors
        .filter((t) => t.accountStatus !== 'Archived')
        .map((t) => ({
          id: t.id,
          accountId: t.accountId,
          fullName: t.fullName,
          email: t.email,
          accountStatus: t.accountStatus,
          specializations: Array.isArray(t.specializations) ? t.specializations : [],
          assignedStudentIds: Array.isArray(t.assignedStudentIds) ? t.assignedStudentIds : [],
        })),
    });
  });

  // Full overview snapshot for Courses, Timetables, and Academic Management screens.
  router.get('/overview', (_req: Request, res: Response) => {
    const store = loadAcademicStore();
    res.json({
      ok: true,
      data: {
        courses: store.courses,
        enrolments: store.enrolments,
        tutorAssignmentHistory: store.tutorAssignmentHistory,
        classes: store.classes,
        timetableEntries: store.timetableEntries,
        sessions: store.sessions,
        semesters: store.semesters,
        attendanceRecords: store.attendanceRecords,
        auditLogs: store.auditLogs.slice(0, 30),
      },
      summary: {
        totalCourses: store.courses.length,
        activeCourses: store.courses.filter((c) => c.active).length,
        totalEnrolments: store.enrolments.length,
        activeEnrolments: store.enrolments.filter((e) => e.status === 'Active').length,
        totalClasses: store.classes.length,
        activeClasses: store.classes.filter((c) => c.status === 'Active' || c.status === 'Scheduled').length,
        totalTimetableEntries: store.timetableEntries.filter((t) => t.status !== 'Cancelled').length,
        activeSessions: store.sessions.filter((s) => s.status === 'Active').length,
        activeSemesters: store.semesters.filter((s) => s.status === 'Active').length,
        totalAttendanceRecords: store.attendanceRecords.length,
      },
    });
  });

  // --- COURSES ---
  router.post('/courses', (req: Request, res: Response) => {
    const title = cleanText(req.body?.title, 140);
    const code = cleanText(req.body?.code, 30).toUpperCase();
    const category = req.body?.category;
    if (!title || !code || !isValidCourseCategory(category)) {
      res.status(400).json({
        ok: false,
        error: 'Course title, code, and a valid category are required.',
      });
      return;
    }

    const store = loadAcademicStore();
    const slug =
      cleanText(req.body?.id, 60)
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-') ||
      `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}-${crypto.randomBytes(2).toString('hex')}`;

    if (store.courses.some((c) => c.id === slug || c.code.toUpperCase() === code)) {
      res.status(409).json({ ok: false, error: 'A course with that code or identifier already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const course = {
      id: slug,
      code,
      title,
      category,
      description: cleanText(req.body?.description, 1000),
      requirements: cleanText(req.body?.requirements, 500),
      availability:
        req.body?.availability === 'Limited' || req.body?.availability === 'Closed'
          ? (req.body.availability as 'Limited' | 'Closed')
          : ('Open' as const),
      active: req.body?.active !== false,
      assignedTutorIds: cleanStringArray(req.body?.assignedTutorIds, 50, 80),
      createdAt: now,
      updatedAt: now,
    };

    store.courses.push(course);
    appendAcademicAudit(store, getAdminActor(res), 'Course Created', 'course', course.id, `Created ${course.title} (${course.code}).`);
    saveAcademicStore(store);
    res.status(201).json({ ok: true, course });
  });

  router.patch('/courses/:id', (req: Request, res: Response) => {
    const store = loadAcademicStore();
    const course = store.courses.find((c) => c.id === req.params.id);
    if (!course) {
      res.status(404).json({ ok: false, error: 'Course not found.' });
      return;
    }
    const actor = getAdminActor(res);
    const prevTutors = [...course.assignedTutorIds];

    if (req.body?.title !== undefined) course.title = cleanText(req.body.title, 140) || course.title;
    if (req.body?.code !== undefined) course.code = cleanText(req.body.code, 30).toUpperCase() || course.code;
    if (req.body?.category !== undefined && isValidCourseCategory(req.body.category)) {
      course.category = req.body.category;
    }
    if (req.body?.description !== undefined) course.description = cleanText(req.body.description, 1000);
    if (req.body?.requirements !== undefined) course.requirements = cleanText(req.body.requirements, 500);
    if (
      req.body?.availability === 'Open' ||
      req.body?.availability === 'Limited' ||
      req.body?.availability === 'Closed'
    ) {
      course.availability = req.body.availability;
    }
    if (typeof req.body?.active === 'boolean') course.active = req.body.active;
    if (Array.isArray(req.body?.assignedTutorIds)) {
      course.assignedTutorIds = cleanStringArray(req.body.assignedTutorIds, 50, 80);
      const added = course.assignedTutorIds.filter((id) => !prevTutors.includes(id));
      const removed = prevTutors.filter((id) => !course.assignedTutorIds.includes(id));
      const now = new Date().toISOString();
      for (const tid of added) {
        store.tutorAssignmentHistory.unshift({
          id: `tah-${crypto.randomUUID()}`,
          tutorId: tid,
          targetType: 'course',
          targetId: course.id,
          targetLabel: course.title,
          previousTutorId: null,
          action: 'Assigned',
          assignedBy: actor,
          assignedAt: now,
          reason: 'Assigned to course via Course Management.',
        });
      }
      for (const tid of removed) {
        store.tutorAssignmentHistory.unshift({
          id: `tah-${crypto.randomUUID()}`,
          tutorId: tid,
          targetType: 'course',
          targetId: course.id,
          targetLabel: course.title,
          previousTutorId: tid,
          action: 'Removed',
          assignedBy: actor,
          assignedAt: now,
          reason: 'Removed from course via Course Management.',
        });
      }
    }
    course.updatedAt = new Date().toISOString();
    appendAcademicAudit(store, actor, 'Course Updated', 'course', course.id, `Updated ${course.title}.`);
    saveAcademicStore(store);
    res.json({ ok: true, course });
  });

  // --- ACADEMIC ENROLMENTS (Separate from student platform account status) ---
  router.post('/enrolments', (req: Request, res: Response) => {
    const studentId = cleanText(req.body?.studentId, 80);
    const courseId = cleanText(req.body?.courseId, 80);
    const tutorId = cleanText(req.body?.tutorId, 80) || null;
    const statusRaw = req.body?.status;
    const status: EnrolmentStatus = isValidEnrolmentStatus(statusRaw) ? statusRaw : 'Active';

    if (!studentId || !courseId) {
      res.status(400).json({ ok: false, error: 'Student and course are required for enrolment.' });
      return;
    }

    const store = loadAcademicStore();
    const course = store.courses.find((c) => c.id === courseId);
    if (!course) {
      res.status(404).json({ ok: false, error: 'Selected course does not exist.' });
      return;
    }

    const accounts = loadAccountsStore();
    const student = accounts.students.find((s) => s.id === studentId);
    if (!student) {
      res.status(404).json({ ok: false, error: 'Selected student account does not exist.' });
      return;
    }
    if (tutorId && !accounts.tutors.some((t) => t.id === tutorId)) {
      res.status(404).json({ ok: false, error: 'Selected tutor account does not exist.' });
      return;
    }

    const duplicate = store.enrolments.find(
      (e) => e.studentId === studentId && e.courseId === courseId && e.status !== 'Withdrawn' && e.status !== 'Completed'
    );
    if (duplicate) {
      res.status(409).json({
        ok: false,
        error: 'This student already has an active or pending enrolment in the selected course.',
      });
      return;
    }

    const now = new Date().toISOString();
    const actor = getAdminActor(res);
    const enrolment = {
      id: `enr-${crypto.randomUUID()}`,
      studentId,
      courseId,
      tutorId,
      sessionId: cleanText(req.body?.sessionId, 80) || null,
      semesterId: cleanText(req.body?.semesterId, 80) || null,
      enrolmentDate: cleanText(req.body?.enrolmentDate, 20) || now.slice(0, 10),
      expectedCommencementDate: cleanText(req.body?.expectedCommencementDate, 20) || now.slice(0, 10),
      status,
      notes: cleanText(req.body?.notes, 500),
      createdAt: now,
      updatedAt: now,
    };

    store.enrolments.unshift(enrolment);
    if (tutorId) {
      const prevTutor = student.assignedTutorId || null;
      student.assignedTutorId = tutorId;
      syncStudentTutorAssignment(accounts, studentId, tutorId);
      saveAccountsStore(accounts);
      store.tutorAssignmentHistory.unshift({
        id: `tah-${crypto.randomUUID()}`,
        tutorId,
        targetType: 'student',
        targetId: studentId,
        targetLabel: student.fullName || studentId,
        previousTutorId: prevTutor,
        action: prevTutor && prevTutor !== tutorId ? 'Reassigned' : 'Assigned',
        assignedBy: actor,
        assignedAt: now,
        reason: `Assigned during enrolment in ${course.title}.`,
      });
    }

    appendAcademicAudit(
      store,
      actor,
      'Student Enrolled',
      'enrolment',
      enrolment.id,
      `Enrolled ${student.fullName || studentId} in ${course.title} (${status}).`
    );
    saveAcademicStore(store);
    res.status(201).json({ ok: true, enrolment });
  });

  router.patch('/enrolments/:id', (req: Request, res: Response) => {
    const store = loadAcademicStore();
    const enrolment = store.enrolments.find((e) => e.id === req.params.id);
    if (!enrolment) {
      res.status(404).json({ ok: false, error: 'Enrolment record not found.' });
      return;
    }

    const actor = getAdminActor(res);
    const now = new Date().toISOString();
    const prevTutor = enrolment.tutorId;

    if (req.body?.status !== undefined && isValidEnrolmentStatus(req.body.status)) {
      enrolment.status = req.body.status;
    }
    if (req.body?.expectedCommencementDate !== undefined) {
      enrolment.expectedCommencementDate = cleanText(req.body.expectedCommencementDate, 20);
    }
    if (req.body?.sessionId !== undefined) enrolment.sessionId = cleanText(req.body.sessionId, 80) || null;
    if (req.body?.semesterId !== undefined) enrolment.semesterId = cleanText(req.body.semesterId, 80) || null;
    if (req.body?.notes !== undefined) enrolment.notes = cleanText(req.body.notes, 500);
    if (req.body?.tutorId !== undefined) {
      const nextTutor = cleanText(req.body.tutorId, 80) || null;
      enrolment.tutorId = nextTutor;
      if (nextTutor !== prevTutor) {
        const accounts = loadAccountsStore();
        const student = accounts.students.find((s) => s.id === enrolment.studentId);
        if (student && nextTutor && accounts.tutors.some((t) => t.id === nextTutor)) {
          student.assignedTutorId = nextTutor;
          syncStudentTutorAssignment(accounts, student.id, nextTutor);
          saveAccountsStore(accounts);
        }
        store.tutorAssignmentHistory.unshift({
          id: `tah-${crypto.randomUUID()}`,
          tutorId: nextTutor || prevTutor || '',
          targetType: 'student',
          targetId: enrolment.studentId,
          targetLabel: student?.fullName || enrolment.studentId,
          previousTutorId: prevTutor,
          action: nextTutor ? (prevTutor ? 'Reassigned' : 'Assigned') : 'Removed',
          assignedBy: actor,
          assignedAt: now,
          reason: cleanText(req.body?.reason, 300) || 'Updated via Academic Enrolment.',
        });
      }
    }
    enrolment.updatedAt = now;
    appendAcademicAudit(
      store,
      actor,
      'Enrolment Updated',
      'enrolment',
      enrolment.id,
      `Enrolment status set to ${enrolment.status}.`
    );
    saveAcademicStore(store);
    res.json({ ok: true, enrolment });
  });

  // --- DEDICATED TUTOR ASSIGNMENT (Individual Student) ---
  router.post('/tutor-assignments', (req: Request, res: Response) => {
    const studentId = cleanText(req.body?.studentId, 80);
    const tutorId = cleanText(req.body?.tutorId, 80) || null;
    const reason = cleanText(req.body?.reason, 300) || 'Administrative tutor assignment.';

    if (!studentId) {
      res.status(400).json({ ok: false, error: 'Student ID is required.' });
      return;
    }

    const accounts = loadAccountsStore();
    const student = accounts.students.find((s) => s.id === studentId);
    if (!student) {
      res.status(404).json({ ok: false, error: 'Student account not found.' });
      return;
    }
    if (tutorId && !accounts.tutors.some((t) => t.id === tutorId)) {
      res.status(404).json({ ok: false, error: 'Tutor account not found.' });
      return;
    }

    const prevTutorId = student.assignedTutorId || null;
    student.assignedTutorId = tutorId;
    syncStudentTutorAssignment(accounts, studentId, tutorId);
    saveAccountsStore(accounts);

    const store = loadAcademicStore();
    const now = new Date().toISOString();
    const actor = getAdminActor(res);
    const entry = {
      id: `tah-${crypto.randomUUID()}`,
      tutorId: tutorId || prevTutorId || '',
      targetType: 'student' as const,
      targetId: studentId,
      targetLabel: student.fullName || studentId,
      previousTutorId: prevTutorId,
      action: tutorId ? (prevTutorId && prevTutorId !== tutorId ? ('Reassigned' as const) : ('Assigned' as const)) : ('Removed' as const),
      assignedBy: actor,
      assignedAt: now,
      reason,
    };
    store.tutorAssignmentHistory.unshift(entry);
    appendAcademicAudit(store, actor, `Tutor ${entry.action}`, 'tutor-assignment', studentId, `${entry.targetLabel}: ${reason}`);
    saveAcademicStore(store);

    res.status(201).json({ ok: true, assignment: entry });
  });

  // --- CLASSES ---
  router.post('/classes', (req: Request, res: Response) => {
    const name = cleanText(req.body?.name, 140);
    const courseId = cleanText(req.body?.courseId, 80);
    const tutorId = cleanText(req.body?.tutorId, 80) || null;
    const studentIds = cleanStringArray(req.body?.studentIds, 60, 80);
    const format: ClassFormat = req.body?.format === 'Physical' ? 'Physical' : 'Online';
    const type: ClassType = req.body?.type === 'Group' ? 'Group' : 'Individual';

    if (!name || !courseId) {
      res.status(400).json({ ok: false, error: 'Class name and course are required.' });
      return;
    }
    if (type === 'Individual' && studentIds.length > 1) {
      res.status(400).json({
        ok: false,
        error: 'Individual classes may only have one assigned student. Switch class type to Group for multiple students.',
      });
      return;
    }

    const store = loadAcademicStore();
    if (!store.courses.some((c) => c.id === courseId)) {
      res.status(404).json({ ok: false, error: 'Selected course not found.' });
      return;
    }

    const now = new Date().toISOString();
    const actor = getAdminActor(res);
    const cls = {
      id: `cls-${crypto.randomUUID()}`,
      referenceCode: generateClassReferenceCode(store),
      name,
      courseId,
      tutorId,
      studentIds,
      format,
      type,
      meetingLink: format === 'Online' ? safeMeetingUrl(cleanText(req.body?.meetingLink, 400)) : '',
      location: format === 'Physical' ? cleanText(req.body?.location, 200) : '',
      sessionId: cleanText(req.body?.sessionId, 80) || null,
      semesterId: cleanText(req.body?.semesterId, 80) || null,
      startDate: cleanText(req.body?.startDate, 20) || now.slice(0, 10),
      endDate: cleanText(req.body?.endDate, 20) || '',
      scheduleSummary: cleanText(req.body?.scheduleSummary, 240),
      status:
        req.body?.status === 'Scheduled' ||
        req.body?.status === 'Completed' ||
        req.body?.status === 'Cancelled'
          ? (req.body.status as ClassStatus)
          : ('Active' as ClassStatus),
      notes: cleanText(req.body?.notes, 600),
      createdAt: now,
      updatedAt: now,
    };

    store.classes.unshift(cls);
    if (tutorId) {
      store.tutorAssignmentHistory.unshift({
        id: `tah-${crypto.randomUUID()}`,
        tutorId,
        targetType: 'class',
        targetId: cls.id,
        targetLabel: `${cls.name} (${cls.referenceCode})`,
        previousTutorId: null,
        action: 'Assigned',
        assignedBy: actor,
        assignedAt: now,
        reason: 'Assigned when creating class.',
      });
    }
    appendAcademicAudit(store, actor, 'Class Created', 'class', cls.id, `Created ${cls.name} (${cls.referenceCode}).`);
    saveAcademicStore(store);
    res.status(201).json({ ok: true, classItem: cls });
  });

  router.patch('/classes/:id', (req: Request, res: Response) => {
    const store = loadAcademicStore();
    const cls = store.classes.find((c) => c.id === req.params.id);
    if (!cls) {
      res.status(404).json({ ok: false, error: 'Class not found.' });
      return;
    }

    const nextType: ClassType =
      req.body?.type === 'Group' ? 'Group' : req.body?.type === 'Individual' ? 'Individual' : cls.type;
    const nextStudents = Array.isArray(req.body?.studentIds)
      ? cleanStringArray(req.body.studentIds, 60, 80)
      : cls.studentIds;

    if (nextType === 'Individual' && nextStudents.length > 1) {
      res.status(400).json({
        ok: false,
        error: 'Individual classes may only have one assigned student.',
      });
      return;
    }

    const actor = getAdminActor(res);
    const prevTutor = cls.tutorId;
    const now = new Date().toISOString();

    if (req.body?.name !== undefined) cls.name = cleanText(req.body.name, 140) || cls.name;
    if (req.body?.courseId !== undefined && store.courses.some((c) => c.id === req.body.courseId)) {
      cls.courseId = req.body.courseId;
    }
    cls.type = nextType;
    cls.studentIds = nextStudents;
    if (req.body?.format === 'Online' || req.body?.format === 'Physical') cls.format = req.body.format;
    if (req.body?.meetingLink !== undefined) {
      cls.meetingLink = safeMeetingUrl(cleanText(req.body.meetingLink, 400));
    }
    if (req.body?.location !== undefined) cls.location = cleanText(req.body.location, 200);
    if (req.body?.sessionId !== undefined) cls.sessionId = cleanText(req.body.sessionId, 80) || null;
    if (req.body?.semesterId !== undefined) cls.semesterId = cleanText(req.body.semesterId, 80) || null;
    if (req.body?.startDate !== undefined) cls.startDate = cleanText(req.body.startDate, 20);
    if (req.body?.endDate !== undefined) cls.endDate = cleanText(req.body.endDate, 20);
    if (req.body?.scheduleSummary !== undefined) cls.scheduleSummary = cleanText(req.body.scheduleSummary, 240);
    if (
      req.body?.status === 'Active' ||
      req.body?.status === 'Scheduled' ||
      req.body?.status === 'Completed' ||
      req.body?.status === 'Cancelled'
    ) {
      cls.status = req.body.status;
    }
    if (req.body?.notes !== undefined) cls.notes = cleanText(req.body.notes, 600);
    if (req.body?.tutorId !== undefined) {
      const nextTutor = cleanText(req.body.tutorId, 80) || null;
      cls.tutorId = nextTutor;
      if (nextTutor !== prevTutor) {
        store.tutorAssignmentHistory.unshift({
          id: `tah-${crypto.randomUUID()}`,
          tutorId: nextTutor || prevTutor || '',
          targetType: 'class',
          targetId: cls.id,
          targetLabel: `${cls.name} (${cls.referenceCode})`,
          previousTutorId: prevTutor,
          action: nextTutor ? (prevTutor ? 'Reassigned' : 'Assigned') : 'Removed',
          assignedBy: actor,
          assignedAt: now,
          reason: cleanText(req.body?.reason, 300) || 'Class tutor updated.',
        });
      }
    }

    // Keep linked timetable entries in sync with class roster/tutor changes.
    for (const entry of store.timetableEntries) {
      if (entry.classId === cls.id) {
        entry.tutorId = cls.tutorId;
        entry.studentIds = [...cls.studentIds];
        entry.courseId = cls.courseId;
        entry.format = cls.format;
        entry.meetingLink = cls.meetingLink;
        entry.location = cls.location;
      }
    }

    cls.updatedAt = now;
    appendAcademicAudit(store, actor, 'Class Updated', 'class', cls.id, `Updated ${cls.name} (${cls.referenceCode}).`);
    saveAcademicStore(store);
    res.json({ ok: true, classItem: cls });
  });

  // --- TIMETABLE ENTRIES (WITH CONFLICT DETECTION & LOGGED OVERRIDE) ---
  router.post('/timetable', (req: Request, res: Response) => {
    const classId = cleanText(req.body?.classId, 80);
    const dayOfWeek = req.body?.dayOfWeek;
    const startTime = cleanText(req.body?.startTime, 10);
    const endTime = cleanText(req.body?.endTime, 10);
    const specificDate = cleanText(req.body?.specificDate, 20) || null;

    if (!classId || !isValidDayOfWeek(dayOfWeek)) {
      res.status(400).json({ ok: false, error: 'Class and valid day of week are required.' });
      return;
    }
    const startMin = parseTimeToMinutes(startTime);
    const endMin = parseTimeToMinutes(endTime);
    if (startMin === null || endMin === null || endMin <= startMin) {
      res.status(400).json({
        ok: false,
        error: 'Please provide valid 24-hour start and end times where end time is after start time.',
      });
      return;
    }

    const store = loadAcademicStore();
    const cls = store.classes.find((c) => c.id === classId);
    if (!cls) {
      res.status(404).json({ ok: false, error: 'Selected class not found.' });
      return;
    }

    const conflicts = detectTimetableConflicts(store, {
      dayOfWeek,
      specificDate,
      startTime,
      endTime,
      tutorId: cls.tutorId,
      studentIds: cls.studentIds,
    });

    const overrideConflicts = Boolean(req.body?.overrideConflicts);
    const overrideReason = cleanText(req.body?.overrideReason, 500);

    if (conflicts.length > 0 && (!overrideConflicts || !overrideReason)) {
      res.status(409).json({
        ok: false,
        error:
          conflicts.length === 1
            ? conflicts[0].message
            : `${conflicts.length} scheduling conflict(s) detected. Adjust the time slot or provide an override reason.`,
        conflicts,
      });
      return;
    }

    const now = new Date().toISOString();
    const actor = getAdminActor(res);
    const entry = {
      id: `tt-${crypto.randomUUID()}`,
      classId: cls.id,
      courseId: cls.courseId,
      tutorId: cls.tutorId,
      studentIds: [...cls.studentIds],
      dayOfWeek,
      specificDate,
      startTime,
      endTime,
      durationMinutes: endMin - startMin,
      format: cls.format,
      meetingLink: cls.meetingLink,
      location: cls.location,
      status: 'Scheduled' as TimetableStatus,
      notes: cleanText(req.body?.notes, 400),
      conflictOverride:
        conflicts.length > 0
          ? {
              overridden: true,
              reason: overrideReason,
              overriddenBy: actor,
              overriddenAt: now,
              warnings: conflicts.map((c) => c.message),
            }
          : null,
      createdAt: now,
      updatedAt: now,
    };

    store.timetableEntries.push(entry);
    appendAcademicAudit(
      store,
      actor,
      conflicts.length > 0 ? 'Timetable Entry Created (Conflict Override)' : 'Timetable Entry Created',
      'timetable',
      entry.id,
      `${cls.name} on ${dayOfWeek} ${startTime}-${endTime}${conflicts.length > 0 ? ` | Override: ${overrideReason}` : ''}`
    );
    saveAcademicStore(store);
    res.status(201).json({ ok: true, entry, conflicts });
  });

  router.patch('/timetable/:id', (req: Request, res: Response) => {
    const store = loadAcademicStore();
    const entry = store.timetableEntries.find((t) => t.id === req.params.id);
    if (!entry) {
      res.status(404).json({ ok: false, error: 'Timetable entry not found.' });
      return;
    }

    const nextDay = isValidDayOfWeek(req.body?.dayOfWeek) ? req.body.dayOfWeek : entry.dayOfWeek;
    const nextStart = req.body?.startTime !== undefined ? cleanText(req.body.startTime, 10) : entry.startTime;
    const nextEnd = req.body?.endTime !== undefined ? cleanText(req.body.endTime, 10) : entry.endTime;
    const nextDate = req.body?.specificDate !== undefined ? cleanText(req.body.specificDate, 20) || null : entry.specificDate;
    const nextStatus: TimetableStatus =
      req.body?.status === 'Scheduled' ||
      req.body?.status === 'Rescheduled' ||
      req.body?.status === 'Cancelled' ||
      req.body?.status === 'Completed'
        ? req.body.status
        : entry.status;

    const startMin = parseTimeToMinutes(nextStart);
    const endMin = parseTimeToMinutes(nextEnd);
    if (startMin === null || endMin === null || endMin <= startMin) {
      res.status(400).json({ ok: false, error: 'Invalid start or end time.' });
      return;
    }

    let conflicts = [] as ReturnType<typeof detectTimetableConflicts>;
    const overrideConflicts = Boolean(req.body?.overrideConflicts);
    const overrideReason = cleanText(req.body?.overrideReason, 500);

    if (nextStatus !== 'Cancelled') {
      conflicts = detectTimetableConflicts(
        store,
        {
          dayOfWeek: nextDay,
          specificDate: nextDate,
          startTime: nextStart,
          endTime: nextEnd,
          tutorId: entry.tutorId,
          studentIds: entry.studentIds,
        },
        entry.id
      );

      if (conflicts.length > 0 && (!overrideConflicts || !overrideReason)) {
        res.status(409).json({
          ok: false,
          error:
            conflicts.length === 1
              ? conflicts[0].message
              : `${conflicts.length} scheduling conflict(s) detected.`,
          conflicts,
        });
        return;
      }
    }

    const now = new Date().toISOString();
    const actor = getAdminActor(res);
    entry.dayOfWeek = nextDay;
    entry.startTime = nextStart;
    entry.endTime = nextEnd;
    entry.durationMinutes = endMin - startMin;
    entry.specificDate = nextDate;
    entry.status = nextStatus;
    if (req.body?.notes !== undefined) entry.notes = cleanText(req.body.notes, 400);
    if (conflicts.length > 0) {
      entry.conflictOverride = {
        overridden: true,
        reason: overrideReason,
        overriddenBy: actor,
        overriddenAt: now,
        warnings: conflicts.map((c) => c.message),
      };
    }
    entry.updatedAt = now;

    appendAcademicAudit(
      store,
      actor,
      `Timetable Entry ${nextStatus}`,
      'timetable',
      entry.id,
      `Updated to ${nextDay} ${nextStart}-${nextEnd} (${nextStatus}).`
    );
    saveAcademicStore(store);
    res.json({ ok: true, entry, conflicts });
  });

  router.delete('/timetable/:id', (req: Request, res: Response) => {
    const store = loadAcademicStore();
    const idx = store.timetableEntries.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Timetable entry not found.' });
      return;
    }
    const [removed] = store.timetableEntries.splice(idx, 1);
    appendAcademicAudit(
      store,
      getAdminActor(res),
      'Timetable Entry Deleted',
      'timetable',
      removed.id,
      `Removed ${removed.dayOfWeek} ${removed.startTime}-${removed.endTime}.`
    );
    saveAcademicStore(store);
    res.json({ ok: true });
  });

  // --- ACADEMIC SESSIONS & 4-MONTH SEMESTERS ---
  router.post('/sessions', (req: Request, res: Response) => {
    const name = cleanText(req.body?.name, 120);
    const startDate = cleanText(req.body?.startDate, 20);
    const endDate = cleanText(req.body?.endDate, 20);
    if (!name || !startDate || !endDate) {
      res.status(400).json({ ok: false, error: 'Session name, start date, and end date are required.' });
      return;
    }
    const store = loadAcademicStore();
    const now = new Date().toISOString();
    const session = {
      id: `ses-${crypto.randomUUID()}`,
      name,
      startDate,
      endDate,
      status:
        req.body?.status === 'Active' || req.body?.status === 'Completed'
          ? (req.body.status as 'Active' | 'Completed')
          : ('Planned' as const),
      notes: cleanText(req.body?.notes, 500),
      createdAt: now,
      updatedAt: now,
    };
    store.sessions.unshift(session);
    appendAcademicAudit(store, getAdminActor(res), 'Academic Session Created', 'session', session.id, `Created ${session.name}.`);
    saveAcademicStore(store);
    res.status(201).json({ ok: true, session });
  });

  router.patch('/sessions/:id', (req: Request, res: Response) => {
    const store = loadAcademicStore();
    const session = store.sessions.find((s) => s.id === req.params.id);
    if (!session) {
      res.status(404).json({ ok: false, error: 'Academic session not found.' });
      return;
    }
    if (req.body?.name !== undefined) session.name = cleanText(req.body.name, 120) || session.name;
    if (req.body?.startDate !== undefined) session.startDate = cleanText(req.body.startDate, 20);
    if (req.body?.endDate !== undefined) session.endDate = cleanText(req.body.endDate, 20);
    if (req.body?.status === 'Planned' || req.body?.status === 'Active' || req.body?.status === 'Completed') {
      session.status = req.body.status;
    }
    if (req.body?.notes !== undefined) session.notes = cleanText(req.body.notes, 500);
    session.updatedAt = new Date().toISOString();
    saveAcademicStore(store);
    res.json({ ok: true, session });
  });

  router.post('/semesters', (req: Request, res: Response) => {
    const sessionId = cleanText(req.body?.sessionId, 80);
    const name = cleanText(req.body?.name, 120);
    const startDate = cleanText(req.body?.startDate, 20);
    const endDate = cleanText(req.body?.endDate, 20);
    if (!sessionId || !name || !startDate || !endDate) {
      res.status(400).json({
        ok: false,
        error: 'Session, semester name, start date, and end date are required.',
      });
      return;
    }
    const store = loadAcademicStore();
    if (!store.sessions.some((s) => s.id === sessionId)) {
      res.status(404).json({ ok: false, error: 'Parent academic session not found.' });
      return;
    }
    const now = new Date().toISOString();
    const semester = {
      id: `sem-${crypto.randomUUID()}`,
      sessionId,
      name,
      startDate,
      endDate,
      enrolmentStartDate: cleanText(req.body?.enrolmentStartDate, 20) || startDate,
      enrolmentEndDate: cleanText(req.body?.enrolmentEndDate, 20) || startDate,
      courseIds: cleanStringArray(req.body?.courseIds, 40, 80),
      status:
        req.body?.status === 'Active' || req.body?.status === 'Completed'
          ? (req.body.status as 'Active' | 'Completed')
          : ('Planned' as const),
      createdAt: now,
      updatedAt: now,
    };
    store.semesters.unshift(semester);
    appendAcademicAudit(store, getAdminActor(res), 'Semester Created', 'semester', semester.id, `Created ${semester.name}.`);
    saveAcademicStore(store);
    res.status(201).json({ ok: true, semester });
  });

  router.patch('/semesters/:id', (req: Request, res: Response) => {
    const store = loadAcademicStore();
    const semester = store.semesters.find((s) => s.id === req.params.id);
    if (!semester) {
      res.status(404).json({ ok: false, error: 'Semester not found.' });
      return;
    }
    if (req.body?.name !== undefined) semester.name = cleanText(req.body.name, 120) || semester.name;
    if (req.body?.startDate !== undefined) semester.startDate = cleanText(req.body.startDate, 20);
    if (req.body?.endDate !== undefined) semester.endDate = cleanText(req.body.endDate, 20);
    if (req.body?.enrolmentStartDate !== undefined) semester.enrolmentStartDate = cleanText(req.body.enrolmentStartDate, 20);
    if (req.body?.enrolmentEndDate !== undefined) semester.enrolmentEndDate = cleanText(req.body.enrolmentEndDate, 20);
    if (Array.isArray(req.body?.courseIds)) semester.courseIds = cleanStringArray(req.body.courseIds, 40, 80);
    if (req.body?.status === 'Planned' || req.body?.status === 'Active' || req.body?.status === 'Completed') {
      semester.status = req.body.status;
    }
    semester.updatedAt = new Date().toISOString();
    saveAcademicStore(store);
    res.json({ ok: true, semester });
  });

  // --- ATTENDANCE FOUNDATION ---
  router.post('/attendance', (req: Request, res: Response) => {
    const classId = cleanText(req.body?.classId, 80);
    const studentId = cleanText(req.body?.studentId, 80);
    const date = cleanText(req.body?.date, 20);
    const status = req.body?.status;
    if (!classId || !studentId || !date || !isValidAttendanceStatus(status)) {
      res.status(400).json({
        ok: false,
        error: 'Class, student, date, and valid attendance status are required.',
      });
      return;
    }
    const store = loadAcademicStore();
    const cls = store.classes.find((c) => c.id === classId);
    if (!cls) {
      res.status(404).json({ ok: false, error: 'Class not found.' });
      return;
    }

    const now = new Date().toISOString();
    const actor = getAdminActor(res);
    const existing = store.attendanceRecords.find(
      (a) => a.classId === classId && a.studentId === studentId && a.date === date
    );
    if (existing) {
      existing.status = status;
      existing.absenceReason = cleanText(req.body?.absenceReason, 300);
      existing.tutorRemarks = cleanText(req.body?.tutorRemarks, 500);
      existing.recordedBy = actor;
      existing.recordedByRole = 'admin';
      existing.recordedAt = now;
      saveAcademicStore(store);
      res.json({ ok: true, record: existing });
      return;
    }

    const record = {
      id: `att-${crypto.randomUUID()}`,
      classId,
      courseId: cls.courseId,
      studentId,
      timetableEntryId: cleanText(req.body?.timetableEntryId, 80) || null,
      date,
      status,
      absenceReason: cleanText(req.body?.absenceReason, 300),
      tutorRemarks: cleanText(req.body?.tutorRemarks, 500),
      recordedBy: actor,
      recordedByRole: 'admin' as const,
      recordedAt: now,
    };
    store.attendanceRecords.unshift(record);
    saveAcademicStore(store);
    res.status(201).json({ ok: true, record });
  });

  return router;
}

// Strict portal user session middleware (reads hashed Bearer token from Stage 4 auth store
// and confirms the user account is still Active in accounts-store.json).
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

export function createPortalAcademicRouter() {
  const router = express.Router();
  router.use(requirePortalUserAuth);
  router.use(express.json({ limit: '256kb' }));

  // Role-scoped overview for Student or Tutor (Parents use /me/children).
  router.get('/me/overview', (_req: Request, res: Response) => {
    const user = res.locals.portalUser as PortalUserContext;
    const store = loadAcademicStore();
    const { students, tutors } = buildDirectoryMaps();

    if (user.category === 'students') {
      const enrolments = store.enrolments
        .filter((e) => e.studentId === user.userId)
        .map((e) => ({
          ...e,
          courseTitle: store.courses.find((c) => c.id === e.courseId)?.title || e.courseId,
          tutorName: e.tutorId ? tutors.get(e.tutorId)?.fullName || e.tutorId : 'Unassigned',
        }));
      const classes = store.classes
        .filter((c) => c.studentIds.includes(user.userId))
        .map((c) => ({
          id: c.id,
          referenceCode: c.referenceCode,
          name: c.name,
          courseId: c.courseId,
          courseTitle: store.courses.find((cr) => cr.id === c.courseId)?.title || c.courseId,
          format: c.format,
          type: c.type,
          meetingLink: c.meetingLink,
          location: c.location,
          scheduleSummary: c.scheduleSummary,
          status: c.status,
          tutorName: c.tutorId ? tutors.get(c.tutorId)?.fullName || c.tutorId : 'Unassigned',
        }));
      const attendance = store.attendanceRecords.filter((a) => a.studentId === user.userId);
      res.json({ ok: true, role: 'students', user, enrolments, classes, attendance });
      return;
    }

    if (user.category === 'tutors') {
      const assignedClasses = store.classes
        .filter((c) => c.tutorId === user.userId)
        .map((c) => ({
          ...c,
          courseTitle: store.courses.find((cr) => cr.id === c.courseId)?.title || c.courseId,
          students: c.studentIds.map((id) => ({
            id,
            accountId: students.get(id)?.accountId || '',
            fullName: students.get(id)?.fullName || id,
          })),
        }));
      const studentIdSet = new Set<string>();
      for (const c of assignedClasses) for (const s of c.studentIds) studentIdSet.add(s);
      const assignedStudents = Array.from(studentIdSet).map((id) => ({
        id,
        accountId: students.get(id)?.accountId || '',
        fullName: students.get(id)?.fullName || id,
        email: students.get(id)?.email || '',
        academicStatus: students.get(id)?.academicStatus || '',
      }));
      const assignedCourseIds = new Set(assignedClasses.map((c) => c.courseId));
      const courses = store.courses.filter(
        (c) => c.assignedTutorIds.includes(user.userId) || assignedCourseIds.has(c.id)
      );
      const recentAttendance = store.attendanceRecords.filter((a) =>
        assignedClasses.some((c) => c.id === a.classId)
      );
      res.json({
        ok: true,
        role: 'tutors',
        user,
        classes: assignedClasses,
        students: assignedStudents,
        courses,
        attendance: recentAttendance.slice(0, 60),
      });
      return;
    }

    res.status(403).json({
      ok: false,
      error: 'Use /api/academic/me/children to access authorised linked child records.',
    });
  });

  // Strict own-timetable endpoint for Student (own classes only) or Tutor (assigned teaching only).
  router.get('/me/timetable', (_req: Request, res: Response) => {
    const user = res.locals.portalUser as PortalUserContext;
    const store = loadAcademicStore();
    const { students, tutors } = buildDirectoryMaps();

    if (user.category === 'students') {
      const ownEntries = store.timetableEntries
        .filter((e) => e.studentIds.includes(user.userId))
        .map((e) =>
          enrichTimetableEntry(e, store, students, tutors, {
            maskOtherStudentsForId: user.userId,
          })
        );
      res.json({ ok: true, role: 'students', entries: ownEntries });
      return;
    }

    if (user.category === 'tutors') {
      const tutorEntries = store.timetableEntries
        .filter((e) => e.tutorId === user.userId)
        .map((e) => enrichTimetableEntry(e, store, students, tutors));
      res.json({ ok: true, role: 'tutors', entries: tutorEntries });
      return;
    }

    res.status(403).json({
      ok: false,
      error: 'Parent accounts must request a specific authorised child timetable.',
    });
  });

  // Parent linked children list (strictly Authorised links only).
  router.get('/me/children', (_req: Request, res: Response) => {
    const user = res.locals.portalUser as PortalUserContext;
    if (user.category !== 'parents') {
      res.status(403).json({ ok: false, error: 'This endpoint is restricted to parent/guardian accounts.' });
      return;
    }
    const { accounts, students } = buildDirectoryMaps();
    const authorisedLinks = accounts.links.filter(
      (l) => l.parentId === user.userId && l.status === 'Authorised'
    );
    const children = authorisedLinks
      .map((l) => {
        const s = students.get(l.studentId);
        if (!s) return null;
        return {
          linkId: l.id,
          studentId: s.id,
          accountId: s.accountId,
          fullName: s.fullName,
          relationshipType: l.relationshipType || 'Guardian',
          permissions: l.permissions || {},
          canViewTimetable: Boolean(l.permissions?.viewTimetable !== false),
          canViewAttendance: Boolean(l.permissions?.viewAttendance !== false),
          canViewTuition: Boolean(l.permissions?.viewTuition === true),
        };
      })
      .filter(Boolean);

    res.json({ ok: true, children });
  });

  // Parent viewing a linked child's timetable (strict backend ownership + permission check).
  router.get('/me/children/:studentId/timetable', (req: Request, res: Response) => {
    const user = res.locals.portalUser as PortalUserContext;
    if (user.category !== 'parents') {
      res.status(403).json({ ok: false, error: 'Only authorised parent/guardian accounts may access this resource.' });
      return;
    }

    const { accounts, students, tutors } = buildDirectoryMaps();
    const studentId = req.params.studentId;
    const link = accounts.links.find(
      (l) => l.parentId === user.userId && l.studentId === studentId && l.status === 'Authorised'
    );
    if (!link) {
      res.status(403).json({
        ok: false,
        error: 'You are not authorised to view records for this student.',
      });
      return;
    }
    if (link.permissions?.viewTimetable === false) {
      res.status(403).json({
        ok: false,
        error: 'Timetable visibility has not been granted for this linked student.',
      });
      return;
    }

    const store = loadAcademicStore();
    const entries = store.timetableEntries
      .filter((e) => e.studentIds.includes(studentId))
      .map((e) =>
        enrichTimetableEntry(e, store, students, tutors, {
          maskOtherStudentsForId: studentId,
        })
      );
    const attendance =
      link.permissions?.viewAttendance === false
        ? []
        : store.attendanceRecords.filter((a) => a.studentId === studentId);

    const child = students.get(studentId);
    res.json({
      ok: true,
      student: {
        id: studentId,
        accountId: child?.accountId || '',
        fullName: child?.fullName || studentId,
      },
      entries,
      attendance,
    });
  });

  // Tutor attendance recording (strictly limited to assigned classes; cannot edit schedules).
  router.post('/me/attendance', (req: Request, res: Response) => {
    const user = res.locals.portalUser as PortalUserContext;
    if (user.category !== 'tutors') {
      res.status(403).json({ ok: false, error: 'Only assigned tutors may record class attendance.' });
      return;
    }

    const classId = cleanText(req.body?.classId, 80);
    const studentId = cleanText(req.body?.studentId, 80);
    const date = cleanText(req.body?.date, 20);
    const status = req.body?.status;
    if (!classId || !studentId || !date || !isValidAttendanceStatus(status)) {
      res.status(400).json({
        ok: false,
        error: 'Class, student, date, and valid attendance status are required.',
      });
      return;
    }

    const store = loadAcademicStore();
    const cls = store.classes.find((c) => c.id === classId);
    if (!cls || cls.tutorId !== user.userId) {
      res.status(403).json({
        ok: false,
        error: 'You are not assigned as the tutor for this class.',
      });
      return;
    }
    if (!cls.studentIds.includes(studentId)) {
      res.status(403).json({
        ok: false,
        error: 'This student is not enrolled in the selected class.',
      });
      return;
    }

    const now = new Date().toISOString();
    const existing = store.attendanceRecords.find(
      (a) => a.classId === classId && a.studentId === studentId && a.date === date
    );
    if (existing) {
      existing.status = status;
      existing.absenceReason = cleanText(req.body?.absenceReason, 300);
      existing.tutorRemarks = cleanText(req.body?.tutorRemarks, 500);
      existing.recordedBy = user.email;
      existing.recordedByRole = 'tutor';
      existing.recordedAt = now;
      saveAcademicStore(store);
      res.json({ ok: true, record: existing });
      return;
    }

    const record = {
      id: `att-${crypto.randomUUID()}`,
      classId,
      courseId: cls.courseId,
      studentId,
      timetableEntryId: cleanText(req.body?.timetableEntryId, 80) || null,
      date,
      status,
      absenceReason: cleanText(req.body?.absenceReason, 300),
      tutorRemarks: cleanText(req.body?.tutorRemarks, 500),
      recordedBy: user.email,
      recordedByRole: 'tutor' as const,
      recordedAt: now,
    };
    store.attendanceRecords.unshift(record);
    saveAcademicStore(store);
    res.status(201).json({ ok: true, record });
  });

  return router;
}
