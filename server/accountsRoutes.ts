import express, { type NextFunction, type Request, type Response } from 'express';
import {
  type AccountCategory,
  type AccountStatus,
  appendAuditLog,
  cleanEmail,
  cleanStringArray,
  cleanText,
  computeAccountsSummary,
  generateRecordUuid,
  generateUniqueAccountId,
  hasDuplicateEmail,
  isValidAcademicStatus,
  isValidAccountStatus,
  isValidEmail,
  loadAccountsStore,
  sanitizePhotoUrl,
  saveAccountsStore,
  syncStudentTutorAssignment,
  syncTutorStudentsList,
} from './accountsStore.ts';
import { initiateAccountInvitation } from './authLifecycleRoutes.ts';

type AuthMiddleware = (req: Request, res: Response, next: NextFunction) => void;

const VALID_CATEGORIES: AccountCategory[] = ['students', 'parents', 'tutors'];
const VALID_SPONSORSHIP_TYPES = [
  'Self-Funded',
  'Parent/Guardian',
  'Relative',
  'Organisation',
  'Other',
  'Not Specified',
];
const VALID_LINK_STATUSES = ['Pending Approval', 'Authorised', 'Revoked'];

function getActor(res: Response): string {
  const session = res.locals.adminSession as { displayName?: string; email?: string } | undefined;
  return session?.displayName || session?.email || 'Administrator';
}

function isValidCategory(value: string): value is AccountCategory {
  return VALID_CATEGORIES.includes(value as AccountCategory);
}

function sanitizeSponsorship(input: unknown) {
  const raw = typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
  const typeStr = cleanText(raw.type, 40);
  return {
    type: VALID_SPONSORSHIP_TYPES.includes(typeStr) ? typeStr : 'Not Specified',
    sponsorName: cleanText(raw.sponsorName, 140),
    sponsorContact: cleanText(raw.sponsorContact, 140),
    notes: cleanText(raw.notes, 500),
  };
}

function sanitizePermissions(input: unknown) {
  const raw = typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
  return {
    viewProgress: raw.viewProgress !== false,
    viewAttendance: raw.viewAttendance !== false,
    viewTimetable: raw.viewTimetable !== false,
    viewReports: raw.viewReports !== false,
    viewTuition: Boolean(raw.viewTuition),
  };
}

function pickInitialStatus(value: unknown): 'Unverified' | 'Invited' {
  // Never auto-activate a brand-new account solely from admin data entry.
  return value === 'Invited' ? 'Invited' : 'Unverified';
}

export function createAccountsRouter(requireAdminAuth: AuthMiddleware) {
  const router = express.Router();

  // Enforce server-verified administrator access on every account-management route.
  router.use(requireAdminAuth);
  router.use(express.json({ limit: '1mb' }));

  // Live institutional summary & recent account audit activity
  router.get('/summary', (_req, res) => {
    const store = loadAccountsStore();
    res.json({ ok: true, summary: computeAccountsSummary(store) });
  });

  // ---- AUTHORISED STUDENT <-> PARENT LINKING ----
  router.get('/links', (req, res) => {
    const store = loadAccountsStore();
    const studentId = cleanText(req.query.studentId, 120);
    const parentId = cleanText(req.query.parentId, 120);
    let links = store.links;
    if (studentId) links = links.filter((l) => l.studentId === studentId);
    if (parentId) links = links.filter((l) => l.parentId === parentId);
    res.json({ ok: true, items: links });
  });

  router.post('/links', (req, res) => {
    const store = loadAccountsStore();
    const studentId = cleanText(req.body?.studentId, 120);
    const parentId = cleanText(req.body?.parentId, 120);
    const relationship = cleanText(req.body?.relationship, 80) || 'Parent / Guardian';
    const requestedStatus = cleanText(req.body?.status, 40);
    const status =
      requestedStatus === 'Authorised' ? 'Authorised' : 'Pending Approval';

    const student = store.students.find((s) => s.id === studentId);
    const parent = store.parents.find((p) => p.id === parentId);
    if (!student || !parent) {
      res.status(404).json({
        ok: false,
        error: 'Both the student record and parent/guardian record must exist before linking.',
      });
      return;
    }

    const existing = store.links.find(
      (l) => l.studentId === studentId && l.parentId === parentId && l.status !== 'Revoked'
    );
    if (existing) {
      res.status(409).json({
        ok: false,
        error: 'An active or pending link already exists between this student and parent/guardian.',
      });
      return;
    }

    const now = new Date().toISOString();
    const actor = getActor(res);
    const link = {
      id: generateRecordUuid('lnk'),
      studentId,
      parentId,
      relationship,
      status,
      permissions: sanitizePermissions(req.body?.permissions),
      createdAt: now,
      updatedAt: now,
      authorisedBy: status === 'Authorised' ? actor : 'Pending approval',
    };
    store.links.unshift(link);

    appendAuditLog(store, {
      actor,
      category: 'links',
      action: status === 'Authorised' ? 'Authorised Link Created' : 'Link Request Recorded',
      targetId: link.id,
      targetLabel: `${student.fullName} ↔ ${parent.fullName}`,
      details: `Relationship: ${relationship} (${status}).`,
    });

    saveAccountsStore(store);
    res.status(201).json({ ok: true, item: link });
  });

  router.patch('/links/:id', (req, res) => {
    const store = loadAccountsStore();
    const link = store.links.find((l) => l.id === req.params.id);
    if (!link) {
      res.status(404).json({ ok: false, error: 'Relationship record not found.' });
      return;
    }

    const actor = getActor(res);
    const nextStatus = cleanText(req.body?.status, 40);
    if (nextStatus && VALID_LINK_STATUSES.includes(nextStatus)) {
      link.status = nextStatus;
      if (nextStatus === 'Authorised') {
        link.authorisedBy = actor;
      }
    }
    if (typeof req.body?.relationship === 'string' && req.body.relationship.trim()) {
      link.relationship = cleanText(req.body.relationship, 80);
    }
    if (req.body?.permissions && typeof req.body.permissions === 'object') {
      link.permissions = sanitizePermissions(req.body.permissions);
    }
    link.updatedAt = new Date().toISOString();

    const student = store.students.find((s) => s.id === link.studentId);
    const parent = store.parents.find((p) => p.id === link.parentId);
    appendAuditLog(store, {
      actor,
      category: 'links',
      action: `Link Updated (${link.status})`,
      targetId: link.id,
      targetLabel: `${student?.fullName || link.studentId} ↔ ${parent?.fullName || link.parentId}`,
      details: `Updated relationship status/permissions (${link.relationship}).`,
    });

    saveAccountsStore(store);
    res.json({ ok: true, item: link });
  });

  router.delete('/links/:id', (req, res) => {
    const store = loadAccountsStore();
    const idx = store.links.findIndex((l) => l.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Relationship record not found.' });
      return;
    }
    const [removed] = store.links.splice(idx, 1);
    appendAuditLog(store, {
      actor: getActor(res),
      category: 'links',
      action: 'Link Removed',
      targetId: removed.id,
      targetLabel: `${removed.studentId} ↔ ${removed.parentId}`,
      details: 'Authorised student–parent link removed by administrator.',
    });
    saveAccountsStore(store);
    res.json({ ok: true });
  });

  // ---- STUDENTS ----
  router.get('/students', (_req, res) => {
    const store = loadAccountsStore();
    res.json({ ok: true, items: store.students });
  });

  router.get('/students/:id', (req, res) => {
    const store = loadAccountsStore();
    const item = store.students.find((s) => s.id === req.params.id);
    if (!item) {
      res.status(404).json({ ok: false, error: 'Student account not found.' });
      return;
    }
    res.json({ ok: true, item });
  });

  router.post('/students', async (req, res) => {
    const store = loadAccountsStore();
    const fullName = cleanText(req.body?.fullName, 140);
    const email = cleanEmail(req.body?.email);

    if (!fullName) {
      res.status(400).json({ ok: false, error: 'Student full name is required.' });
      return;
    }
    if (email && !isValidEmail(email)) {
      res.status(400).json({ ok: false, error: 'Please provide a valid email address.' });
      return;
    }
    if (email && hasDuplicateEmail(store, 'students', email)) {
      res.status(409).json({
        ok: false,
        error: 'A student account with this email address already exists.',
      });
      return;
    }

    const now = new Date().toISOString();
    const actor = getActor(res);
    const assignedTutorId = cleanText(req.body?.assignedTutorId, 120) || null;
    const validTutorId =
      assignedTutorId && store.tutors.some((t) => t.id === assignedTutorId)
        ? assignedTutorId
        : null;

    const student = {
      id: generateRecordUuid('stu'),
      accountId: generateUniqueAccountId(store, 'students'),
      role: 'student',
      fullName,
      dateOfBirth: cleanText(req.body?.dateOfBirth, 30),
      gender: ['Male', 'Female', 'Prefer not to say'].includes(req.body?.gender)
        ? req.body.gender
        : '',
      nationality: cleanText(req.body?.nationality, 80),
      country: cleanText(req.body?.country, 80),
      stateCity: cleanText(req.body?.stateCity, 120),
      residentialAddress: cleanText(req.body?.residentialAddress, 300),
      email,
      phone: cleanText(req.body?.phone, 40),
      whatsapp: cleanText(req.body?.whatsapp, 40),
      photoUrl: sanitizePhotoUrl(req.body?.photoUrl),
      academicStatus: isValidAcademicStatus(req.body?.academicStatus)
        ? req.body.academicStatus
        : 'Pending Placement',
      enrolmentDate: cleanText(req.body?.enrolmentDate, 30) || now.slice(0, 10),
      selectedCourseIds: cleanStringArray(req.body?.selectedCourseIds, 20, 80),
      learningFormat: ['Online', 'Physical', 'Hybrid'].includes(req.body?.learningFormat)
        ? req.body.learningFormat
        : '',
      classArrangement: ['Individual', 'Group', 'Both'].includes(req.body?.classArrangement)
        ? req.body.classArrangement
        : '',
      assignedTutorId: validTutorId,
      preferredSchedule: cleanText(req.body?.preferredSchedule, 240),
      previousQuranExperience: cleanText(req.body?.previousQuranExperience, 400),
      memorizationLevel: cleanText(req.body?.memorizationLevel, 200),
      islamicEducationBackground: cleanText(req.body?.islamicEducationBackground, 400),
      learningGoals: cleanText(req.body?.learningGoals, 500),
      academicNotes: cleanText(req.body?.academicNotes, 800),
      sponsorship: sanitizeSponsorship(req.body?.sponsorship),
      accountStatus: pickInitialStatus(req.body?.initialStatus),
      emailVerified: false,
      invitationDelivered: false,
      suspensionInfo: null,
      archivedInfo: null,
      createdAt: now,
      updatedAt: now,
      createdBy: actor,
    };

    store.students.unshift(student);
    if (validTutorId) {
      syncStudentTutorAssignment(store, student.id, validTutorId);
    }

    appendAuditLog(store, {
      actor,
      category: 'students',
      action: 'Student Account Created',
      targetId: student.id,
      targetLabel: `${student.fullName} (${student.accountId})`,
      details: `Initial status: ${student.accountStatus}. Academic status: ${student.academicStatus}.`,
    });

    saveAccountsStore(store);

    let invitationResult: Record<string, unknown> | null = null;
    if (student.accountStatus === 'Invited' && student.email) {
      const { invitation, delivery } = await initiateAccountInvitation({
        userId: student.id,
        accountId: student.accountId,
        category: 'students',
        fullName: student.fullName,
        email: student.email,
        invitedBy: actor,
      });
      student.invitationDelivered = delivery.delivered;
      invitationResult = { status: invitation.status, delivery };
    }

    res.status(201).json({ ok: true, item: student, invitationResult });
  });

  router.patch('/students/:id', (req, res) => {
    const store = loadAccountsStore();
    const student = store.students.find((s) => s.id === req.params.id);
    if (!student) {
      res.status(404).json({ ok: false, error: 'Student account not found.' });
      return;
    }

    if (typeof req.body?.fullName === 'string') {
      const nextName = cleanText(req.body.fullName, 140);
      if (!nextName) {
        res.status(400).json({ ok: false, error: 'Student full name cannot be empty.' });
        return;
      }
      student.fullName = nextName;
    }
    if (req.body?.email !== undefined) {
      const nextEmail = cleanEmail(req.body.email);
      if (nextEmail && !isValidEmail(nextEmail)) {
        res.status(400).json({ ok: false, error: 'Please provide a valid email address.' });
        return;
      }
      if (nextEmail && hasDuplicateEmail(store, 'students', nextEmail, student.id)) {
        res.status(409).json({
          ok: false,
          error: 'Another student account already uses this email address.',
        });
        return;
      }
      student.email = nextEmail;
    }

    const stringFields: Array<[string, number]> = [
      ['dateOfBirth', 30],
      ['nationality', 80],
      ['country', 80],
      ['stateCity', 120],
      ['residentialAddress', 300],
      ['phone', 40],
      ['whatsapp', 40],
      ['enrolmentDate', 30],
      ['preferredSchedule', 240],
      ['previousQuranExperience', 400],
      ['memorizationLevel', 200],
      ['islamicEducationBackground', 400],
      ['learningGoals', 500],
      ['academicNotes', 800],
    ];
    for (const [key, maxLen] of stringFields) {
      if (req.body?.[key] !== undefined) {
        student[key] = cleanText(req.body[key], maxLen);
      }
    }

    if (req.body?.gender !== undefined) {
      student.gender = ['Male', 'Female', 'Prefer not to say'].includes(req.body.gender)
        ? req.body.gender
        : '';
    }
    if (req.body?.learningFormat !== undefined) {
      student.learningFormat = ['Online', 'Physical', 'Hybrid'].includes(req.body.learningFormat)
        ? req.body.learningFormat
        : '';
    }
    if (req.body?.classArrangement !== undefined) {
      student.classArrangement = ['Individual', 'Group', 'Both'].includes(req.body.classArrangement)
        ? req.body.classArrangement
        : '';
    }
    if (req.body?.photoUrl !== undefined) {
      student.photoUrl = sanitizePhotoUrl(req.body.photoUrl);
    }
    if (req.body?.academicStatus !== undefined && isValidAcademicStatus(req.body.academicStatus)) {
      student.academicStatus = req.body.academicStatus;
    }
    if (req.body?.selectedCourseIds !== undefined) {
      student.selectedCourseIds = cleanStringArray(req.body.selectedCourseIds, 20, 80);
    }
    if (req.body?.sponsorship !== undefined) {
      student.sponsorship = sanitizeSponsorship(req.body.sponsorship);
    }
    if (req.body?.assignedTutorId !== undefined) {
      const requestedTutor = cleanText(req.body.assignedTutorId, 120) || null;
      const validTutorId =
        requestedTutor && store.tutors.some((t) => t.id === requestedTutor)
          ? requestedTutor
          : null;
      student.assignedTutorId = validTutorId;
      syncStudentTutorAssignment(store, student.id, validTutorId);
    }

    student.updatedAt = new Date().toISOString();

    appendAuditLog(store, {
      actor: getActor(res),
      category: 'students',
      action: 'Student Profile Updated',
      targetId: student.id,
      targetLabel: `${student.fullName} (${student.accountId})`,
      details: 'Updated student profile, academic, or sponsorship information.',
    });

    saveAccountsStore(store);
    res.json({ ok: true, item: student });
  });

  // ---- PARENTS / GUARDIANS ----
  router.get('/parents', (_req, res) => {
    const store = loadAccountsStore();
    res.json({ ok: true, items: store.parents });
  });

  router.get('/parents/:id', (req, res) => {
    const store = loadAccountsStore();
    const item = store.parents.find((p) => p.id === req.params.id);
    if (!item) {
      res.status(404).json({ ok: false, error: 'Parent/guardian account not found.' });
      return;
    }
    res.json({ ok: true, item });
  });

  router.post('/parents', async (req, res) => {
    const store = loadAccountsStore();
    const fullName = cleanText(req.body?.fullName, 140);
    const email = cleanEmail(req.body?.email);

    if (!fullName) {
      res.status(400).json({ ok: false, error: 'Parent/guardian full name is required.' });
      return;
    }
    if (!email || !isValidEmail(email)) {
      res.status(400).json({
        ok: false,
        error: 'A valid email address is required for a parent/guardian account.',
      });
      return;
    }
    if (hasDuplicateEmail(store, 'parents', email)) {
      res.status(409).json({
        ok: false,
        error: 'A parent/guardian account with this email address already exists.',
      });
      return;
    }

    const now = new Date().toISOString();
    const actor = getActor(res);
    const parent = {
      id: generateRecordUuid('par'),
      accountId: generateUniqueAccountId(store, 'parents'),
      role: 'parent',
      fullName,
      email,
      phone: cleanText(req.body?.phone, 40),
      whatsapp: cleanText(req.body?.whatsapp, 40),
      residentialAddress: cleanText(req.body?.residentialAddress, 300),
      defaultRelationship: cleanText(req.body?.defaultRelationship, 80) || 'Parent / Guardian',
      administrativeNotes: cleanText(req.body?.administrativeNotes, 800),
      accountStatus: pickInitialStatus(req.body?.initialStatus),
      emailVerified: false,
      invitationDelivered: false,
      suspensionInfo: null,
      archivedInfo: null,
      createdAt: now,
      updatedAt: now,
      createdBy: actor,
    };

    store.parents.unshift(parent);
    appendAuditLog(store, {
      actor,
      category: 'parents',
      action: 'Parent/Guardian Account Created',
      targetId: parent.id,
      targetLabel: `${parent.fullName} (${parent.accountId})`,
      details: `Initial status: ${parent.accountStatus}.`,
    });

    saveAccountsStore(store);

    let invitationResult: Record<string, unknown> | null = null;
    if (parent.accountStatus === 'Invited' && parent.email) {
      const { invitation, delivery } = await initiateAccountInvitation({
        userId: parent.id,
        accountId: parent.accountId,
        category: 'parents',
        fullName: parent.fullName,
        email: parent.email,
        invitedBy: actor,
      });
      parent.invitationDelivered = delivery.delivered;
      invitationResult = { status: invitation.status, delivery };
    }

    res.status(201).json({ ok: true, item: parent, invitationResult });
  });

  router.patch('/parents/:id', (req, res) => {
    const store = loadAccountsStore();
    const parent = store.parents.find((p) => p.id === req.params.id);
    if (!parent) {
      res.status(404).json({ ok: false, error: 'Parent/guardian account not found.' });
      return;
    }

    if (typeof req.body?.fullName === 'string') {
      const nextName = cleanText(req.body.fullName, 140);
      if (!nextName) {
        res.status(400).json({ ok: false, error: 'Full name cannot be empty.' });
        return;
      }
      parent.fullName = nextName;
    }
    if (req.body?.email !== undefined) {
      const nextEmail = cleanEmail(req.body.email);
      if (!nextEmail || !isValidEmail(nextEmail)) {
        res.status(400).json({ ok: false, error: 'Please provide a valid email address.' });
        return;
      }
      if (hasDuplicateEmail(store, 'parents', nextEmail, parent.id)) {
        res.status(409).json({
          ok: false,
          error: 'Another parent/guardian account already uses this email address.',
        });
        return;
      }
      parent.email = nextEmail;
    }

    for (const [key, maxLen] of [
      ['phone', 40],
      ['whatsapp', 40],
      ['residentialAddress', 300],
      ['defaultRelationship', 80],
      ['administrativeNotes', 800],
    ] as Array<[string, number]>) {
      if (req.body?.[key] !== undefined) {
        parent[key] = cleanText(req.body[key], maxLen);
      }
    }

    parent.updatedAt = new Date().toISOString();
    appendAuditLog(store, {
      actor: getActor(res),
      category: 'parents',
      action: 'Parent/Guardian Profile Updated',
      targetId: parent.id,
      targetLabel: `${parent.fullName} (${parent.accountId})`,
      details: 'Updated parent/guardian contact or profile details.',
    });

    saveAccountsStore(store);
    res.json({ ok: true, item: parent });
  });

  // ---- TUTORS ----
  router.get('/tutors', (_req, res) => {
    const store = loadAccountsStore();
    res.json({ ok: true, items: store.tutors });
  });

  router.get('/tutors/:id', (req, res) => {
    const store = loadAccountsStore();
    const item = store.tutors.find((t) => t.id === req.params.id);
    if (!item) {
      res.status(404).json({ ok: false, error: 'Tutor account not found.' });
      return;
    }
    res.json({ ok: true, item });
  });

  router.post('/tutors', async (req, res) => {
    const store = loadAccountsStore();
    const fullName = cleanText(req.body?.fullName, 140);
    const email = cleanEmail(req.body?.email);

    if (!fullName) {
      res.status(400).json({ ok: false, error: 'Tutor full name is required.' });
      return;
    }
    if (!email || !isValidEmail(email)) {
      res.status(400).json({
        ok: false,
        error: 'A valid email address is required for a tutor account.',
      });
      return;
    }
    if (hasDuplicateEmail(store, 'tutors', email)) {
      res.status(409).json({
        ok: false,
        error: 'A tutor account with this email address already exists.',
      });
      return;
    }

    const now = new Date().toISOString();
    const actor = getActor(res);
    const tutor = {
      id: generateRecordUuid('tut'),
      accountId: generateUniqueAccountId(store, 'tutors'),
      role: 'tutor',
      fullName,
      email,
      phone: cleanText(req.body?.phone, 40),
      whatsapp: cleanText(req.body?.whatsapp, 40),
      address: cleanText(req.body?.address, 300),
      qualifications: cleanText(req.body?.qualifications, 500),
      specialisations: cleanStringArray(req.body?.specialisations, 20, 80),
      teachableCourseIds: cleanStringArray(req.body?.teachableCourseIds, 20, 80),
      assignedStudentIds: [],
      employmentDate: cleanText(req.body?.employmentDate, 30) || now.slice(0, 10),
      availability: cleanText(req.body?.availability, 400),
      administrativeNotes: cleanText(req.body?.administrativeNotes, 800),
      accountStatus: pickInitialStatus(req.body?.initialStatus),
      emailVerified: false,
      invitationDelivered: false,
      suspensionInfo: null,
      archivedInfo: null,
      createdAt: now,
      updatedAt: now,
      createdBy: actor,
    };

    store.tutors.unshift(tutor);
    if (Array.isArray(req.body?.assignedStudentIds) && req.body.assignedStudentIds.length > 0) {
      syncTutorStudentsList(
        store,
        tutor.id,
        cleanStringArray(req.body.assignedStudentIds, 200, 120)
      );
    }

    appendAuditLog(store, {
      actor,
      category: 'tutors',
      action: 'Tutor Account Created',
      targetId: tutor.id,
      targetLabel: `${tutor.fullName} (${tutor.accountId})`,
      details: `Initial status: ${tutor.accountStatus}.`,
    });

    saveAccountsStore(store);

    let invitationResult: Record<string, unknown> | null = null;
    if (tutor.accountStatus === 'Invited' && tutor.email) {
      const { invitation, delivery } = await initiateAccountInvitation({
        userId: tutor.id,
        accountId: tutor.accountId,
        category: 'tutors',
        fullName: tutor.fullName,
        email: tutor.email,
        invitedBy: actor,
      });
      tutor.invitationDelivered = delivery.delivered;
      invitationResult = { status: invitation.status, delivery };
    }

    res.status(201).json({ ok: true, item: tutor, invitationResult });
  });

  router.patch('/tutors/:id', (req, res) => {
    const store = loadAccountsStore();
    const tutor = store.tutors.find((t) => t.id === req.params.id);
    if (!tutor) {
      res.status(404).json({ ok: false, error: 'Tutor account not found.' });
      return;
    }

    if (typeof req.body?.fullName === 'string') {
      const nextName = cleanText(req.body.fullName, 140);
      if (!nextName) {
        res.status(400).json({ ok: false, error: 'Tutor full name cannot be empty.' });
        return;
      }
      tutor.fullName = nextName;
    }
    if (req.body?.email !== undefined) {
      const nextEmail = cleanEmail(req.body.email);
      if (!nextEmail || !isValidEmail(nextEmail)) {
        res.status(400).json({ ok: false, error: 'Please provide a valid email address.' });
        return;
      }
      if (hasDuplicateEmail(store, 'tutors', nextEmail, tutor.id)) {
        res.status(409).json({
          ok: false,
          error: 'Another tutor account already uses this email address.',
        });
        return;
      }
      tutor.email = nextEmail;
    }

    for (const [key, maxLen] of [
      ['phone', 40],
      ['whatsapp', 40],
      ['address', 300],
      ['qualifications', 500],
      ['employmentDate', 30],
      ['availability', 400],
      ['administrativeNotes', 800],
    ] as Array<[string, number]>) {
      if (req.body?.[key] !== undefined) {
        tutor[key] = cleanText(req.body[key], maxLen);
      }
    }

    if (req.body?.specialisations !== undefined) {
      tutor.specialisations = cleanStringArray(req.body.specialisations, 20, 80);
    }
    if (req.body?.teachableCourseIds !== undefined) {
      tutor.teachableCourseIds = cleanStringArray(req.body.teachableCourseIds, 20, 80);
    }
    if (req.body?.assignedStudentIds !== undefined) {
      syncTutorStudentsList(
        store,
        tutor.id,
        cleanStringArray(req.body.assignedStudentIds, 200, 120)
      );
    }

    tutor.updatedAt = new Date().toISOString();
    appendAuditLog(store, {
      actor: getActor(res),
      category: 'tutors',
      action: 'Tutor Profile Updated',
      targetId: tutor.id,
      targetLabel: `${tutor.fullName} (${tutor.accountId})`,
      details: 'Updated tutor profile, course assignments, or student roster.',
    });

    saveAccountsStore(store);
    res.json({ ok: true, item: tutor });
  });

  // ---- SHARED ACCOUNT STATUS, ARCHIVE, RESTORE, PERMANENT DELETE ----
  router.post('/:category/:id/status', (req, res) => {
    const { category, id } = req.params;
    if (!isValidCategory(category)) {
      res.status(400).json({ ok: false, error: 'Invalid account category.' });
      return;
    }
    const nextStatus = req.body?.status;
    if (!isValidAccountStatus(nextStatus) || nextStatus === 'Archived') {
      res.status(400).json({
        ok: false,
        error: 'Provide a valid status (Invited, Unverified, Active, Suspended, or Deactivated). Use the archive action to archive accounts.',
      });
      return;
    }

    const store = loadAccountsStore();
    const record = store[category].find((r) => r.id === id);
    if (!record) {
      res.status(404).json({ ok: false, error: 'Account record not found.' });
      return;
    }
    if (record.accountStatus === 'Archived') {
      res.status(409).json({
        ok: false,
        error: 'Restore this archived account before changing its active status.',
      });
      return;
    }

    const actor = getActor(res);
    const now = new Date().toISOString();
    const prevStatus: AccountStatus = record.accountStatus;

    if (nextStatus === 'Suspended') {
      const reason = cleanText(req.body?.reason, 400);
      if (!reason) {
        res.status(400).json({
          ok: false,
          error: 'A suspension reason is required when suspending an account.',
        });
        return;
      }
      record.suspensionInfo = {
        reason,
        suspendedAt: now,
        suspendedBy: actor,
        previousStatus: prevStatus === 'Suspended' ? record.suspensionInfo?.previousStatus || 'Unverified' : prevStatus,
      };
    } else if (prevStatus === 'Suspended') {
      record.suspensionInfo = null;
    }

    record.accountStatus = nextStatus;
    record.updatedAt = now;

    appendAuditLog(store, {
      actor,
      category,
      action: `Status Changed: ${nextStatus}`,
      targetId: record.id,
      targetLabel: `${record.fullName} (${record.accountId})`,
      details:
        nextStatus === 'Suspended'
          ? `Changed from ${prevStatus} to Suspended. Reason: ${record.suspensionInfo.reason}`
          : `Changed from ${prevStatus} to ${nextStatus}.`,
    });

    saveAccountsStore(store);
    res.json({ ok: true, item: record });
  });

  router.post('/:category/:id/archive', (req, res) => {
    const { category, id } = req.params;
    if (!isValidCategory(category)) {
      res.status(400).json({ ok: false, error: 'Invalid account category.' });
      return;
    }
    const store = loadAccountsStore();
    const record = store[category].find((r) => r.id === id);
    if (!record) {
      res.status(404).json({ ok: false, error: 'Account record not found.' });
      return;
    }
    if (record.accountStatus === 'Archived') {
      res.status(409).json({ ok: false, error: 'This account is already archived.' });
      return;
    }

    const actor = getActor(res);
    const now = new Date().toISOString();
    record.archivedInfo = {
      archivedAt: now,
      archivedBy: actor,
      previousStatus: record.accountStatus,
    };
    record.accountStatus = 'Archived';
    record.updatedAt = now;

    appendAuditLog(store, {
      actor,
      category,
      action: 'Account Archived',
      targetId: record.id,
      targetLabel: `${record.fullName} (${record.accountId})`,
      details: `Soft-deleted from active listings. Previous status: ${record.archivedInfo.previousStatus}. Historical records preserved.`,
    });

    saveAccountsStore(store);
    res.json({ ok: true, item: record });
  });

  router.post('/:category/:id/restore', (req, res) => {
    const { category, id } = req.params;
    if (!isValidCategory(category)) {
      res.status(400).json({ ok: false, error: 'Invalid account category.' });
      return;
    }
    const store = loadAccountsStore();
    const record = store[category].find((r) => r.id === id);
    if (!record) {
      res.status(404).json({ ok: false, error: 'Account record not found.' });
      return;
    }
    if (record.accountStatus !== 'Archived') {
      res.status(409).json({ ok: false, error: 'Only archived accounts can be restored.' });
      return;
    }

    const actor = getActor(res);
    const now = new Date().toISOString();
    const restoreTo = record.archivedInfo?.previousStatus || 'Deactivated';
    record.accountStatus = restoreTo;
    record.archivedInfo = null;
    record.updatedAt = now;

    appendAuditLog(store, {
      actor,
      category,
      action: 'Account Restored',
      targetId: record.id,
      targetLabel: `${record.fullName} (${record.accountId})`,
      details: `Restored from archive to status: ${restoreTo}.`,
    });

    saveAccountsStore(store);
    res.json({ ok: true, item: record });
  });

  router.delete('/:category/:id', (req, res) => {
    const { category, id } = req.params;
    if (!isValidCategory(category)) {
      res.status(400).json({ ok: false, error: 'Invalid account category.' });
      return;
    }
    if (req.query.confirmPermanent !== 'true') {
      res.status(400).json({
        ok: false,
        error: 'Explicit permanent deletion confirmation is required.',
      });
      return;
    }

    const store = loadAccountsStore();
    const idx = store[category].findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Account record not found.' });
      return;
    }
    const record = store[category][idx];
    if (record.accountStatus !== 'Archived') {
      res.status(409).json({
        ok: false,
        error: 'Only archived accounts may be permanently deleted. Archive the account first.',
      });
      return;
    }

    store[category].splice(idx, 1);

    // Clean up orphaned references cleanly.
    if (category === 'students') {
      store.links = store.links.filter((l) => l.studentId !== id);
      syncStudentTutorAssignment(store, id, null);
    } else if (category === 'parents') {
      store.links = store.links.filter((l) => l.parentId !== id);
    } else if (category === 'tutors') {
      for (const stu of store.students) {
        if (stu.assignedTutorId === id) stu.assignedTutorId = null;
      }
    }

    appendAuditLog(store, {
      actor: getActor(res),
      category,
      action: 'Account Permanently Deleted',
      targetId: record.id,
      targetLabel: `${record.fullName} (${record.accountId})`,
      details: 'Permanently removed archived account record after explicit confirmation.',
    });

    saveAccountsStore(store);
    res.json({ ok: true });
  });

  return router;
}
