import type {
  AcademicOverviewData,
  AcademicSummaryCounts,
  AttendanceStatus,
  ClassFormat,
  ClassStatus,
  ClassType,
  CourseCategory,
  DayOfWeek,
  DirectoryStudent,
  DirectoryTutor,
  EnrichedTimetableEntry,
  EnrolmentStatus,
  TimetableConflict,
  TimetableStatus,
} from '../types/academic';

function headers(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function reqJson(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && Boolean(data.ok), status: res.status, data };
}

export async function fetchAcademicOverview(token: string): Promise<{
  ok: boolean;
  data?: AcademicOverviewData;
  summary?: AcademicSummaryCounts;
  error?: string;
}> {
  const res = await reqJson('/api/admin/academic/overview', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return { ok: false, error: res.data.error || 'Unable to load academic data.' };
  return { ok: true, data: res.data.data, summary: res.data.summary };
}

export async function fetchAcademicDirectory(token: string): Promise<{
  ok: boolean;
  students: DirectoryStudent[];
  tutors: DirectoryTutor[];
  error?: string;
}> {
  const res = await reqJson('/api/admin/academic/directory', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return { ok: false, students: [], tutors: [], error: res.data.error };
  return { ok: true, students: res.data.students || [], tutors: res.data.tutors || [] };
}

export function createCourse(
  token: string,
  payload: {
    code: string;
    title: string;
    category: CourseCategory;
    description: string;
    requirements: string;
    availability: 'Open' | 'Limited' | 'Closed';
    active: boolean;
    assignedTutorIds: string[];
  }
) {
  return reqJson('/api/admin/academic/courses', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
}

export function updateCourse(
  token: string,
  courseId: string,
  payload: Partial<{
    code: string;
    title: string;
    category: CourseCategory;
    description: string;
    requirements: string;
    availability: 'Open' | 'Limited' | 'Closed';
    active: boolean;
    assignedTutorIds: string[];
  }>
) {
  return reqJson(`/api/admin/academic/courses/${encodeURIComponent(courseId)}`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
}

export function createEnrolment(
  token: string,
  payload: {
    studentId: string;
    courseId: string;
    tutorId: string | null;
    sessionId?: string | null;
    semesterId?: string | null;
    enrolmentDate: string;
    expectedCommencementDate: string;
    status: EnrolmentStatus;
    notes?: string;
  }
) {
  return reqJson('/api/admin/academic/enrolments', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
}

export function updateEnrolment(
  token: string,
  enrolmentId: string,
  payload: Partial<{
    status: EnrolmentStatus;
    tutorId: string | null;
    expectedCommencementDate: string;
    notes: string;
    reason: string;
  }>
) {
  return reqJson(`/api/admin/academic/enrolments/${encodeURIComponent(enrolmentId)}`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
}

export function assignTutorToStudent(
  token: string,
  payload: { studentId: string; tutorId: string | null; reason: string }
) {
  return reqJson('/api/admin/academic/tutor-assignments', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
}

export function createClassRecord(
  token: string,
  payload: {
    name: string;
    courseId: string;
    tutorId: string | null;
    studentIds: string[];
    format: ClassFormat;
    type: ClassType;
    meetingLink?: string;
    location?: string;
    sessionId?: string | null;
    semesterId?: string | null;
    startDate: string;
    endDate?: string;
    scheduleSummary?: string;
    status?: ClassStatus;
    notes?: string;
  }
) {
  return reqJson('/api/admin/academic/classes', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
}

export function updateClassRecord(token: string, classId: string, payload: Record<string, any>) {
  return reqJson(`/api/admin/academic/classes/${encodeURIComponent(classId)}`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
}

export async function createTimetableEntry(
  token: string,
  payload: {
    classId: string;
    dayOfWeek: DayOfWeek;
    specificDate?: string | null;
    startTime: string;
    endTime: string;
    notes?: string;
    overrideConflicts?: boolean;
    overrideReason?: string;
  }
): Promise<{
  ok: boolean;
  status: number;
  conflicts?: TimetableConflict[];
  error?: string;
}> {
  const res = await reqJson('/api/admin/academic/timetable', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
  return {
    ok: res.ok,
    status: res.status,
    conflicts: res.data.conflicts,
    error: res.data.error,
  };
}

export async function updateTimetableEntry(
  token: string,
  entryId: string,
  payload: Partial<{
    dayOfWeek: DayOfWeek;
    specificDate: string | null;
    startTime: string;
    endTime: string;
    status: TimetableStatus;
    notes: string;
    overrideConflicts: boolean;
    overrideReason: string;
  }>
) {
  const res = await reqJson(`/api/admin/academic/timetable/${encodeURIComponent(entryId)}`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
  return {
    ok: res.ok,
    status: res.status,
    conflicts: res.data.conflicts as TimetableConflict[] | undefined,
    error: res.data.error as string | undefined,
  };
}

export function deleteTimetableEntry(token: string, entryId: string) {
  return reqJson(`/api/admin/academic/timetable/${encodeURIComponent(entryId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function createAcademicSession(
  token: string,
  payload: { name: string; startDate: string; endDate: string; status: 'Planned' | 'Active' | 'Completed'; notes?: string }
) {
  return reqJson('/api/admin/academic/sessions', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
}

export function updateAcademicSession(token: string, sessionId: string, payload: Record<string, any>) {
  return reqJson(`/api/admin/academic/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
}

export function createSemester(
  token: string,
  payload: {
    sessionId: string;
    name: string;
    startDate: string;
    endDate: string;
    enrolmentStartDate: string;
    enrolmentEndDate: string;
    courseIds: string[];
    status: 'Planned' | 'Active' | 'Completed';
  }
) {
  return reqJson('/api/admin/academic/semesters', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
}

export function updateSemester(token: string, semesterId: string, payload: Record<string, any>) {
  return reqJson(`/api/admin/academic/semesters/${encodeURIComponent(semesterId)}`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
}

export function recordAdminAttendance(
  token: string,
  payload: {
    classId: string;
    studentId: string;
    date: string;
    status: AttendanceStatus;
    absenceReason?: string;
    tutorRemarks?: string;
  }
) {
  return reqJson('/api/admin/academic/attendance', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(payload),
  });
}

// --- PORTAL USER SCOPED ENDPOINTS ---
export function fetchPortalOverview(portalToken: string) {
  return reqJson('/api/academic/me/overview', {
    headers: { Authorization: `Bearer ${portalToken}` },
  });
}

export async function fetchPortalTimetable(portalToken: string): Promise<{
  ok: boolean;
  entries: EnrichedTimetableEntry[];
  error?: string;
}> {
  const res = await reqJson('/api/academic/me/timetable', {
    headers: { Authorization: `Bearer ${portalToken}` },
  });
  if (!res.ok) return { ok: false, entries: [], error: res.data.error };
  return { ok: true, entries: res.data.entries || [] };
}

export function fetchParentChildren(portalToken: string) {
  return reqJson('/api/academic/me/children', {
    headers: { Authorization: `Bearer ${portalToken}` },
  });
}

export async function fetchParentChildTimetable(portalToken: string, studentId: string) {
  return reqJson(`/api/academic/me/children/${encodeURIComponent(studentId)}/timetable`, {
    headers: { Authorization: `Bearer ${portalToken}` },
  });
}

export function recordTutorAttendance(
  portalToken: string,
  payload: {
    classId: string;
    studentId: string;
    date: string;
    status: AttendanceStatus;
    absenceReason?: string;
    tutorRemarks?: string;
  }
) {
  return reqJson('/api/academic/me/attendance', {
    method: 'POST',
    headers: headers(portalToken),
    body: JSON.stringify(payload),
  });
}
