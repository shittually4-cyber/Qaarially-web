export type ManagedAccountCategory = 'students' | 'parents' | 'tutors';

export type ManagedAccountStatus =
  | 'Invited'
  | 'Unverified'
  | 'Active'
  | 'Suspended'
  | 'Deactivated'
  | 'Archived';

export type StudentAcademicStatus =
  | 'Pending Placement'
  | 'Enrolled'
  | 'On Leave'
  | 'Completed'
  | 'Withdrawn';

export interface SuspensionInfo {
  reason: string;
  suspendedAt: string;
  suspendedBy: string;
  previousStatus: Exclude<ManagedAccountStatus, 'Suspended' | 'Archived'>;
}

export interface ArchivedInfo {
  archivedAt: string;
  archivedBy: string;
  previousStatus: Exclude<ManagedAccountStatus, 'Archived'>;
}

export interface SponsorshipDetails {
  type: 'Self-Funded' | 'Parent/Guardian' | 'Relative' | 'Organisation' | 'Other' | 'Not Specified';
  sponsorName: string;
  sponsorContact: string;
  notes: string;
}

export interface ManagedStudentRecord {
  id: string;
  accountId: string; // e.g. QAI-STU-0001
  role: 'student';
  fullName: string;
  dateOfBirth: string;
  gender: '' | 'Male' | 'Female' | 'Prefer not to say';
  nationality: string;
  country: string;
  stateCity: string;
  residentialAddress: string;
  email: string;
  phone: string;
  whatsapp: string;
  photoUrl: string;
  // Academic & enrolment (separate from account status)
  academicStatus: StudentAcademicStatus;
  enrolmentDate: string;
  selectedCourseIds: string[];
  learningFormat: '' | 'Online' | 'Physical' | 'Hybrid';
  classArrangement: '' | 'Individual' | 'Group' | 'Both';
  assignedTutorId: string | null;
  preferredSchedule: string;
  previousQuranExperience: string;
  memorizationLevel: string;
  islamicEducationBackground: string;
  learningGoals: string;
  academicNotes: string;
  // Sponsorship (strictly separate from parent/guardian account linking)
  sponsorship: SponsorshipDetails;
  // Platform account lifecycle (separate from academic status)
  accountStatus: ManagedAccountStatus;
  emailVerified: boolean;
  invitationDelivered: boolean;
  suspensionInfo: SuspensionInfo | null;
  archivedInfo: ArchivedInfo | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface ManagedParentRecord {
  id: string;
  accountId: string; // e.g. QAI-PAR-0001
  role: 'parent';
  fullName: string;
  email: string;
  phone: string;
  whatsapp: string;
  residentialAddress: string;
  defaultRelationship: string;
  administrativeNotes: string;
  accountStatus: ManagedAccountStatus;
  emailVerified: boolean;
  invitationDelivered: boolean;
  suspensionInfo: SuspensionInfo | null;
  archivedInfo: ArchivedInfo | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface ManagedTutorRecord {
  id: string;
  accountId: string; // e.g. QAI-TUT-0001
  role: 'tutor';
  fullName: string;
  email: string;
  phone: string;
  whatsapp: string;
  address: string;
  qualifications: string;
  specialisations: string[];
  teachableCourseIds: string[];
  assignedStudentIds: string[];
  employmentDate: string;
  availability: string;
  administrativeNotes: string;
  accountStatus: ManagedAccountStatus;
  emailVerified: boolean;
  invitationDelivered: boolean;
  suspensionInfo: SuspensionInfo | null;
  archivedInfo: ArchivedInfo | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface LinkPermissions {
  viewProgress: boolean;
  viewAttendance: boolean;
  viewTimetable: boolean;
  viewReports: boolean;
  viewTuition: boolean;
}

export interface StudentParentLinkRecord {
  id: string;
  studentId: string;
  parentId: string;
  relationship: string;
  status: 'Pending Approval' | 'Authorised' | 'Revoked';
  permissions: LinkPermissions;
  createdAt: string;
  updatedAt: string;
  authorisedBy: string;
}

export interface AccountAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  category: 'students' | 'parents' | 'tutors' | 'links';
  action: string;
  targetId: string;
  targetLabel: string;
  details: string;
}

export interface AccountsSummary {
  totalStudents: number;
  activeStudents: number;
  archivedStudents: number;
  totalParents: number;
  activeParents: number;
  archivedParents: number;
  totalTutors: number;
  activeTutors: number;
  archivedTutors: number;
  authorisedLinks: number;
  pendingLinks: number;
  persistenceMode: 'local_file_store';
  recentAuditLogs: AccountAuditEntry[];
}

export const MANAGED_ACCOUNT_STATUSES: ManagedAccountStatus[] = [
  'Unverified',
  'Invited',
  'Active',
  'Suspended',
  'Deactivated',
  'Archived',
];

export const STUDENT_ACADEMIC_STATUSES: StudentAcademicStatus[] = [
  'Pending Placement',
  'Enrolled',
  'On Leave',
  'Completed',
  'Withdrawn',
];

export const canAccountAccessPortal = (status: ManagedAccountStatus): boolean =>
  status === 'Active';
