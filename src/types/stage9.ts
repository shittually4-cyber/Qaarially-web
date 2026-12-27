export interface InstitutionalAnalyticsReport {
  generatedAt: string;
  filters: { dateFrom: string; dateTo: string };
  enrolmentSummary: {
    totalStudents: number;
    activeStudents: number;
    enrolledAcademicStudents: number;
    completedStudents: number;
    withdrawnStudents: number;
    onLeaveStudents: number;
    retentionRatePercent: number;
    totalParents: number;
    authorisedLinks: number;
    totalTutors: number;
  };
  admissionsFunnel: {
    total: number;
    pending: number;
    underReview: number;
    awaitingInfo: number;
    approved: number;
    rejected: number;
    convertedToStudent: number;
  };
  courseDistribution: Array<{
    courseId: string;
    code: string;
    title: string;
    category: string;
    active: boolean;
    activeEnrolments: number;
    totalEnrolments: number;
    classesCount: number;
  }>;
  attendanceSummary: {
    total: number;
    present: number;
    absent: number;
    late: number;
    excused: number;
    attendanceRatePercent: number;
    monthlyTrend: Array<{
      month: string;
      total: number;
      present: number;
      absent: number;
      late: number;
      excused: number;
    }>;
  };
  tutorMetrics: Array<{
    tutorId: string;
    accountId: string;
    fullName: string;
    accountStatus: string;
    assignedStudents: number;
    assignedClasses: number;
    totalTimetableSlots: number;
    completedSlots: number;
    cancelledSlots: number;
    completionRatePercent: number;
    attendanceMarked: number;
  }>;
  financialSnapshot: {
    currency: string;
    totalConfirmedRevenue: number;
    confirmedTransactionsCount: number;
    outstandingTotal: number;
    outstandingFeesCount: number;
  };
}

export type NotificationAudience = 'All' | 'Students' | 'Parents' | 'Tutors' | 'Specific Users';

export type NotificationCategory =
  | 'General Announcement'
  | 'Admission Update'
  | 'Schedule Change'
  | 'Report Published'
  | 'Tuition Reminder'
  | 'Academic Notice';

export interface NotificationTemplateRecord {
  id: string;
  name: string;
  category: NotificationCategory;
  subject: string;
  body: string;
  updatedAt: string;
}

export interface NotificationReadReceipt {
  userId: string;
  accountId: string;
  fullName: string;
  role: 'students' | 'parents' | 'tutors';
  readAt: string;
}

export interface NotificationRecord {
  id: string;
  referenceCode: string;
  title: string;
  category: NotificationCategory;
  message: string;
  audience: NotificationAudience;
  targetUserIds: string[];
  targetRoleSummary: string;
  status: 'Draft' | 'Scheduled' | 'Sent';
  scheduledFor: string | null;
  sendEmail: boolean;
  emailSummary: {
    attempted: number;
    sent: number;
    notConfigured: number;
    failed: number;
  };
  readReceipts: NotificationReadReceipt[];
  createdBy: string;
  createdAt: string;
  publishedAt: string | null;
}

export interface NotificationDeliveryLogEntry {
  id: string;
  notificationId: string;
  notificationTitle: string;
  recipientUserId: string;
  recipientEmail: string;
  recipientName: string;
  channel: 'portal' | 'email';
  status: 'delivered' | 'not_configured' | 'failed';
  provider: 'portal' | 'resend' | 'none';
  messageId?: string;
  error?: string;
  timestamp: string;
}

export interface NotificationRecipientUser {
  id: string;
  accountId: string;
  fullName: string;
  email: string;
  role: 'students' | 'parents' | 'tutors';
}

export interface PortalNotificationItem {
  id: string;
  referenceCode: string;
  title: string;
  category: NotificationCategory;
  message: string;
  publishedAt: string;
  read: boolean;
  readAt: string | null;
}

export const NOTIFICATION_CATEGORIES: NotificationCategory[] = [
  'General Announcement',
  'Admission Update',
  'Schedule Change',
  'Report Published',
  'Tuition Reminder',
  'Academic Notice',
];

export const NOTIFICATION_AUDIENCES: NotificationAudience[] = [
  'All',
  'Students',
  'Parents',
  'Tutors',
  'Specific Users',
];
