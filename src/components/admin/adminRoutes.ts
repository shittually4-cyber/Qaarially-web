import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  ClipboardList,
  Globe,
  GraduationCap,
  History,
  LayoutDashboard,
  Settings,
  UserCog,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export type AdminModuleKey =
  | 'dashboard'
  | 'admissions'
  | 'students'
  | 'parents'
  | 'tutors'
  | 'academic'
  | 'courses'
  | 'timetables'
  | 'cms'
  | 'reports'
  | 'notifications'
  | 'finance'
  | 'settings'
  | 'audit-logs';

export interface AdminRouteConfig {
  key: AdminModuleKey;
  label: string;
  shortLabel: string;
  path: string;
  icon: LucideIcon;
  status: 'active' | 'planned';
  plannedStage: string;
  description: string;
  plannedFeatures: string[];
}

export const ADMIN_ROUTES: AdminRouteConfig[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Dashboard',
    path: '/admin/dashboard',
    icon: LayoutDashboard,
    status: 'active',
    plannedStage: 'Stage 2',
    description: 'Central institutional overview, live catalogue summary, recent activity, and quick navigation.',
    plannedFeatures: [],
  },
  {
    key: 'admissions',
    label: 'Admissions',
    shortLabel: 'Admissions',
    path: '/admin/admissions',
    icon: ClipboardList,
    status: 'active',
    plannedStage: 'Stage 6',
    description: 'Review incoming student applications, manage placement checks, and track enrolment decisions.',
    plannedFeatures: [
      'Incoming admission queue connected to persistent database intake',
      'Application review, approval, waitlist, and decline workflows',
      'Placement assessment scheduling and automated applicant status tracking',
      'One-click conversion of approved applicants into Student accounts',
    ],
  },
  {
    key: 'students',
    label: 'Student Management',
    shortLabel: 'Students',
    path: '/admin/students',
    icon: Users,
    status: 'active',
    plannedStage: 'Stage 3',
    description: 'Provision and maintain independent student profiles, enrolment status, and course assignments.',
    plannedFeatures: [
      'Student directory with search, cohort filters, and status management',
      'Independent student accounts with optional parent/guardian linking oversight',
      'Sponsorship and tuition arrangement records separated from guardian access',
      'Student enrolment history and account lifecycle controls',
    ],
  },
  {
    key: 'parents',
    label: 'Parent/Guardian Management',
    shortLabel: 'Parents',
    path: '/admin/parents',
    icon: UsersRound,
    status: 'active',
    plannedStage: 'Stage 3',
    description: 'Oversee Parent/Guardian accounts, linking codes, consent requests, and visibility permissions.',
    plannedFeatures: [
      'Guardian account directory and contact verification',
      'Review and moderation of Student–Parent linking requests',
      'Granular progress, attendance, timetable, and tuition permission oversight',
      'Support for multi-child family accounts',
    ],
  },
  {
    key: 'tutors',
    label: 'Tutor Management',
    shortLabel: 'Tutors',
    path: '/admin/tutors',
    icon: UserCog,
    status: 'active',
    plannedStage: 'Stage 3',
    description: 'Manage approved teaching faculty, qualifications, availability, and student assignments.',
    plannedFeatures: [
      'Tutor onboarding, credentials verification, and profile management',
      'Assign tutors to individual learners and group cohorts',
      'Teaching workload, availability windows, and attendance oversight',
      'Tutor performance review notes and internal status tracking',
    ],
  },
  {
    key: 'academic',
    label: 'Academic Management',
    shortLabel: 'Academics',
    path: '/admin/academic',
    icon: GraduationCap,
    status: 'active',
    plannedStage: 'Stage 7',
    description: 'Institutional oversight of separate Hifz memorisation, Muraja\'ah revision, attendance, and assessments.',
    plannedFeatures: [
      'Strict separation between new memorisation (Hifz) and revision (Muraja\'ah) logs',
      'Attendance monitoring and exception review across classes',
      'Term assessment rubrics, progress reports, and quality assurance',
      'Academic calendar terms and milestone targets',
    ],
  },
  {
    key: 'courses',
    label: 'Courses and Programmes',
    shortLabel: 'Courses',
    path: '/admin/courses',
    icon: BookOpen,
    status: 'active',
    plannedStage: 'Stage 7',
    description: 'Manage the official programme catalogue, levels, syllabi, prerequisites, and cohort availability.',
    plannedFeatures: [
      'Database-backed management of all 9 official institute programmes',
      'Syllabus modules, learning objectives, and prerequisite configuration',
      'Online/physical format and individual/group mode availability controls',
      'Direct synchronisation with public website listings and admission forms',
    ],
  },
  {
    key: 'timetables',
    label: 'Timetables and Classes',
    shortLabel: 'Timetables',
    path: '/admin/timetables',
    icon: CalendarClock,
    status: 'active',
    plannedStage: 'Stage 7',
    description: 'Schedule individual and group classes with tutor conflict detection and time-zone coordination.',
    plannedFeatures: [
      'Central weekly calendar across online and physical sessions',
      'Automated conflict detection for tutors, rooms, and students',
      'Class roster management and session rescheduling controls',
      'Live timetable sync with Student, Parent, and Tutor portals',
    ],
  },
  {
    key: 'cms',
    label: 'Website Content Management',
    shortLabel: 'Website CMS',
    path: '/admin/website-content',
    icon: Globe,
    status: 'active',
    plannedStage: 'Stage 5',
    description: 'Manage public website pages, branding, media library, navigation menus, and live publishing.',
    plannedFeatures: [
      'Structured editors for Home, About, Courses, Admission, Contact, and FAQ pages',
      'Draft preview, publish workflow, and restorable revision history',
      'Media library for official logo, banners, and downloadable documents',
      'Global institute settings and public navigation configuration',
    ],
  },
  {
    key: 'reports',
    label: 'Reports and Analytics',
    shortLabel: 'Reports',
    path: '/admin/reports',
    icon: BarChart3,
    status: 'active',
    plannedStage: 'Stage 9',
    description: 'Generate verified institutional reports covering enrolment, retention, attendance, and outcomes.',
    plannedFeatures: [
      'Live enrolment, retention, and course distribution metrics from real data',
      'Downloadable and print-friendly academic & operational summaries',
      'Tutor session completion and attendance trend reports',
      'Export controls for authorised administrators only',
    ],
  },
  {
    key: 'notifications',
    label: 'Notifications',
    shortLabel: 'Notifications',
    path: '/admin/notifications',
    icon: Bell,
    status: 'active',
    plannedStage: 'Stage 9',
    description: 'Manage institutional announcements, portal alerts, and automated email/WhatsApp dispatch rules.',
    plannedFeatures: [
      'Targeted announcements for Students, Parents/Guardians, and Tutors',
      'Admission, schedule change, and report publication alert templates',
      'Email delivery integration status (SMTP / Resend) and logs',
      'Read-receipt tracking and scheduling controls',
    ],
  },
  {
    key: 'finance',
    label: 'Financial Management',
    shortLabel: 'Finance',
    path: '/admin/finance',
    icon: Wallet,
    status: 'active',
    plannedStage: 'Stage 8',
    description: 'Oversee tuition billing, sponsorship records, payment verification, and fee receipts.',
    plannedFeatures: [
      'Fee structures by course, frequency, and individual/group track',
      'Separate tracking for self-funded students and external sponsors',
      'Invoice generation, payment confirmation, and receipt history',
      'Financial summary reports restricted to authorised leadership',
    ],
  },
  {
    key: 'settings',
    label: 'Settings',
    shortLabel: 'Settings',
    path: '/admin/settings',
    icon: Settings,
    status: 'active',
    plannedStage: 'Stage 11',
    description: 'Configure administrator accounts, authentication secrets, email delivery, and system preferences.',
    plannedFeatures: [
      'Institute profile, timezone, and academic year defaults',
      'Role-based administrator account permissions',
      'Email reset delivery and database connection status',
      'Security session policies and password rotation settings',
    ],
  },
  {
    key: 'audit-logs',
    label: 'Audit Logs',
    shortLabel: 'Audit Logs',
    path: '/admin/audit-logs',
    icon: History,
    status: 'active',
    plannedStage: 'Stage 10',
    description: 'Read-only chronological record of administrative sign-ins, content changes, and account actions.',
    plannedFeatures: [
      'Immutable sign-in, logout, and failed authentication attempt logs',
      'Record of approvals, role updates, and permission changes',
      'Filterable timeline by administrator, module, and date range',
      'Exportable compliance trail once persistent storage connects',
    ],
  },
];

export const ADMIN_ROUTE_BY_KEY: Record<AdminModuleKey, AdminRouteConfig> = ADMIN_ROUTES.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<AdminModuleKey, AdminRouteConfig>
);

export function resolveAdminModuleFromPath(pathname: string): AdminModuleKey {
  const clean = pathname.replace(/\/+$/, '') || '/admin/dashboard';
  const match = ADMIN_ROUTES.find((r) => r.path === clean);
  return match ? match.key : 'dashboard';
}
