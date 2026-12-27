/**
 * Core domain models for QAARI Ally Institute.
 * Scope: Public Website, Student Portal, Parent/Guardian Portal, Tutor Application Gateway.
 * Administrator Portal remains excluded from this development phase.
 * Structured to support future backend authentication, role-based access, and linked accounts.
 */

export type AppSection = 'public' | 'student' | 'parent' | 'tutor' | 'admin';
export type PortalRole = 'student' | 'parent' | 'tutor';
export type PublicPage = 'home' | 'about' | 'courses' | 'admission' | 'contact' | 'faq';

export type QualityRating = 'Excellent' | 'Very Good' | 'Good' | 'Needs Review';
export type ClassFormat = 'Online' | 'Physical';
export type ClassMode = 'Individual' | 'Group';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late';
export type PaymentStatus = 'Paid' | 'Pending' | 'Overdue';
export type NotificationCategory =
  | 'Admission'
  | 'Class'
  | 'Attendance'
  | 'Assessment'
  | 'Progress'
  | 'Payment'
  | 'Announcement';

export type DayOfWeek = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';

/** Role permission definitions prepared for future authenticated backend enforcement */
export type RolePermission =
  | 'view_own_profile'
  | 'view_own_academics'
  | 'view_linked_children'
  | 'view_tuition_records'
  | 'view_assigned_students'
  | 'record_hifz'
  | 'record_murajaah'
  | 'record_attendance'
  | 'record_assessments'
  | 'publish_reports';

export const ROLE_PERMISSIONS: Record<PortalRole, RolePermission[]> = {
  student: ['view_own_profile', 'view_own_academics'],
  parent: ['view_own_profile', 'view_linked_children', 'view_tuition_records'],
  tutor: [
    'view_own_profile',
    'view_assigned_students',
    'record_hifz',
    'record_murajaah',
    'record_attendance',
    'record_assessments',
    'publish_reports',
  ],
};

/** Unified account envelope linking authentication identity to role-specific profiles */
export interface UserAccount {
  id: string;
  role: PortalRole;
  email: string;
  username?: string;
  status: 'Active' | 'PendingApproval' | 'Suspended';
  profileId: string;
  createdAt: string;
}

export interface SurahInfo {
  number: number;
  name: string;
  arabicName: string;
  verses: number;
  startPage: number;
  endPage: number;
  juz: number;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  shortTitle: string;
  category: 'Qur\'an' | 'Foundational Sciences' | 'Language' | 'Islamic Studies';
  level: string;
  duration: string;
  weeklyHours: string;
  formats: ClassFormat[];
  modes: ClassMode[];
  summary: string;
  description: string;
  objectives: string[];
  syllabus: string[];
  prerequisites: string;
  tutorAssignmentNote: string;
}

export type SponsorshipType =
  | 'Self-Funded'
  | 'Parent / Guardian'
  | 'Relative / Individual Sponsor'
  | 'Organisation / Scholarship'
  | 'Not Specified';

export interface SponsorshipInfo {
  type: SponsorshipType;
  sponsorName?: string;
  sponsorRelationship?: string;
  sponsorEmail?: string;
  sponsorPhone?: string;
  notes?: string;
}

export type LinkRequestStatus = 'Pending' | 'Accepted' | 'Rejected' | 'Unlinked';

export interface ParentLinkPermissions {
  viewProgress: boolean;
  viewAttendance: boolean;
  viewTimetable: boolean;
  viewReports: boolean;
  viewTuition: boolean;
}

/** Optional student <-> parent/guardian linking request. Never auto-accepted. */
export interface ParentLinkRequest {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  studentEmail: string;
  parentId: string;
  parentName: string;
  parentEmail: string;
  linkingCode: string;
  initiator: 'student' | 'parent';
  relationship: string;
  status: LinkRequestStatus;
  createdAt: string;
  updatedAt: string;
  permissions: ParentLinkPermissions;
}

/** Independent student profile. Optional parent link and separate optional sponsorship. */
export interface StudentProfile {
  id: string;
  accountId: string;
  studentCode: string;
  linkingCode?: string;
  fullName: string;
  email: string;
  phone: string;
  gender: 'Male' | 'Female';
  dateOfBirth: string;
  location: string;
  enrolmentDate: string;
  parentId?: string;
  parentName?: string;
  assignedTutorId?: string;
  assignedTutorName?: string;
  enrolledCourseIds: string[];
  preferredFormat: ClassFormat;
  preferredMode: ClassMode;
  memorizationGoal: string;
  sponsorship?: SponsorshipInfo;
  status: 'Active' | 'Paused';
}

/** One parent account may be linked to multiple StudentProfile records */
export interface ParentProfile {
  id: string;
  accountId: string;
  fullName: string;
  relationship: string;
  email: string;
  phone: string;
  whatsapp: string;
  linkedStudentIds: string[];
}

/** Approved tutor profile — empty until the institute recruits and approves tutors */
export interface TutorProfile {
  id: string;
  accountId: string;
  tutorCode: string;
  fullName: string;
  title: string;
  email: string;
  phone: string;
  specializations: string[];
  qualifications: string;
  bio: string;
  assignedStudentIds: string[];
  approvalStatus: 'Approved';
}

export interface ClassSession {
  id: string;
  courseId: string;
  courseTitle: string;
  tutorId: string;
  tutorName: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  format: ClassFormat;
  mode: ClassMode;
  roomOrLink: string;
  studentIds: string[];
  focusTopic: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  classSessionId: string;
  courseTitle: string;
  date: string;
  status: AttendanceStatus;
  remarks: string;
  recordedByTutorId: string;
  recordedBy: string;
}

/** Strictly NEW memorization (Hifz) — never combined with Muraja'ah */
export interface HifzRecord {
  id: string;
  studentId: string;
  tutorId: string;
  surahNumber: number;
  surahName: string;
  startingVerse: number;
  endingVerse: number;
  startingPage: number;
  endingPage: number;
  pagesMemorized: number;
  dateMemorized: string;
  quality: QualityRating;
  tutorFeedback: string;
  tutorName: string;
}

/** Strictly REVISION (Muraja'ah) — never combined with Hifz */
export interface MurajaahRecord {
  id: string;
  studentId: string;
  tutorId: string;
  surahNumber: number;
  surahName: string;
  pagesRevised: number;
  pageRange: string;
  revisionDate: string;
  quality: QualityRating;
  correctionsCount: number;
  correctionNotes: string;
  tutorFeedback: string;
  tutorName: string;
}

export interface AssessmentRecord {
  id: string;
  studentId: string;
  tutorId: string;
  courseTitle: string;
  title: string;
  date: string;
  fluency: number;
  tajweed: number;
  memorization: number;
  revision: number;
  generalPerformance: number;
  overallScore: number;
  strengths: string;
  areasForImprovement: string;
  tutorRemarks: string;
  tutorName: string;
}

export interface ReportRecord {
  id: string;
  studentId: string;
  tutorId: string;
  periodType: 'Weekly' | 'Monthly';
  periodLabel: string;
  generatedDate: string;
  tutorName: string;
  attendanceRate: number;
  hifzPagesInPeriod: number;
  murajaahPagesInPeriod: number;
  averageAssessment: number;
  summary: string;
  strengths: string;
  recommendations: string;
}

export interface PaymentRecord {
  id: string;
  reference: string;
  parentId: string;
  studentId: string;
  studentName: string;
  description: string;
  amount: number;
  currency: string;
  billingPeriod: string;
  dueDate: string;
  paidDate?: string;
  status: PaymentStatus;
  method?: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  date: string;
  audience: PortalRole[];
  category: string;
  body: string;
  author: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  category: NotificationCategory;
  audience: AppSection[];
  read: boolean;
}

export interface AdmissionApplication {
  id: string;
  referenceCode: string;
  submittedAt: string;
  // Personal
  fullName: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | '';
  nationality: string;
  country: string;
  stateAndCity: string;
  residentialAddress: string;
  // Contact
  email: string;
  phone: string;
  whatsapp: string;
  // Academic
  previousQuranExperience: string;
  currentMemorizationLevel: string;
  previousIslamicEducation: string;
  learningObjectives: string;
  // Preferences
  selectedCourseIds: string[];
  classFormat: ClassFormat | '';
  classMode: ClassMode | '';
  preferredDays: DayOfWeek[];
  preferredTimes: string;
  // Optional tuition & sponsorship arrangement (independent of parent/guardian linking)
  sponsorship?: SponsorshipInfo;
}

export interface TutorApplication {
  id: string;
  submittedAt: string;
  // Personal
  fullName: string;
  gender: 'Male' | 'Female' | '';
  dateOfBirth: string;
  nationality: string;
  country: string;
  stateAndCity: string;
  residentialAddress: string;
  // Contact
  email: string;
  phone: string;
  whatsapp: string;
  // Educational background
  highestQualification: string;
  institutionAttended: string;
  islamicEducationBackground: string;
  quranMemorisationStatus: string;
  relevantCertificates: string;
  // Teaching experience
  previousTeachingExperience: string;
  subjectsCanTeach: string[];
  yearsOfExperience: string;
  preferredArrangement: string;
  availability: string;
  // Additional info
  motivation: string;
  relevantSkills: string;
  additionalComments: string;
}

export interface FaqItem {
  id: string;
  category: 'Admissions' | 'Subscriptions' | 'Classes & Formats' | 'Courses' | 'Timetables' | 'Qur\'an Memorization';
  question: string;
  answer: string;
}

export interface EnquirySubmission {
  id: string;
  submittedAt: string;
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}
