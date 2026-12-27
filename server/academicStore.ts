import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'academic-store.json');

export type CourseCategory = "Qur'anic Studies" | 'Islamic Studies' | 'Language Studies';
export type EnrolmentStatus = 'Active' | 'Pending' | 'Completed' | 'Withdrawn';
export type ClassFormat = 'Online' | 'Physical';
export type ClassType = 'Individual' | 'Group';
export type ClassStatus = 'Active' | 'Scheduled' | 'Completed' | 'Cancelled';
export type TimetableStatus = 'Scheduled' | 'Rescheduled' | 'Cancelled' | 'Completed';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';
export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export const DAYS_OF_WEEK: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export interface CourseRecord {
  id: string;
  code: string;
  title: string;
  category: CourseCategory;
  description: string;
  requirements: string;
  availability: 'Open' | 'Limited' | 'Closed';
  active: boolean;
  assignedTutorIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AcademicEnrolmentRecord {
  id: string;
  studentId: string;
  courseId: string;
  tutorId: string | null;
  sessionId: string | null;
  semesterId: string | null;
  enrolmentDate: string;
  expectedCommencementDate: string;
  status: EnrolmentStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface TutorAssignmentHistoryRecord {
  id: string;
  tutorId: string;
  targetType: 'student' | 'class' | 'course';
  targetId: string;
  targetLabel: string;
  previousTutorId: string | null;
  action: 'Assigned' | 'Reassigned' | 'Removed';
  assignedBy: string;
  assignedAt: string;
  reason: string;
}

export interface ClassRecord {
  id: string;
  referenceCode: string;
  name: string;
  courseId: string;
  tutorId: string | null;
  studentIds: string[];
  format: ClassFormat;
  type: ClassType;
  meetingLink: string;
  location: string;
  sessionId: string | null;
  semesterId: string | null;
  startDate: string;
  endDate: string;
  scheduleSummary: string;
  status: ClassStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface TimetableEntryRecord {
  id: string;
  classId: string;
  courseId: string;
  tutorId: string | null;
  studentIds: string[];
  dayOfWeek: DayOfWeek;
  specificDate: string | null;
  startTime: string; // HH:MM (24-hour)
  endTime: string;   // HH:MM (24-hour)
  durationMinutes: number;
  format: ClassFormat;
  meetingLink: string;
  location: string;
  status: TimetableStatus;
  notes: string;
  conflictOverride: {
    overridden: boolean;
    reason: string;
    overriddenBy: string;
    overriddenAt: string;
    warnings: string[];
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicSessionRecord {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'Planned' | 'Active' | 'Completed';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SemesterRecord {
  id: string;
  sessionId: string;
  name: string;
  startDate: string;
  endDate: string;
  enrolmentStartDate: string;
  enrolmentEndDate: string;
  courseIds: string[];
  status: 'Planned' | 'Active' | 'Completed';
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  id: string;
  classId: string;
  courseId: string;
  studentId: string;
  timetableEntryId: string | null;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  absenceReason: string;
  tutorRemarks: string;
  recordedBy: string;
  recordedByRole: 'admin' | 'tutor';
  recordedAt: string;
}

export interface AcademicAuditLog {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
}

export interface AcademicStoreData {
  seededOfficialCourses: boolean;
  counters: {
    classes: number;
  };
  courses: CourseRecord[];
  enrolments: AcademicEnrolmentRecord[];
  tutorAssignmentHistory: TutorAssignmentHistoryRecord[];
  classes: ClassRecord[];
  timetableEntries: TimetableEntryRecord[];
  sessions: AcademicSessionRecord[];
  semesters: SemesterRecord[];
  attendanceRecords: AttendanceRecord[];
  auditLogs: AcademicAuditLog[];
}

export interface TimetableConflict {
  type: 'tutor_overlap' | 'student_overlap';
  conflictingEntryId: string;
  conflictingClassId: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  affectedId: string;
  message: string;
}

function createInitialOfficialCourses(): CourseRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'qiraah',
      code: 'QUR-101',
      title: "Qira'ah (Recitation & Tajweed)",
      category: "Qur'anic Studies",
      description: 'Foundational and advanced Qur’anic reading with Makharij, Sifaat, and practical Tajweed mastery.',
      requirements: 'Open to beginners and intermediate learners.',
      availability: 'Open',
      active: true,
      assignedTutorIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'hifz',
      code: 'QUR-201',
      title: 'Hifz (Qur’an Memorization)',
      category: "Qur'anic Studies",
      description: 'Structured memorization plans tailored to individual pace with daily new lesson (Sabaq) and retention.',
      requirements: 'Ability to read Arabic script fluently or parallel Qira’ah enrolment.',
      availability: 'Open',
      active: true,
      assignedTutorIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'murajaah',
      code: 'QUR-301',
      title: "Muraja'ah (Structured Revision)",
      category: "Qur'anic Studies",
      description: 'Dedicated revision cycles strengthening fluency and accuracy for learners holding partial or full memorization.',
      requirements: 'Prior memorized portions of the Qur’an.',
      availability: 'Open',
      active: true,
      assignedTutorIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tawheed',
      code: 'ISL-101',
      title: 'Tawheed (Islamic Creed)',
      category: 'Islamic Studies',
      description: 'Sound foundations of Islamic belief rooted in the Qur’an and authentic Sunnah.',
      requirements: 'Open to all students.',
      availability: 'Open',
      active: true,
      assignedTutorIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'fiqh',
      code: 'ISL-102',
      title: 'Fiqh (Islamic Jurisprudence)',
      category: 'Islamic Studies',
      description: 'Practical rulings of purification, prayer, fasting, zakah, and everyday worship.',
      requirements: 'Open to all students.',
      availability: 'Open',
      active: true,
      assignedTutorIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tafseer',
      code: 'ISL-201',
      title: 'Tafseer (Qur’anic Exegesis)',
      category: 'Islamic Studies',
      description: 'Guided exploration of the meanings, themes, and classical explanations of the Qur’an.',
      requirements: 'Open to youth and adult learners.',
      availability: 'Open',
      active: true,
      assignedTutorIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'seerah',
      code: 'ISL-103',
      title: 'Seerah (Prophetic Biography)',
      category: 'Islamic Studies',
      description: 'Chronological study of the life, character, and leadership of Prophet Muhammad (peace be upon him).',
      requirements: 'Open to all students.',
      availability: 'Open',
      active: true,
      assignedTutorIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'general-islamic',
      code: 'ISL-100',
      title: 'General Islamic Knowledge',
      category: 'Islamic Studies',
      description: 'Comprehensive curriculum covering Islamic manners (Adab), supplications (Adhkar), and essential history.',
      requirements: 'Open to all students.',
      availability: 'Open',
      active: true,
      assignedTutorIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'arabic',
      code: 'LNG-101',
      title: 'Arabic Studies',
      category: 'Language Studies',
      description: 'Reading, vocabulary, grammar, and comprehension focused on understanding the Qur’an and Islamic texts.',
      requirements: 'Open to beginners and intermediate learners.',
      availability: 'Open',
      active: true,
      assignedTutorIds: [],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function ensureSafeStorePath(): string {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Academic store path escapes allowed data directory.');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  return STORE_PATH;
}

export function loadAcademicStore(): AcademicStoreData {
  const safePath = ensureSafeStorePath();
  if (!fs.existsSync(safePath)) {
    const initial: AcademicStoreData = {
      seededOfficialCourses: true,
      counters: { classes: 0 },
      courses: createInitialOfficialCourses(),
      enrolments: [],
      tutorAssignmentHistory: [],
      classes: [],
      timetableEntries: [],
      sessions: [],
      semesters: [],
      attendanceRecords: [],
      auditLogs: [],
    };
    saveAcademicStore(initial);
    return initial;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(safePath, 'utf8')) as Partial<AcademicStoreData>;
    const store: AcademicStoreData = {
      seededOfficialCourses: Boolean(parsed.seededOfficialCourses),
      counters: {
        classes: Number(parsed.counters?.classes || 0),
      },
      courses: Array.isArray(parsed.courses) ? parsed.courses : [],
      enrolments: Array.isArray(parsed.enrolments) ? parsed.enrolments : [],
      tutorAssignmentHistory: Array.isArray(parsed.tutorAssignmentHistory)
        ? parsed.tutorAssignmentHistory
        : [],
      classes: Array.isArray(parsed.classes) ? parsed.classes : [],
      timetableEntries: Array.isArray(parsed.timetableEntries) ? parsed.timetableEntries : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      semesters: Array.isArray(parsed.semesters) ? parsed.semesters : [],
      attendanceRecords: Array.isArray(parsed.attendanceRecords) ? parsed.attendanceRecords : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
    if (!store.seededOfficialCourses && store.courses.length === 0) {
      store.courses = createInitialOfficialCourses();
      store.seededOfficialCourses = true;
      saveAcademicStore(store);
    }
    return store;
  } catch {
    return {
      seededOfficialCourses: true,
      counters: { classes: 0 },
      courses: createInitialOfficialCourses(),
      enrolments: [],
      tutorAssignmentHistory: [],
      classes: [],
      timetableEntries: [],
      sessions: [],
      semesters: [],
      attendanceRecords: [],
      auditLogs: [],
    };
  }
}

export function saveAcademicStore(store: AcademicStoreData): void {
  const safePath = ensureSafeStorePath();
  const tmpPath = path.resolve(DATA_DIR, `academic-store.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Temp academic store path escapes allowed data directory.');
  }
  if (store.auditLogs.length > 250) {
    store.auditLogs = store.auditLogs.slice(0, 250);
  }
  if (store.tutorAssignmentHistory.length > 300) {
    store.tutorAssignmentHistory = store.tutorAssignmentHistory.slice(0, 300);
  }
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, safePath);
}

export function appendAcademicAudit(
  store: AcademicStoreData,
  actor: string,
  action: string,
  entityType: string,
  entityId: string,
  details: string
): void {
  store.auditLogs.unshift({
    id: `acd-${crypto.randomUUID()}`,
    timestamp: new Date().toISOString(),
    actor,
    action,
    entityType,
    entityId,
    details,
  });
}

export function generateClassReferenceCode(store: AcademicStoreData): string {
  store.counters.classes += 1;
  return `QAI-CLS-${String(store.counters.classes).padStart(4, '0')}`;
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(hhmm || '').trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isValidDayOfWeek(value: unknown): value is DayOfWeek {
  return typeof value === 'string' && DAYS_OF_WEEK.includes(value as DayOfWeek);
}

/**
 * Checks whether a candidate timetable slot overlaps any active (non-cancelled)
 * existing slot for the same tutor or any shared student.
 */
export function detectTimetableConflicts(
  store: AcademicStoreData,
  candidate: {
    dayOfWeek: DayOfWeek;
    specificDate?: string | null;
    startTime: string;
    endTime: string;
    tutorId: string | null;
    studentIds: string[];
  },
  excludeEntryId?: string
): TimetableConflict[] {
  const startMin = parseTimeToMinutes(candidate.startTime);
  const endMin = parseTimeToMinutes(candidate.endTime);
  if (startMin === null || endMin === null || endMin <= startMin) return [];

  const conflicts: TimetableConflict[] = [];
  const candidateStudents = new Set(candidate.studentIds);

  for (const existing of store.timetableEntries) {
    if (excludeEntryId && existing.id === excludeEntryId) continue;
    if (existing.status === 'Cancelled') continue;
    if (existing.dayOfWeek !== candidate.dayOfWeek) continue;

    // If both entries are tied to specific calendar dates and differ, they don't collide.
    if (candidate.specificDate && existing.specificDate && candidate.specificDate !== existing.specificDate) {
      continue;
    }

    const exStart = parseTimeToMinutes(existing.startTime);
    const exEnd = parseTimeToMinutes(existing.endTime);
    if (exStart === null || exEnd === null) continue;

    const overlaps = startMin < exEnd && exStart < endMin;
    if (!overlaps) continue;

    const cls = store.classes.find((c) => c.id === existing.classId);
    const clsLabel = cls ? `${cls.name} (${cls.referenceCode})` : existing.classId;

    if (candidate.tutorId && existing.tutorId && candidate.tutorId === existing.tutorId) {
      conflicts.push({
        type: 'tutor_overlap',
        conflictingEntryId: existing.id,
        conflictingClassId: existing.classId,
        dayOfWeek: existing.dayOfWeek,
        startTime: existing.startTime,
        endTime: existing.endTime,
        affectedId: candidate.tutorId,
        message: `Tutor scheduling conflict: already assigned to ${clsLabel} on ${existing.dayOfWeek} from ${existing.startTime} to ${existing.endTime}.`,
      });
    }

    for (const studentId of existing.studentIds) {
      if (candidateStudents.has(studentId)) {
        conflicts.push({
          type: 'student_overlap',
          conflictingEntryId: existing.id,
          conflictingClassId: existing.classId,
          dayOfWeek: existing.dayOfWeek,
          startTime: existing.startTime,
          endTime: existing.endTime,
          affectedId: studentId,
          message: `Student scheduling conflict: student (${studentId}) is already scheduled in ${clsLabel} on ${existing.dayOfWeek} from ${existing.startTime} to ${existing.endTime}.`,
        });
      }
    }
  }

  return conflicts;
}
