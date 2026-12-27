import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AnnouncementItem,
  AppSection,
  AssessmentRecord,
  AttendanceRecord,
  ClassSession,
  HifzRecord,
  MurajaahRecord,
  NotificationItem,
  ParentLinkPermissions,
  ParentLinkRequest,
  ParentProfile,
  PaymentRecord,
  PortalRole,
  PublicPage,
  QualityRating,
  ROLE_PERMISSIONS,
  ReportRecord,
  RolePermission,
  SponsorshipInfo,
  StudentProfile,
  TutorProfile,
  UserAccount,
} from '../types';
import {
  INITIAL_ACCOUNTS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_ASSESSMENTS,
  INITIAL_ATTENDANCE,
  INITIAL_CLASS_SESSIONS,
  INITIAL_HIFZ_RECORDS,
  INITIAL_MURAJAAH_RECORDS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PARENTS,
  INITIAL_PAYMENTS,
  INITIAL_REPORTS,
  INITIAL_STUDENTS,
  INITIAL_TUTORS,
} from '../data/mockData';

/**
 * Clearly labeled simulated preview accounts used solely to demonstrate
 * independent Student Portal access, optional Parent/Guardian linking,
 * and separate Sponsorship records in this frontend-only stage.
 * Zero pre-linked parent-student relationships exist by default.
 */
export const PREVIEW_PARENT_ACCOUNT: ParentProfile = {
  id: 'par-prv-001',
  accountId: 'acc-par-prv-001',
  fullName: 'Parent / Guardian Preview',
  relationship: 'Guardian Account (Simulated)',
  email: 'parent.preview@qaari-demo.local',
  phone: 'Not configured',
  whatsapp: 'Not configured',
  linkedStudentIds: [],
};

export const INITIAL_PREVIEW_STUDENTS: StudentProfile[] = [
  {
    id: 'stu-prv-001',
    accountId: 'acc-stu-prv-001',
    studentCode: 'QAI-PRV-001',
    linkingCode: 'QA-4829-PRV',
    fullName: 'Independent Student Preview A',
    email: 'student.a.preview@qaari-demo.local',
    phone: 'Not configured',
    gender: 'Male',
    dateOfBirth: 'Not configured',
    location: 'Preview Mode',
    enrolmentDate: 'Preview Session',
    enrolledCourseIds: ['crs-hifz', 'crs-murajaah'],
    preferredFormat: 'Online',
    preferredMode: 'Individual',
    memorizationGoal: 'Track new memorisation separately from revision',
    sponsorship: {
      type: 'Self-Funded',
      notes: 'Simulated self-funded arrangement — independent of any guardian link.',
    },
    status: 'Active',
  },
  {
    id: 'stu-prv-002',
    accountId: 'acc-stu-prv-002',
    studentCode: 'QAI-PRV-002',
    linkingCode: 'QA-7315-PRV',
    fullName: 'Independent Student Preview B',
    email: 'student.b.preview@qaari-demo.local',
    phone: 'Not configured',
    gender: 'Female',
    dateOfBirth: 'Not configured',
    location: 'Preview Mode',
    enrolmentDate: 'Preview Session',
    enrolledCourseIds: ['crs-qiraah', 'crs-tawheed'],
    preferredFormat: 'Online',
    preferredMode: 'Group',
    memorizationGoal: 'Build fluent Tajweed recitation and foundational sciences',
    sponsorship: {
      type: 'Not Specified',
    },
    status: 'Active',
  },
];

const generateLinkingCode = (): string => {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `QA-${digits}-PRV`;
};

const formatNow = (): string => {
  const d = new Date();
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export interface CreateStudentLinkInput {
  studentId: string;
  parentEmail: string;
  relationship: string;
  permissions: ParentLinkPermissions;
}

export interface CreateParentLinkInput {
  parentId: string;
  linkingCode: string;
  relationship: string;
}

export interface ActionResult {
  ok: boolean;
  message: string;
}

interface InstituteContextValue {
  // Navigation
  section: AppSection;
  publicPage: PublicPage;
  preselectedCourseId: string | null;
  navigateToSection: (section: AppSection) => void;
  navigateToPublicPage: (page: PublicPage, courseId?: string) => void;
  clearPreselectedCourse: () => void;

  // Connected account & authentication boundary (null until backend auth is integrated)
  accounts: UserAccount[];
  authenticatedAccount: UserAccount | null;
  signOut: () => void;
  hasPermission: (role: PortalRole, permission: RolePermission) => boolean;

  // Clearly labeled simulated frontend preview state for optional account linking
  previewMode: boolean;
  previewRole: 'student' | 'parent' | null;
  previewStudents: StudentProfile[];
  previewParent: ParentProfile;
  activePreviewStudentId: string;
  setActivePreviewStudentId: (studentId: string) => void;
  enterPreviewMode: (role: 'student' | 'parent') => void;
  exitPreviewToLogin: () => void;
  resetPreviewLinking: () => void;

  // Optional parent <-> student linking requests (never auto-accepted)
  linkRequests: ParentLinkRequest[];
  createStudentLinkRequest: (input: CreateStudentLinkInput) => ActionResult;
  createParentLinkRequestByCode: (input: CreateParentLinkInput) => ActionResult;
  respondToLinkRequest: (requestId: string, decision: 'Accepted' | 'Rejected') => ActionResult;
  cancelLinkRequest: (requestId: string) => ActionResult;
  unlinkParentStudent: (studentId: string, parentId: string) => ActionResult;
  regenerateStudentLinkingCode: (studentId: string) => string;
  updateStudentLinkPermissions: (requestId: string, permissions: ParentLinkPermissions) => void;
  updateStudentSponsorship: (studentId: string, sponsorship: SponsorshipInfo) => void;
  getAcceptedLinkedStudents: (parentId: string) => StudentProfile[];
  getAcceptedLinkForStudent: (studentId: string) => ParentLinkRequest | null;

  // Domain entities (empty at launch — populated once backend database services connect)
  students: StudentProfile[];
  parents: ParentProfile[];
  tutors: TutorProfile[];
  announcements: AnnouncementItem[];
  payments: PaymentRecord[];
  classSessions: ClassSession[];
  hifzRecords: HifzRecord[];
  murajaahRecords: MurajaahRecord[];
  attendanceRecords: AttendanceRecord[];
  assessments: AssessmentRecord[];
  reports: ReportRecord[];
  notifications: NotificationItem[];

  // Connected relationship selectors for Student <-> Parent <-> Tutor
  getLinkedChildrenForParent: (parentId: string) => StudentProfile[];
  getAssignedStudentsForTutor: (tutorId: string) => StudentProfile[];
  canParentViewStudent: (parentId: string, studentId: string) => boolean;
  canTutorAccessStudent: (tutorId: string, studentId: string) => boolean;

  // Notification interactions
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (audience: AppSection) => void;

  // Toast feedback
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const InstituteContext = createContext<InstituteContextValue | undefined>(undefined);

export function InstituteProvider({ children }: { children: React.ReactNode }) {
  const [section, setSection] = useState<AppSection>(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
      return 'admin';
    }
    return 'public';
  });
  const [publicPage, setPublicPage] = useState<PublicPage>('home');
  const [preselectedCourseId, setPreselectedCourseId] = useState<string | null>(null);

  // Live authentication remains unconnected in this frontend-only stage.
  const [authenticatedAccount, setAuthenticatedAccount] = useState<UserAccount | null>(null);

  // Optional simulated frontend preview state (explicit user opt-in only).
  const [previewMode, setPreviewMode] = useState(false);
  const [previewRole, setPreviewRole] = useState<'student' | 'parent' | null>(null);
  const [previewStudents, setPreviewStudents] = useState<StudentProfile[]>(INITIAL_PREVIEW_STUDENTS);
  const [activePreviewStudentId, setActivePreviewStudentId] = useState<string>(
    INITIAL_PREVIEW_STUDENTS[0].id
  );
  const [linkRequests, setLinkRequests] = useState<ParentLinkRequest[]>([]);

  // Empty launch-state datasets (no imaginary real records).
  const [accounts] = useState<UserAccount[]>(INITIAL_ACCOUNTS);
  const [students] = useState<StudentProfile[]>(INITIAL_STUDENTS);
  const [parents] = useState<ParentProfile[]>(INITIAL_PARENTS);
  const [tutors] = useState<TutorProfile[]>(INITIAL_TUTORS);
  const [announcements] = useState<AnnouncementItem[]>(INITIAL_ANNOUNCEMENTS);
  const [payments] = useState<PaymentRecord[]>(INITIAL_PAYMENTS);
  const [classSessions] = useState<ClassSession[]>(INITIAL_CLASS_SESSIONS);
  const [hifzRecords] = useState<HifzRecord[]>(INITIAL_HIFZ_RECORDS);
  const [murajaahRecords] = useState<MurajaahRecord[]>(INITIAL_MURAJAAH_RECORDS);
  const [attendanceRecords] = useState<AttendanceRecord[]>(INITIAL_ATTENDANCE);
  const [assessments] = useState<AssessmentRecord[]>(INITIAL_ASSESSMENTS);
  const [reports] = useState<ReportRecord[]>(INITIAL_REPORTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Clean up any legacy sample-data key created during an earlier prototype run.
  useEffect(() => {
    try {
      localStorage.removeItem('qaari_ally_frontend_state_v1');
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const pushNotification = (title: string, message: string, audience: AppSection[]) => {
    const newItem: NotificationItem = {
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title,
      message,
      timestamp: formatNow(),
      category: 'Admission',
      audience,
      read: false,
    };
    setNotifications((prev) => [newItem, ...prev]);
  };

  const navigateToSection = (next: AppSection) => {
    setSection(next);
    if (typeof window !== 'undefined') {
      const targetPath = next === 'admin' ? '/admin/login' : '/';
      if (window.location.pathname !== targetPath) {
        window.history.replaceState({}, '', targetPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToPublicPage = (page: PublicPage, courseId?: string) => {
    setSection('public');
    setPublicPage(page);
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.replaceState({}, '', '/');
    }
    if (courseId) setPreselectedCourseId(courseId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearPreselectedCourse = () => setPreselectedCourseId(null);

  const enterPreviewMode = (role: 'student' | 'parent') => {
    setPreviewMode(true);
    setPreviewRole(role);
    setSection(role);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(
      role === 'student'
        ? 'Entered simulated Student Portal preview.'
        : 'Entered simulated Parent / Guardian Portal preview.'
    );
  };

  const exitPreviewToLogin = () => {
    setPreviewMode(false);
    setPreviewRole(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetPreviewLinking = () => {
    setPreviewStudents(INITIAL_PREVIEW_STUDENTS);
    setLinkRequests([]);
    showToast('Simulated linking requests and sponsorship fields reset.');
  };

  const signOut = () => {
    setAuthenticatedAccount(null);
    setPreviewMode(false);
    setPreviewRole(null);
    navigateToPublicPage('home');
  };

  const hasPermission = (role: PortalRole, permission: RolePermission): boolean =>
    ROLE_PERMISSIONS[role].includes(permission);

  // All available student records when resolving preview linking
  const lookupStudent = (studentId: string): StudentProfile | undefined =>
    previewStudents.find((s) => s.id === studentId) ?? students.find((s) => s.id === studentId);

  const createStudentLinkRequest = ({
    studentId,
    parentEmail,
    relationship,
    permissions,
  }: CreateStudentLinkInput): ActionResult => {
    const cleanEmail = parentEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: 'Enter a valid Parent / Guardian email address.' };
    }
    const student = lookupStudent(studentId);
    if (!student) {
      return { ok: false, message: 'Student profile could not be found.' };
    }
    const existingActive = linkRequests.find(
      (r) =>
        r.studentId === studentId &&
        (r.status === 'Pending' || r.status === 'Accepted')
    );
    if (existingActive) {
      return {
        ok: false,
        message:
          existingActive.status === 'Accepted'
            ? 'This student account is already linked to a Parent / Guardian account. Unlink it first to send a new request.'
            : 'There is already a pending linking request for this student account.',
      };
    }

    const now = formatNow();
    const request: ParentLinkRequest = {
      id: `lnk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      studentId: student.id,
      studentName: student.fullName,
      studentCode: student.studentCode,
      studentEmail: student.email,
      parentId: PREVIEW_PARENT_ACCOUNT.id,
      parentName: PREVIEW_PARENT_ACCOUNT.fullName,
      parentEmail: cleanEmail,
      linkingCode: student.linkingCode || generateLinkingCode(),
      initiator: 'student',
      relationship: relationship.trim() || 'Parent / Guardian',
      status: 'Pending',
      createdAt: now,
      updatedAt: now,
      permissions,
    };

    setLinkRequests((prev) => [request, ...prev]);
    pushNotification(
      'New Account Linking Request (Preview)',
      `${student.fullName} (${student.studentCode}) requested to link with ${cleanEmail}. Open Parent / Guardian Portal to accept or reject.`,
      ['parent', 'student']
    );
    showToast('Linking request sent. Switch to Parent Portal to accept or reject.');
    return {
      ok: true,
      message: `Linking request sent to ${cleanEmail}. It will remain pending until accepted in the Parent / Guardian Portal.`,
    };
  };

  const createParentLinkRequestByCode = ({
    parentId,
    linkingCode,
    relationship,
  }: CreateParentLinkInput): ActionResult => {
    const cleanCode = linkingCode.trim().toUpperCase();
    if (!cleanCode) {
      return { ok: false, message: 'Enter the student’s unique linking code.' };
    }
    const student = previewStudents.find(
      (s) => (s.linkingCode || '').toUpperCase() === cleanCode
    );
    if (!student) {
      return {
        ok: false,
        message: 'No student account matched that linking code. In preview mode, copy a code from the Student Portal (e.g., QA-4829-PRV or QA-7315-PRV).',
      };
    }

    const existing = linkRequests.find(
      (r) =>
        r.studentId === student.id &&
        r.parentId === parentId &&
        (r.status === 'Pending' || r.status === 'Accepted')
    );
    if (existing) {
      return {
        ok: false,
        message:
          existing.status === 'Accepted'
            ? `${student.fullName} is already linked to this account.`
            : `A pending linking request already exists for ${student.fullName}.`,
      };
    }

    const now = formatNow();
    const request: ParentLinkRequest = {
      id: `lnk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      studentId: student.id,
      studentName: student.fullName,
      studentCode: student.studentCode,
      studentEmail: student.email,
      parentId: PREVIEW_PARENT_ACCOUNT.id,
      parentName: PREVIEW_PARENT_ACCOUNT.fullName,
      parentEmail: PREVIEW_PARENT_ACCOUNT.email,
      linkingCode: student.linkingCode || cleanCode,
      initiator: 'parent',
      relationship: relationship.trim() || 'Parent / Guardian',
      status: 'Pending',
      createdAt: now,
      updatedAt: now,
      permissions: {
        viewProgress: true,
        viewAttendance: true,
        viewTimetable: true,
        viewReports: true,
        viewTuition: false,
      },
    };

    setLinkRequests((prev) => [request, ...prev]);
    pushNotification(
      'Guardian Link Request Pending (Preview)',
      `Parent / Guardian Preview requested to link with ${student.fullName} (${student.studentCode}). Review inside Linking Requests.`,
      ['student', 'parent']
    );
    showToast(`Pending linking request created for ${student.studentCode}.`);
    return {
      ok: true,
      message: `Request created for ${student.fullName} (${student.studentCode}). Accept the request below or from the Student Portal to complete linking.`,
    };
  };

  const respondToLinkRequest = (
    requestId: string,
    decision: 'Accepted' | 'Rejected'
  ): ActionResult => {
    const target = linkRequests.find((r) => r.id === requestId);
    if (!target) {
      return { ok: false, message: 'Linking request could not be found.' };
    }
    const now = formatNow();
    setLinkRequests((prev) =>
      prev.map((r) =>
        r.id === requestId ? { ...r, status: decision, updatedAt: now } : r
      )
    );

    if (decision === 'Accepted') {
      setPreviewStudents((prev) =>
        prev.map((s) =>
          s.id === target.studentId
            ? { ...s, parentId: target.parentId, parentName: target.parentName }
            : s
        )
      );
      pushNotification(
        'Parent / Guardian Link Accepted',
        `${target.studentName} (${target.studentCode}) is now linked to ${target.parentName}.`,
        ['student', 'parent']
      );
      showToast(`Accepted link for ${target.studentName}.`);
      return {
        ok: true,
        message: `${target.studentName} is now linked and visible in the Parent / Guardian Dashboard.`,
      };
    }

    pushNotification(
      'Parent / Guardian Link Rejected',
      `Linking request for ${target.studentName} (${target.studentCode}) was rejected. No access was granted.`,
      ['student', 'parent']
    );
    showToast(`Rejected link request for ${target.studentName}.`);
    return {
      ok: true,
      message: `Linking request for ${target.studentName} was rejected. The student remains completely independent.`,
    };
  };

  const cancelLinkRequest = (requestId: string): ActionResult => {
    const target = linkRequests.find((r) => r.id === requestId);
    if (!target) return { ok: false, message: 'Request not found.' };
    setLinkRequests((prev) => prev.filter((r) => r.id !== requestId));
    showToast('Pending linking request cancelled.');
    return { ok: true, message: 'Pending linking request cancelled.' };
  };

  const unlinkParentStudent = (studentId: string, parentId: string): ActionResult => {
    const now = formatNow();
    setLinkRequests((prev) =>
      prev.map((r) =>
        r.studentId === studentId && r.parentId === parentId && r.status === 'Accepted'
          ? { ...r, status: 'Unlinked', updatedAt: now }
          : r
      )
    );
    setPreviewStudents((prev) =>
      prev.map((s) =>
        s.id === studentId ? { ...s, parentId: undefined, parentName: undefined } : s
      )
    );
    showToast('Account link removed. Student dashboard remains fully independent.');
    return {
      ok: true,
      message: 'Parent / Guardian access removed. The student account remains unaffected and independent.',
    };
  };

  const regenerateStudentLinkingCode = (studentId: string): string => {
    const nextCode = generateLinkingCode();
    setPreviewStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, linkingCode: nextCode } : s))
    );
    showToast(`New linking code generated: ${nextCode}`);
    return nextCode;
  };

  const updateStudentLinkPermissions = (
    requestId: string,
    permissions: ParentLinkPermissions
  ) => {
    const now = formatNow();
    setLinkRequests((prev) =>
      prev.map((r) =>
        r.id === requestId ? { ...r, permissions, updatedAt: now } : r
      )
    );
    showToast('Shared guardian visibility permissions updated.');
  };

  const updateStudentSponsorship = (studentId: string, sponsorship: SponsorshipInfo) => {
    setPreviewStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, sponsorship } : s))
    );
    showToast('Sponsorship & tuition arrangement saved (separate from parent account linking).');
  };

  const getAcceptedLinkedStudents = (parentId: string): StudentProfile[] => {
    const acceptedIds = new Set(
      linkRequests
        .filter((r) => r.parentId === parentId && r.status === 'Accepted')
        .map((r) => r.studentId)
    );
    const pool = [...previewStudents, ...students];
    return pool.filter((s) => acceptedIds.has(s.id));
  };

  const getAcceptedLinkForStudent = (studentId: string): ParentLinkRequest | null =>
    linkRequests.find((r) => r.studentId === studentId && r.status === 'Accepted') ?? null;

  // Connected relationship helpers ready for backend data enforcement.
  const getLinkedChildrenForParent = (parentId: string): StudentProfile[] => {
    const fromAccepted = getAcceptedLinkedStudents(parentId);
    if (fromAccepted.length > 0) return fromAccepted;
    const parent = parents.find((p) => p.id === parentId);
    if (!parent) return [];
    return students.filter((s) => parent.linkedStudentIds.includes(s.id) || s.parentId === parentId);
  };

  const getAssignedStudentsForTutor = (tutorId: string): StudentProfile[] => {
    const tutor = tutors.find((t) => t.id === tutorId);
    return students.filter(
      (s) => s.assignedTutorId === tutorId || (tutor ? tutor.assignedStudentIds.includes(s.id) : false)
    );
  };

  const canParentViewStudent = (parentId: string, studentId: string): boolean =>
    getLinkedChildrenForParent(parentId).some((s) => s.id === studentId);

  const canTutorAccessStudent = (tutorId: string, studentId: string): boolean =>
    getAssignedStudentsForTutor(tutorId).some((s) => s.id === studentId);

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = (audience: AppSection) => {
    setNotifications((prev) =>
      prev.map((n) => (n.audience.includes(audience) ? { ...n, read: true } : n))
    );
  };

  const value = useMemo<InstituteContextValue>(
    () => ({
      section,
      publicPage,
      preselectedCourseId,
      navigateToSection,
      navigateToPublicPage,
      clearPreselectedCourse,
      accounts,
      authenticatedAccount,
      signOut,
      hasPermission,
      previewMode,
      previewRole,
      previewStudents,
      previewParent: PREVIEW_PARENT_ACCOUNT,
      activePreviewStudentId,
      setActivePreviewStudentId,
      enterPreviewMode,
      exitPreviewToLogin,
      resetPreviewLinking,
      linkRequests,
      createStudentLinkRequest,
      createParentLinkRequestByCode,
      respondToLinkRequest,
      cancelLinkRequest,
      unlinkParentStudent,
      regenerateStudentLinkingCode,
      updateStudentLinkPermissions,
      updateStudentSponsorship,
      getAcceptedLinkedStudents,
      getAcceptedLinkForStudent,
      students,
      parents,
      tutors,
      announcements,
      payments,
      classSessions,
      hifzRecords,
      murajaahRecords,
      attendanceRecords,
      assessments,
      reports,
      notifications,
      getLinkedChildrenForParent,
      getAssignedStudentsForTutor,
      canParentViewStudent,
      canTutorAccessStudent,
      markNotificationRead,
      markAllNotificationsRead,
      toastMessage,
      showToast,
    }),
    [
      section,
      publicPage,
      preselectedCourseId,
      accounts,
      authenticatedAccount,
      previewMode,
      previewRole,
      previewStudents,
      activePreviewStudentId,
      linkRequests,
      students,
      parents,
      tutors,
      announcements,
      payments,
      classSessions,
      hifzRecords,
      murajaahRecords,
      attendanceRecords,
      assessments,
      reports,
      notifications,
      toastMessage,
    ]
  );

  return <InstituteContext.Provider value={value}>{children}</InstituteContext.Provider>;
}

export const useInstitute = () => {
  const ctx = useContext(InstituteContext);
  if (!ctx) {
    throw new Error('useInstitute must be used within InstituteProvider');
  }
  return ctx;
};

/** Helper utilities for strictly separate Hifz & Muraja'ah calculations */
export const computeStudentHifzStats = (records: HifzRecord[], studentId: string) => {
  const filtered = records.filter((r) => r.studentId === studentId);
  const totalPages = filtered.reduce((sum, r) => sum + Number(r.pagesMemorized || 0), 0);
  const uniqueSurahs = new Set(filtered.map((r) => r.surahNumber)).size;
  return {
    records: filtered,
    totalPages: Math.round(totalPages * 10) / 10,
    percentageOfMushaf: Math.min(100, Math.round((totalPages / 604) * 1000) / 10),
    uniqueSurahs,
    latestRecord: filtered[0] ?? null,
  };
};

export const computeStudentMurajaahStats = (records: MurajaahRecord[], studentId: string) => {
  const filtered = records.filter((r) => r.studentId === studentId);
  const totalPagesRevised = filtered.reduce((sum, r) => sum + Number(r.pagesRevised || 0), 0);
  const totalCorrections = filtered.reduce((sum, r) => sum + Number(r.correctionsCount || 0), 0);
  const qualityCounts: Record<QualityRating, number> = {
    Excellent: 0,
    'Very Good': 0,
    Good: 0,
    'Needs Review': 0,
  };
  filtered.forEach((r) => {
    qualityCounts[r.quality] = (qualityCounts[r.quality] || 0) + 1;
  });
  return {
    records: filtered,
    totalPagesRevised: Math.round(totalPagesRevised * 10) / 10,
    totalCorrections,
    sessionsCount: filtered.length,
    qualityCounts,
    latestRecord: filtered[0] ?? null,
  };
};

export const computeAttendanceStats = (records: AttendanceRecord[], studentId: string) => {
  const filtered = records.filter((r) => r.studentId === studentId);
  const present = filtered.filter((r) => r.status === 'Present').length;
  const late = filtered.filter((r) => r.status === 'Late').length;
  const absent = filtered.filter((r) => r.status === 'Absent').length;
  const rate = filtered.length > 0 ? Math.round(((present + late) / filtered.length) * 100) : 0;
  return { records: filtered, present, late, absent, total: filtered.length, rate };
};
