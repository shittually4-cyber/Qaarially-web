import { ClassFormat, ClassMode, FaqItem, PublicPage } from './index';

export type CmsPageId =
  | 'home'
  | 'about'
  | 'courses'
  | 'admission'
  | 'contact'
  | 'faq'
  | 'global'
  | 'navigation'
  | `custom:${string}`;

export interface CmsBrandColors {
  royalPrimary: string;
  royalDark: string;
  goldAccent: string;
}

export interface CmsSocialLinks {
  facebook: string;
  instagram: string;
  youtube: string;
  tiktok: string;
  otherLabel: string;
  otherUrl: string;
}

export interface CmsGlobalSettings {
  name: string;
  fullName: string;
  motto: string;
  founder: string;
  founderTitle: string;
  established: string;
  logoUrl: string;
  faviconUrl: string;
  brandColors: CmsBrandColors;
  email: string;
  phones: string[];
  whatsappPrimary: string;
  whatsappSecondary: string;
  address: string;
  officeHours: string;
  social: CmsSocialLinks;
  headerCtaLabel: string;
  announcementBarEnabled: boolean;
  announcementBarText: string;
  announcementBarLinkLabel: string;
  announcementBarLinkTarget: string;
  siteWideNotice: string;
  footerTagline: string;
  footerCopyright: string;
}

export interface NavMenuItem {
  id: string;
  label: string;
  targetType: 'page' | 'custom' | 'portal' | 'external';
  targetValue: string; // PublicPage | custom page slug | PortalRole | URL
  visible: boolean;
  essential?: boolean;
}

export type HomeSectionId =
  | 'hero'
  | 'highlights'
  | 'about'
  | 'courses'
  | 'reasons'
  | 'process'
  | 'testimonials'
  | 'cta';

export interface HomeSectionConfig {
  id: HomeSectionId;
  label: string;
  visible: boolean;
}

export interface HomeHighlightItem {
  id: string;
  kicker: string;
  value: string;
  description: string;
}

export interface HomeReasonItem {
  id: string;
  title: string;
  detail: string;
}

export interface HomeStepItem {
  id: string;
  num: string;
  title: string;
  description: string;
}

export interface HomeCommitmentOrTestimonial {
  id: string;
  title: string;
  detail: string;
  attribution: string;
}

export interface HomePageContent {
  heroEyebrow: string;
  headline: string;
  subheadline: string;
  introDescription: string;
  heroImageUrl: string;
  heroBackgroundUrl: string;
  primaryCtaLabel: string;
  primaryCtaTarget: string;
  secondaryCtaLabel: string;
  secondaryCtaTarget: string;
  portalCardEyebrow: string;
  portalCardTitle: string;
  portalCardSubtitle: string;
  highlights: HomeHighlightItem[];
  aboutEyebrow: string;
  aboutHeading: string;
  aboutBody: string[];
  aboutCtaLabel: string;
  coursesEyebrow: string;
  coursesHeading: string;
  coursesViewAllLabel: string;
  featuredCourseIds: string[];
  reasonsEyebrow: string;
  reasonsHeading: string;
  reasonsIntro: string;
  reasons: HomeReasonItem[];
  processEyebrow: string;
  processHeading: string;
  processSteps: HomeStepItem[];
  testimonialsEyebrow: string;
  testimonialsHeading: string;
  testimonialsNote: string;
  testimonials: HomeCommitmentOrTestimonial[];
  ctaEyebrow: string;
  ctaHeading: string;
  ctaDescription: string;
  ctaPrimaryLabel: string;
  ctaSecondaryLabel: string;
  sections: HomeSectionConfig[];
}

export interface AboutCoreValue {
  id: string;
  title: string;
  description: string;
}

export interface AboutPageContent {
  eyebrow: string;
  title: string;
  introduction: string;
  bannerImageUrl: string;
  backgroundTitle: string;
  backgroundParagraphs: string[];
  historyTitle: string;
  historyParagraphs: string[];
  missionEyebrow: string;
  missionTitle: string;
  missionBody: string;
  visionEyebrow: string;
  visionTitle: string;
  visionBody: string;
  coreValuesTitle: string;
  coreValues: AboutCoreValue[];
  founderPhotoUrl: string;
  founderQuote: string;
  leadershipSectionEyebrow: string;
  leadershipSectionTitle: string;
  leadershipDescription: string;
  leadershipCtaLabel: string;
  philosophyEyebrow: string;
  philosophyTitle: string;
  philosophyBody: string;
  objectivesEyebrow: string;
  objectives: string[];
  bottomCtaLabel: string;
}

export interface CmsCourse {
  id: string;
  code: string;
  title: string;
  shortTitle: string;
  category: "Qur'an" | 'Foundational Sciences' | 'Language' | 'Islamic Studies';
  level: string;
  targetAgeGroup: string;
  duration: string;
  weeklyHours: string;
  formats: ClassFormat[];
  modes: ClassMode[];
  availability: 'Open' | 'Waitlist' | 'Closed';
  imageUrl: string;
  summary: string;
  description: string;
  objectives: string[];
  syllabus: string[];
  prerequisites: string;
  tutorAssignmentNote: string;
  enrolCtaLabel: string;
  displayOrder: number;
}

export interface CoursesPageContent {
  eyebrow: string;
  title: string;
  introduction: string;
  items: CmsCourse[];
}

export interface AdmissionStepItem {
  id: string;
  stepLabel: string;
  title: string;
  description: string;
}

export interface AdmissionFaqMini {
  id: string;
  question: string;
  answer: string;
}

export interface AdmissionPageContent {
  eyebrow: string;
  title: string;
  introduction: string;
  requirementsTitle: string;
  requirements: string[];
  registrationInstructions: string;
  procedureSteps: AdmissionStepItem[];
  importantNotices: string[];
  ctaLabel: string;
  faqsTitle: string;
  faqs: AdmissionFaqMini[];
}

export interface ContactPageContent {
  eyebrow: string;
  title: string;
  introduction: string;
  officialDetailsTitle: string;
  formTitle: string;
  formDescription: string;
  formTopics: string[];
  submitButtonLabel: string;
}

export interface FaqPageContent {
  eyebrow: string;
  title: string;
  introduction: string;
  ctaTitle: string;
  ctaDescription: string;
  items: FaqItem[];
}

export interface CustomPageSection {
  id: string;
  heading: string;
  body: string;
  imageUrl?: string;
}

export interface CustomPageContent {
  id: string;
  slug: string;
  title: string;
  eyebrow: string;
  introduction: string;
  status: 'published' | 'draft';
  sections: CustomPageSection[];
  updatedAt: string;
}

export interface CmsSiteContent {
  global: CmsGlobalSettings;
  navigation: NavMenuItem[];
  home: HomePageContent;
  about: AboutPageContent;
  courses: CoursesPageContent;
  admission: AdmissionPageContent;
  contact: ContactPageContent;
  faq: FaqPageContent;
  customPages: CustomPageContent[];
}

export interface MediaAsset {
  id: string;
  name: string;
  category: 'Image' | 'Banner' | 'Logo' | 'Document';
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  uploadedAt: string;
  altText: string;
}

export interface ContentRevision {
  id: string;
  pageId: CmsPageId;
  pageLabel: string;
  action: 'Saved Draft' | 'Published' | 'Restored';
  summary: string;
  author: string;
  timestamp: string;
  snapshot: CmsSiteContent;
}

export interface PageMetaState {
  status: 'published' | 'draft';
  lastSavedAt: string;
  lastPublishedAt: string;
  hasUnpublishedChanges: boolean;
}

export interface AdminProfileData {
  name: string;
  roleTitle: string;
  email: string;
  lastLoginAt: string;
}

export type AdminSectionTab =
  | 'overview'
  | 'page-home'
  | 'page-about'
  | 'page-courses'
  | 'page-admission'
  | 'page-contact'
  | 'page-faq'
  | 'page-other'
  | 'media'
  | 'settings'
  | 'navigation'
  | 'history'
  | 'profile';

export const CORE_PUBLIC_PAGE_LABELS: Record<PublicPage, string> = {
  home: 'Home Page',
  about: 'About Page',
  courses: 'Courses Page',
  admission: 'Admission Page',
  contact: 'Contact Page',
  faq: 'FAQ Page',
};
