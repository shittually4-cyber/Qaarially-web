export interface ExtendedStudentReportRow {
  id: string;
  accountId: string;
  fullName: string;
  email: string;
  registrationDate: string;
  accountStatus: string;
  academicStatus: string;
  assignedTutorId: string | null;
  assignedTutorName: string;
  enrolledCourses: string[];
  enrolledCourseIds: string[];
  enrolments: Array<{
    id: string;
    courseTitle: string;
    sessionId: string | null;
    semesterId: string | null;
    status: string;
    enrolmentDate: string;
  }>;
  classesCount: number;
  scheduledSlotsCount: number;
  attendance: {
    total: number;
    present: number;
    late: number;
    absent: number;
    excused: number;
    attendancePercent: number;
  };
  academicRemarks: string;
  assessmentStatus: string;
  hifzTrackingStatus: string;
}

export interface ExtendedAttendanceReportData {
  summary: {
    totalScheduledClasses: number;
    cancelledClassesExcluded: number;
    recordedCount: number;
    present: number;
    late: number;
    excused: number;
    absent: number;
    attendancePercent: number;
  };
  records: Array<{
    id: string;
    date: string;
    status: string;
    studentName: string;
    studentAccountId: string;
    className: string;
    courseTitle: string;
    tutorName: string;
    absenceReason: string;
    tutorRemarks: string;
    classCancelled: boolean;
  }>;
  filters: {
    classes: Array<{ id: string; name: string; referenceCode: string }>;
    courses: Array<{ id: string; title: string }>;
    students: Array<{ id: string; fullName: string; accountId: string }>;
    tutors: Array<{ id: string; fullName: string; accountId: string }>;
  };
}

export interface UnifiedAuditLogItem {
  id: string;
  referenceCode: string;
  timestamp: string;
  actor: string;
  module: string;
  action: string;
  affectedRecord: string;
  outcome: string;
  details: string;
  previousValue: string | null;
  newValue: string | null;
}

export interface BackupMetadata {
  id: string;
  fileName: string;
  createdAt: string;
  createdBy: string;
  sizeBytes: number;
  sha256: string;
  includedStores: string[];
  excludedReason: string;
}

export interface InstitutionalSettingsData {
  profile: {
    englishName: string;
    arabicName: string;
    motto: string;
    email: string;
    phones: string[];
    websiteUrl: string;
    address: string;
    description: string;
    onlineLearningAvailable: boolean;
    physicalLearningAvailable: boolean;
  };
  academic: {
    semesterDurationMonths: number;
    defaultClassFormats: string[];
    defaultClassArrangements: string[];
    attendanceStatuses: string[];
    assessmentsEnabled: boolean;
    hifzSeparateFromMurajaah: boolean;
  };
  notifications: {
    automatedEmailsEnabled: boolean;
    admissionAlertsEnabled: boolean;
    scheduleChangeAlertsEnabled: boolean;
    paymentRemindersEnabled: boolean;
    paymentReminderDaysBeforeDue: number;
    defaultChannels: string[];
    senderDisplayName: string;
  };
  finance: {
    monthlySubscriptionEnabled: boolean;
    semesterSubscriptionEnabled: boolean;
    allowApprovedAdjustments: boolean;
    requireReasonForAdjustments: boolean;
    paymentReminderNotice: string;
  };
  website: {
    globalNoticeEnabled: boolean;
    globalNoticeText: string;
    footerCopyright: string;
    syncProfileToFooter: boolean;
  };
  security: {
    sessionTimeoutHours: number;
    maxFailedLoginAttempts: number;
    rateLimitWindowMinutes: number;
    enforceServerSideRbac: boolean;
    auditLoggingEnabled: boolean;
    mfaNote: string;
  };
  backups: BackupMetadata[];
  updatedAt: string;
  updatedBy: string;
}

export interface SupabaseStatusInfo {
  configured: boolean;
  state: 'not_configured' | 'connected' | 'tables_missing' | 'auth_error' | 'invalid_url' | 'unreachable';
  projectHost: string | null;
  keyTier: 'service_role' | 'anon' | 'none';
  message: string;
  checkedAt: string;
  latencyMs?: number;
  setupHint?: string | null;
}

export interface SystemConfigStatus {
  environment: string;
  nodeVersion: string;
  databaseMode: string;
  fileStorageStatus: string;
  stores: Array<{ name: string; exists: boolean; sizeBytes: number; modifiedAt: string | null }>;
  emailService: {
    configured: boolean;
    provider: string;
    fromAddress: string;
    setupHint: string | null;
  };
  paymentService: {
    configured: boolean;
    providers: string[];
    mode: string;
    message: string;
  };
  authService: {
    mode: string;
    sessionExpiryHours: number;
    rateLimitPolicy: string;
  };
  supabaseService?: SupabaseStatusInfo;
  lastBackup: BackupMetadata | null;
  totalBackups: number;
}
