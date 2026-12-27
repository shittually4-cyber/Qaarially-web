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
  startTime: string;
  endTime: string;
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

export interface EnrichedTimetableEntry extends TimetableEntryRecord {
  className: string;
  classReferenceCode: string;
  classType: ClassType;
  courseTitle: string;
  courseCode: string;
  tutorName: string;
  students: Array<{ id: string; accountId: string; fullName: string }>;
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
  date: string;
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

export interface DirectoryStudent {
  id: string;
  accountId: string;
  fullName: string;
  email: string;
  accountStatus: string;
  academicStatus: string;
  assignedTutorId: string | null;
}

export interface DirectoryTutor {
  id: string;
  accountId: string;
  fullName: string;
  email: string;
  accountStatus: string;
  specializations: string[];
  assignedStudentIds: string[];
}

export interface AcademicOverviewData {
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

export interface AcademicSummaryCounts {
  totalCourses: number;
  activeCourses: number;
  totalEnrolments: number;
  activeEnrolments: number;
  totalClasses: number;
  activeClasses: number;
  totalTimetableEntries: number;
  activeSessions: number;
  activeSemesters: number;
  totalAttendanceRecords: number;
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

export interface PortalAuthenticatedUser {
  id: string;
  accountId: string;
  category: 'students' | 'parents' | 'tutors';
  fullName: string;
  email: string;
}
