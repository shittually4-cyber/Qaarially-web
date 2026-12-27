export type AdmissionStatus =
  | 'Pending'
  | 'Under Review'
  | 'Awaiting Information'
  | 'Approved'
  | 'Rejected';

export interface AdmissionDocumentMeta {
  id: string;
  originalName: string;
  storedFileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface AdmissionInternalNote {
  id: string;
  author: string;
  createdAt: string;
  note: string;
}

export interface AdmissionStatusHistoryEntry {
  id: string;
  fromStatus: AdmissionStatus | null;
  toStatus: AdmissionStatus;
  changedBy: string;
  changedAt: string;
  reason?: string;
  applicantMessage?: string;
}

export interface AdmissionDecisionRecord {
  outcome: 'Approved' | 'Rejected';
  decidedBy: string;
  decidedAt: string;
  rejectionReason?: string;
  internalSummary?: string;
}

export interface AdmissionSponsorshipInfo {
  hasSponsor: boolean;
  sponsorType?: string;
  sponsorName?: string;
  sponsorRelationship?: string;
  sponsorEmail?: string;
  sponsorPhone?: string;
  billingPreference?: string;
}

export interface AdmissionApplicationRecord {
  id: string;
  referenceCode: string;
  submittedAt: string;
  updatedAt: string;
  status: AdmissionStatus;

  fullName: string;
  dateOfBirth: string;
  gender: string;
  nationality: string;
  country: string;
  stateAndCity: string;
  residentialAddress: string;
  email: string;
  phone: string;
  whatsapp: string;

  previousQuranExperience: string;
  currentReadingAbility: string;
  currentMemorizationLevel: string;
  previousIslamicEducation: string;
  otherEducationalExperience: string;

  selectedCourseIds: string[];
  selectedCourseTitles: string[];
  learningGoals: string;
  classFormat: string;
  classMode: string;
  preferredDays: string[];
  preferredTimes: string;
  additionalInfo: string;

  sponsorship: AdmissionSponsorshipInfo;
  supportingDocs: AdmissionDocumentMeta[];

  internalNotes: AdmissionInternalNote[];
  statusHistory: AdmissionStatusHistoryEntry[];
  decision: AdmissionDecisionRecord | null;
  linkedStudentAccountId: string | null;
  linkedAt: string | null;
  linkedBy: string | null;
}

export interface AdmissionsSummary {
  total: number;
  pending: number;
  underReview: number;
  awaitingInformation: number;
  approved: number;
  rejected: number;
  linkedAccountsCount: number;
  recent: Array<{
    id: string;
    referenceCode: string;
    fullName: string;
    email: string;
    status: AdmissionStatus;
    submittedAt: string;
    selectedCourseTitles: string[];
    classFormat: string;
    linkedStudentAccountId: string | null;
  }>;
}

export interface AdmissionSupportingDocUpload {
  originalName: string;
  mimeType: string;
  dataUrl: string;
}

export interface StudentPrefillFromApplication {
  applicationId: string;
  referenceCode: string;
  fullName: string;
  dateOfBirth: string;
  gender: string;
  nationality: string;
  country: string;
  stateAndCity: string;
  residentialAddress: string;
  email: string;
  phone: string;
  whatsapp: string;
  selectedCourseIds: string[];
  preferredFormat: string;
  preferredMode: string;
  previousQuranExperience: string;
  currentMemorizationLevel: string;
  learningGoals: string;
  sponsorship?: AdmissionSponsorshipInfo;
}
