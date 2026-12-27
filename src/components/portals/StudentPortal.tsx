import { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BookMarked,
  CalendarDays,
  Check,
  CheckSquare,
  Copy,
  CreditCard,
  FileText,
  Info,
  LayoutDashboard,
  Link2,
  RefreshCcw,
  ShieldCheck,
  Unlink,
  UserCheck,
} from 'lucide-react';
import { TOTAL_MUSHAF_PAGES } from '../../data/surahs';
import { COURSES } from '../../data/mockData';
import {
  computeAttendanceStats,
  computeStudentHifzStats,
  computeStudentMurajaahStats,
  useInstitute,
} from '../../context/InstituteContext';
import {
  ParentLinkPermissions,
  SponsorshipInfo,
  SponsorshipType,
  StudentProfile,
} from '../../types';
import { PortalLayout, PortalNavItem } from './PortalLayout';
import { PortalLoginView } from '../common/PortalLoginView';
import { MushafProgressBar } from '../common/MushafProgress';
import { ConfirmDialog, EmptyState, StatCard } from '../common/UiPrimitives';
import type { PortalAuthenticatedUser } from '../../types/academic';
import { LiveStudentPortalView } from './PortalLiveTimetableView';

type StudentTab =
  | 'overview'
  | 'timetable'
  | 'hifz'
  | 'murajaah'
  | 'attendance'
  | 'assessments'
  | 'reports'
  | 'notifications'
  | 'parent-link'
  | 'sponsorship';

const SPONSORSHIP_TYPES: SponsorshipType[] = [
  'Not Specified',
  'Self-Funded',
  'Parent / Guardian',
  'Relative / Individual Sponsor',
  'Organisation / Scholarship',
];

const DEFAULT_PERMISSIONS: ParentLinkPermissions = {
  viewProgress: true,
  viewAttendance: true,
  viewTimetable: true,
  viewReports: true,
  viewTuition: false,
};

/**
 * Student Portal entry point.
 * Displays the clean Student Login page by default until live authentication is enabled.
 * Includes an explicit opt-in simulated preview mode to demonstrate the independent Student
 * Dashboard, optional Parent/Guardian account linking, and separate Sponsorship settings.
 */
export function StudentPortal() {
  const {
    authenticatedAccount,
    students,
    previewMode,
    previewStudents,
    activePreviewStudentId,
    enterPreviewMode,
    navigateToPublicPage,
    navigateToSection,
  } = useInstitute();

  const authenticatedStudent = useMemo(() => {
    if (!authenticatedAccount || authenticatedAccount.role !== 'student') return null;
    return students.find((s) => s.id === authenticatedAccount.profileId) ?? null;
  }, [authenticatedAccount, students]);

  const activePreviewStudent = useMemo(() => {
    if (!previewMode) return null;
    return (
      previewStudents.find((s) => s.id === activePreviewStudentId) ??
      previewStudents[0] ??
      null
    );
  }, [previewMode, previewStudents, activePreviewStudentId]);

  const [liveSession, setLiveSession] = useState<{
    token: string;
    user: PortalAuthenticatedUser;
  } | null>(null);

  const student = authenticatedStudent ?? activePreviewStudent;

  if (liveSession) {
    return (
      <LiveStudentPortalView
        token={liveSession.token}
        user={liveSession.user}
        onLogout={() => setLiveSession(null)}
      />
    );
  }

  if (!student) {
    return (
      <PortalLoginView
        roleLabel="Student Portal"
        heading="Student Account Sign In"
        subtitle="Access your independent weekly timetable, strictly separated Hifz and Muraja'ah trackers, attendance records, assessments, progress reports, and optional Parent/Guardian linking."
        identifierLabel="Student ID or Email Address"
        identifierPlaceholder="Enter your Student ID or registered email"
        identifierHint="Student credentials are issued after admission review and placement confirmation."
        instructions={[
          'Every student account operates independently — no parent or guardian account is required.',
          'Prospective students can apply directly using the Student Admission Form.',
          'Parents or guardians may be linked optionally later from inside the Student Dashboard.',
        ]}
        primaryLinkLabel="Apply for Student Admission"
        onPrimaryLink={() => navigateToPublicPage('admission')}
        onBackHome={() => navigateToPublicPage('home')}
        onSwitchRole={[
          { label: 'Parent / Guardian Portal', onClick: () => navigateToSection('parent') },
          { label: 'Apply as a Tutor', onClick: () => navigateToSection('tutor') },
        ]}
        accountCategory="students"
        onAuthenticated={setLiveSession}
        previewActionLabel="Open Simulated Preview"
        previewActionNote="Explore the independent Student Dashboard and test optional Parent/Guardian account linking with simulated frontend state."
        onPreviewAction={() => enterPreviewMode('student')}
      />
    );
  }

  return <StudentDashboard student={student} isPreview={!authenticatedStudent && previewMode} />;
}

/**
 * Independent Student Dashboard — full functionality never depends on a linked parent account.
 */
function StudentDashboard({
  student,
  isPreview,
}: {
  student: StudentProfile;
  isPreview: boolean;
}) {
  const {
    classSessions,
    hifzRecords,
    murajaahRecords,
    attendanceRecords,
    assessments,
    reports,
    announcements,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    previewStudents,
    activePreviewStudentId,
    setActivePreviewStudentId,
    previewParent,
    linkRequests,
    createStudentLinkRequest,
    respondToLinkRequest,
    cancelLinkRequest,
    unlinkParentStudent,
    regenerateStudentLinkingCode,
    updateStudentLinkPermissions,
    updateStudentSponsorship,
    getAcceptedLinkForStudent,
    exitPreviewToLogin,
    enterPreviewMode,
    navigateToSection,
    showToast,
  } = useInstitute();

  const [tab, setTab] = useState<StudentTab>('overview');
  const [parentEmail, setParentEmail] = useState(previewParent.email);
  const [relationship, setRelationship] = useState('Father');
  const [permissions, setPermissions] = useState<ParentLinkPermissions>(DEFAULT_PERMISSIONS);
  const [linkFeedback, setLinkFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmUnlinkOpen, setConfirmUnlinkOpen] = useState(false);

  const [sponsorshipDraft, setSponsorshipDraft] = useState<SponsorshipInfo>(
    student.sponsorship ?? { type: 'Not Specified' }
  );
  const [sponsorshipStudentId, setSponsorshipStudentId] = useState(student.id);
  if (sponsorshipStudentId !== student.id) {
    setSponsorshipStudentId(student.id);
    setSponsorshipDraft(student.sponsorship ?? { type: 'Not Specified' });
    setLinkFeedback(null);
  }

  const studentSessions = classSessions.filter((s) => s.studentIds.includes(student.id));
  const hifzStats = computeStudentHifzStats(hifzRecords, student.id);
  const murajaahStats = computeStudentMurajaahStats(murajaahRecords, student.id);
  const attStats = computeAttendanceStats(attendanceRecords, student.id);
  const studentAssessments = assessments.filter((a) => a.studentId === student.id);
  const studentReports = reports.filter((r) => r.studentId === student.id);
  const studentAnnouncements = announcements.filter((a) => a.audience.includes('student'));
  const studentNotifications = notifications.filter((n) => n.audience.includes('student'));
  const unreadStudentNotifs = studentNotifications.filter((n) => !n.read).length;

  const acceptedLink = getAcceptedLinkForStudent(student.id);
  const studentRequests = linkRequests.filter((r) => r.studentId === student.id);
  const pendingRequests = studentRequests.filter((r) => r.status === 'Pending');
  const historyRequests = studentRequests.filter(
    (r) => r.status === 'Rejected' || r.status === 'Unlinked'
  );

  const enrolledCourses = student.enrolledCourseIds
    .map((id) => COURSES.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
    { id: 'timetable', label: 'My Timetable', icon: CalendarDays },
    { id: 'hifz', label: 'Hifz Tracker', icon: BookMarked },
    { id: 'murajaah', label: "Muraja'ah Tracker", icon: RefreshCcw },
    { id: 'attendance', label: 'Attendance', icon: CheckSquare },
    { id: 'assessments', label: 'Assessments', icon: Award },
    { id: 'reports', label: 'Reports', icon: FileText },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadStudentNotifs },
    { id: 'parent-link', label: 'Link Parent / Guardian', icon: Link2, badge: pendingRequests.length },
    { id: 'sponsorship', label: 'Tuition & Sponsorship', icon: CreditCard },
  ];

  const handleCopyCode = async () => {
    const code = student.linkingCode || '';
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      showToast(`Linking code copied: ${code}`);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      showToast(`Copy code manually: ${code}`);
    }
  };

  const handleSendLinkRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createStudentLinkRequest({
      studentId: student.id,
      parentEmail,
      relationship,
      permissions,
    });
    setLinkFeedback(res);
  };

  const handleSaveSponsorship = (e: React.FormEvent) => {
    e.preventDefault();
    updateStudentSponsorship(student.id, sponsorshipDraft);
  };

  const headerControls = isPreview ? (
    <select
      aria-label="Switch simulated preview student account"
      value={activePreviewStudentId}
      onChange={(e) => setActivePreviewStudentId(e.target.value)}
      className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-royal-700/20"
    >
      {previewStudents.map((s) => (
        <option key={s.id} value={s.id}>
          {s.fullName} ({s.studentCode})
        </option>
      ))}
    </select>
  ) : undefined;

  return (
    <PortalLayout
      role="student"
      roleTitle="Student Portal"
      userName={student.fullName}
      userSubtitle={student.studentCode}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={(id) => setTab(id as StudentTab)}
      headerControls={headerControls}
    >
      <div className="space-y-6">
        {isPreview && (
          <div className="p-3.5 rounded-lg bg-gold-50 border border-gold-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs text-royal-950">
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 text-gold-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <span className="font-semibold">Simulated Frontend Preview:</span> Using neutral demonstration student records to test independent dashboard access, optional Parent / Guardian linking, and separate Sponsorship settings. No real backend authentication or student data is connected.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => enterPreviewMode('parent')}
                className="px-3 py-1.5 bg-royal-800 text-white rounded-md font-medium hover:bg-royal-900 cursor-pointer whitespace-nowrap"
              >
                Open Parent Preview
              </button>
              <button
                type="button"
                onClick={exitPreviewToLogin}
                className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-md font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Exit Preview
              </button>
            </div>
          </div>
        )}

        {tab === 'overview' && (
          <div className="space-y-8">
            <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-gold-700">Independent Student Account</p>
                <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#0F1E36]">
                  Assalamu &apos;Alaikum, {student.fullName}
                </h1>
                <p className="mt-1.5 text-xs text-slate-600">
                  <span className="font-mono font-medium text-royal-800">{student.studentCode}</span>
                  <span className="mx-2 text-slate-300">·</span>
                  <span>Assigned Tutor: {student.assignedTutorName ?? 'Not yet assigned'}</span>
                  <span className="mx-2 text-slate-300">·</span>
                  <span>
                    Guardian Link:{' '}
                    {acceptedLink ? `Linked (${acceptedLink.parentName})` : 'None (Independent)'}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('parent-link')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer whitespace-nowrap self-start sm:self-auto"
              >
                <Link2 className="w-3.5 h-3.5" />
                {acceptedLink ? 'Manage Guardian Link' : 'Link Parent / Guardian (Optional)'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Hifz — New Memorisation"
                value={`${hifzStats.totalPages} / ${TOTAL_MUSHAF_PAGES} pg`}
                subtext="Tracked separately from revision"
                accent="royal"
              />
              <StatCard
                label="Muraja'ah — Pages Revised"
                value={`${murajaahStats.totalPagesRevised} pg`}
                subtext={`${murajaahStats.sessionsCount} revision sessions recorded`}
                accent="gold"
              />
              <StatCard
                label="Attendance Rate"
                value={attStats.total > 0 ? `${attStats.rate}%` : '—'}
                subtext={
                  attStats.total > 0
                    ? `${attStats.present} present · ${attStats.absent} absent`
                    : 'No attendance records available'
                }
              />
              <StatCard
                label="Assessments"
                value={studentAssessments.length > 0 ? `${studentAssessments[0].overallScore}%` : '—'}
                subtext={
                  studentAssessments.length > 0
                    ? studentAssessments[0].date
                    : 'No assessment records available'
                }
              />
            </div>

            {/* Profile, Courses, Optional Link & Separate Sponsorship summary */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Student Profile</h2>
                <dl className="space-y-2.5 text-xs">
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                    <dt className="text-slate-500">Student ID</dt>
                    <dd className="font-mono font-semibold text-royal-800">{student.studentCode}</dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                    <dt className="text-slate-500">Email</dt>
                    <dd className="text-slate-800 truncate">{student.email}</dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                    <dt className="text-slate-500">Format &amp; Mode</dt>
                    <dd className="text-slate-800">
                      {student.preferredFormat} · {student.preferredMode}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Status</dt>
                    <dd className="text-emerald-700 font-semibold">{student.status}</dd>
                  </div>
                </dl>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Enrolled Courses</h2>
                {enrolledCourses.length === 0 ? (
                  <p className="text-xs text-slate-500">No courses assigned yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-xs">
                    {enrolledCourses.map((course) => (
                      <li key={course.id} className="py-2 first:pt-0 last:pb-0">
                        <p className="font-semibold text-[#0F1E36]">{course.title}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{course.code}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Account Links &amp; Tuition</h2>
                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                    <p className="text-[11px] text-slate-500">Parent / Guardian Link (Optional)</p>
                    <p className="mt-0.5 font-semibold text-[#0F1E36]">
                      {acceptedLink
                        ? acceptedLink.parentName
                        : pendingRequests.length > 0
                        ? `Pending (${pendingRequests.length})`
                        : 'Not Linked — Independent'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab('parent-link')}
                      className="mt-1.5 text-royal-800 font-medium hover:underline cursor-pointer"
                    >
                      Open linking settings
                    </button>
                  </div>
                  <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                    <p className="text-[11px] text-slate-500">Tuition &amp; Sponsorship (Separate)</p>
                    <p className="mt-0.5 font-semibold text-[#0F1E36]">
                      {student.sponsorship?.type || 'Not Specified'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab('sponsorship')}
                      className="mt-1.5 text-royal-800 font-medium hover:underline cursor-pointer"
                    >
                      Manage sponsorship
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {studentSessions.length === 0 && hifzStats.records.length === 0 && studentAssessments.length === 0 ? (
              <EmptyState
                title="No learning records available yet"
                description="Your academic progress, scheduled classes, attendance, and assessments will appear here once your assigned tutor begins recording learning activities."
              />
            ) : (
              <div className="bg-white border border-slate-200 rounded-lg p-6">
                <MushafProgressBar pagesMemorized={hifzStats.totalPages} />
              </div>
            )}

            {studentAnnouncements.length === 0 && (
              <EmptyState
                title="No announcements yet"
                description="Official institutional notices relevant to your enrolled courses will appear here."
              />
            )}
          </div>
        )}

        {tab === 'timetable' && (
          <EmptyState
            title="No classes have been scheduled yet"
            description="Your weekly class timetable will appear here once your assigned tutor confirms your schedule."
          />
        )}

        {tab === 'hifz' && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-lg p-6">
              <MushafProgressBar pagesMemorized={hifzStats.totalPages} />
            </div>
            <EmptyState
              title="No memorisation records available"
              description="New memorisation (Hifz) is tracked strictly separately from revision (Muraja'ah) against the 604-page Mushaf. Records will appear here once lessons begin."
            />
          </div>
        )}

        {tab === 'murajaah' && (
          <EmptyState
            title="No revision records available"
            description="Your Muraja'ah (revision) history, correction counts, and quality ratings are kept separate from Hifz and will appear here once revision activities begin."
          />
        )}

        {tab === 'attendance' && (
          <EmptyState
            title="No attendance records available"
            description="Attendance logs recorded by your tutor (Present, Late, or Absent with remarks) will appear here once classes begin."
          />
        )}

        {tab === 'assessments' && (
          <EmptyState
            title="No assessment records available"
            description="Your evaluation scores, strengths, and tutor feedback will appear here after your first assessment."
          />
        )}

        {tab === 'reports' && (
          <EmptyState
            title="No progress reports available"
            description={
              studentReports.length === 0
                ? 'Weekly and monthly printable reports will appear here once prepared by your assigned tutor.'
                : ''
            }
          />
        )}

        {tab === 'notifications' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="font-serif text-3xl font-semibold text-[#0F1E36]">Notifications</h1>
                <p className="text-xs text-slate-600 mt-1">
                  Updates about classes, academic activity, and optional account linking requests.
                </p>
              </div>
              {unreadStudentNotifs > 0 && (
                <button
                  type="button"
                  onClick={() => markAllNotificationsRead('student')}
                  className="text-xs font-semibold text-royal-800 hover:underline cursor-pointer"
                >
                  Mark all as read
                </button>
              )}
            </div>
            {studentNotifications.length === 0 ? (
              <EmptyState
                title="No notifications yet"
                description="Account alerts, class reminders, and linking request updates will appear here."
              />
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white">
                {studentNotifications.map((item) => (
                  <div
                    key={item.id}
                    className={`p-4 flex items-start justify-between gap-4 ${
                      item.read ? 'bg-white' : 'bg-royal-50/50'
                    }`}
                  >
                    <div className="space-y-1 text-xs">
                      <p className="font-semibold text-[#0F1E36]">{item.title}</p>
                      <p className="text-slate-600 leading-relaxed">{item.message}</p>
                      <p className="text-[11px] font-mono text-slate-400">{item.timestamp}</p>
                    </div>
                    {!item.read && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(item.id)}
                        className="text-[11px] font-semibold text-royal-800 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* OPTIONAL PARENT / GUARDIAN ACCOUNT LINKING */}
        {tab === 'parent-link' && (
          <div className="space-y-6">
            <div className="pb-5 border-b border-slate-200">
              <p className="text-xs font-medium text-gold-700">Optional Feature</p>
              <h1 className="mt-1 font-serif text-3xl font-semibold text-[#0F1E36]">
                Link Parent / Guardian Account
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 max-w-3xl leading-relaxed">
                Your Student Portal works completely independently without any parent account. If you wish to allow a parent or guardian to view selected academic progress, share your unique linking code or send them a linking request below. Nothing is shared until the request is explicitly accepted.
              </p>
            </div>

            {linkFeedback && (
              <div
                className={`p-4 rounded-lg border text-xs flex items-start gap-2.5 ${
                  linkFeedback.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="leading-relaxed">{linkFeedback.message}</p>
                  {linkFeedback.ok && isPreview && (
                    <button
                      type="button"
                      onClick={() => navigateToSection('parent')}
                      className="font-semibold underline cursor-pointer"
                    >
                      Go to Parent / Guardian Portal to review request
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Unique Linking Code Card */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-royal-800" />
                  <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">
                    Your Unique Linking Code
                  </h2>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  A parent or guardian with an institute account can enter this code in the Parent / Guardian Portal to request access. Requests still require confirmation before any information becomes visible.
                </p>

                <div className="p-4 rounded-md bg-royal-50 border border-royal-100 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] text-slate-500">Linking Code</p>
                    <p className="font-mono text-lg font-bold text-royal-900 tracking-wide">
                      {student.linkingCode ?? 'Not assigned'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCode ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => regenerateStudentLinkingCode(student.id)}
                      className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                {isPreview && (
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Simulated Parent Preview email:{' '}
                    <span className="font-mono text-royal-800">{previewParent.email}</span>
                  </p>
                )}

                <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-500 leading-relaxed">
                  Financial sponsorship is managed separately under{' '}
                  <button
                    type="button"
                    onClick={() => setTab('sponsorship')}
                    className="text-royal-800 font-semibold hover:underline cursor-pointer"
                  >
                    Tuition &amp; Sponsorship
                  </button>
                  . Linking a guardian does not assume who pays tuition.
                </div>
              </div>

              {/* Active Link Status OR Send Request Form */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
                {acceptedLink ? (
                  <div className="space-y-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <UserCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                        <div>
                          <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">
                            Linked Parent / Guardian Account
                          </h2>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {acceptedLink.parentName} ({acceptedLink.relationship}) ·{' '}
                            <span className="font-mono">{acceptedLink.parentEmail}</span>
                          </p>
                          <p className="text-[11px] text-slate-400 mt-1">
                            Accepted on {acceptedLink.updatedAt}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmUnlinkOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 bg-rose-50 rounded-md hover:bg-rose-100 cursor-pointer whitespace-nowrap"
                      >
                        <Unlink className="w-3.5 h-3.5" />
                        Unlink
                      </button>
                    </div>

                    <div className="pt-4 border-t border-slate-200 space-y-3">
                      <h3 className="text-xs font-semibold text-[#0F1E36]">
                        Permitted Visibility for Linked Parent / Guardian
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        {(
                          [
                            ['viewProgress', 'Hifz & Muraja\'ah progress'],
                            ['viewAttendance', 'Attendance records'],
                            ['viewTimetable', 'Weekly class timetable'],
                            ['viewReports', 'Monthly & weekly reports'],
                            ['viewTuition', 'Tuition & sponsorship status'],
                          ] as [keyof ParentLinkPermissions, string][]
                        ).map(([key, label]) => (
                          <label
                            key={key}
                            className="flex items-center gap-2.5 p-2.5 rounded-md border border-slate-200 cursor-pointer hover:bg-slate-50"
                          >
                            <input
                              type="checkbox"
                              checked={acceptedLink.permissions[key]}
                              onChange={(e) =>
                                updateStudentLinkPermissions(acceptedLink.id, {
                                  ...acceptedLink.permissions,
                                  [key]: e.target.checked,
                                })
                              }
                              className="rounded border-slate-300 text-royal-800 focus:ring-royal-700"
                            />
                            <span className="text-slate-700">{label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSendLinkRequest} className="space-y-4">
                    <div>
                      <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">
                        Send Optional Linking Request
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Enter the parent or guardian&apos;s registered email address. The student account remains completely independent unless accepted.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <label className="block sm:col-span-2">
                        <span className="font-medium text-slate-700">Parent / Guardian Email *</span>
                        <input
                          type="email"
                          value={parentEmail}
                          onChange={(e) => setParentEmail(e.target.value)}
                          placeholder="parent@example.com"
                          className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="font-medium text-slate-700">Relationship</span>
                        <select
                          value={relationship}
                          onChange={(e) => setRelationship(e.target.value)}
                          className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                        >
                          <option value="Father">Father</option>
                          <option value="Mother">Mother</option>
                          <option value="Legal Guardian">Legal Guardian</option>
                          <option value="Spouse">Spouse</option>
                          <option value="Authorised Family Member">Authorised Family Member</option>
                        </select>
                      </label>
                    </div>

                    <div className="space-y-2 text-xs">
                      <p className="font-medium text-slate-700">Information Permitted After Acceptance</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(
                          [
                            ['viewProgress', 'Hifz & Muraja\'ah progress'],
                            ['viewAttendance', 'Attendance records'],
                            ['viewTimetable', 'Weekly class timetable'],
                            ['viewReports', 'Academic reports'],
                            ['viewTuition', 'Tuition & sponsorship status'],
                          ] as [keyof ParentLinkPermissions, string][]
                        ).map(([key, label]) => (
                          <label
                            key={key}
                            className="flex items-center gap-2 p-2 rounded-md border border-slate-200 cursor-pointer hover:bg-slate-50"
                          >
                            <input
                              type="checkbox"
                              checked={permissions[key]}
                              onChange={(e) =>
                                setPermissions((prev) => ({ ...prev, [key]: e.target.checked }))
                              }
                            />
                            <span className="text-slate-700">{label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={pendingRequests.length > 0}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Link2 className="w-4 h-4" />
                      Send Linking Request
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Pending Requests for This Student */}
            {pendingRequests.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="font-serif text-lg font-semibold text-[#0F1E36]">
                    Pending Linking Requests ({pendingRequests.length})
                  </h2>
                </div>
                <div className="divide-y divide-slate-200">
                  {pendingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs"
                    >
                      <div className="space-y-1">
                        <p className="font-semibold text-[#0F1E36]">
                          {req.initiator === 'parent'
                            ? `Incoming request from ${req.parentName}`
                            : `Outgoing request to ${req.parentEmail}`}
                        </p>
                        <p className="text-slate-600">
                          Relationship: {req.relationship} · Code: <span className="font-mono">{req.linkingCode}</span> · Status: <span className="font-semibold text-gold-700">{req.status}</span>
                        </p>
                        <p className="text-[11px] text-slate-400">Sent {req.createdAt}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {req.initiator === 'parent' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setLinkFeedback(respondToLinkRequest(req.id, 'Accepted'))}
                              className="px-3.5 py-1.5 bg-emerald-700 text-white rounded-md font-semibold hover:bg-emerald-800 cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => setLinkFeedback(respondToLinkRequest(req.id, 'Rejected'))}
                              className="px-3.5 py-1.5 bg-white border border-rose-300 text-rose-700 rounded-md font-semibold hover:bg-rose-50 cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <>
                            {isPreview && (
                              <button
                                type="button"
                                onClick={() => enterPreviewMode('parent')}
                                className="px-3.5 py-1.5 bg-royal-800 text-white rounded-md font-semibold hover:bg-royal-900 cursor-pointer"
                              >
                                Review as Parent
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setLinkFeedback(cancelLinkRequest(req.id))}
                              className="px-3.5 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-md font-medium hover:bg-slate-50 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* History */}
            {historyRequests.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="font-serif text-lg font-semibold text-[#0F1E36]">
                    Past Linking Activity
                  </h2>
                </div>
                <div className="divide-y divide-slate-200 text-xs">
                  {historyRequests.map((req) => (
                    <div key={req.id} className="px-6 py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-slate-800">
                          {req.parentEmail} ({req.relationship})
                        </p>
                        <p className="text-[11px] text-slate-400">Updated {req.updatedAt}</p>
                      </div>
                      <span
                        className={`font-semibold ${
                          req.status === 'Rejected' ? 'text-rose-700' : 'text-slate-600'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SEPARATE OPTIONAL TUITION & SPONSORSHIP SECTION */}
        {tab === 'sponsorship' && (
          <div className="space-y-6">
            <div className="pb-5 border-b border-slate-200">
              <p className="text-xs font-medium text-gold-700">Separate Financial Arrangement</p>
              <h1 className="mt-1 font-serif text-3xl font-semibold text-[#0F1E36]">
                Tuition &amp; Sponsorship
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 max-w-3xl leading-relaxed">
                Financial sponsorship is independent of Parent / Guardian account linking. A student may be self-funded, sponsored by a relative, supported by an organisation, or sponsored by a parent. Adding a sponsor here does not grant portal access.
              </p>
            </div>

            <form
              onSubmit={handleSaveSponsorship}
              className="bg-white border border-slate-200 rounded-lg p-6 space-y-5 max-w-3xl"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <label className="block sm:col-span-2">
                  <span className="font-medium text-slate-700">Sponsorship Arrangement Type</span>
                  <select
                    value={sponsorshipDraft.type}
                    onChange={(e) =>
                      setSponsorshipDraft((prev) => ({
                        ...prev,
                        type: e.target.value as SponsorshipType,
                      }))
                    }
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                  >
                    {SPONSORSHIP_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>

                {sponsorshipDraft.type !== 'Self-Funded' &&
                  sponsorshipDraft.type !== 'Not Specified' && (
                    <>
                      <label className="block">
                        <span className="font-medium text-slate-700">Sponsor / Organisation Name</span>
                        <input
                          type="text"
                          value={sponsorshipDraft.sponsorName ?? ''}
                          onChange={(e) =>
                            setSponsorshipDraft((prev) => ({ ...prev, sponsorName: e.target.value }))
                          }
                          placeholder="Full name or organisation"
                          className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                        />
                      </label>
                      <label className="block">
                        <span className="font-medium text-slate-700">Relationship / Sponsor Role</span>
                        <input
                          type="text"
                          value={sponsorshipDraft.sponsorRelationship ?? ''}
                          onChange={(e) =>
                            setSponsorshipDraft((prev) => ({
                              ...prev,
                              sponsorRelationship: e.target.value,
                            }))
                          }
                          placeholder="e.g., Uncle, Employer, Foundation"
                          className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                        />
                      </label>
                      <label className="block">
                        <span className="font-medium text-slate-700">Sponsor Email (Optional)</span>
                        <input
                          type="email"
                          value={sponsorshipDraft.sponsorEmail ?? ''}
                          onChange={(e) =>
                            setSponsorshipDraft((prev) => ({ ...prev, sponsorEmail: e.target.value }))
                          }
                          placeholder="sponsor@example.com"
                          className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                        />
                      </label>
                      <label className="block">
                        <span className="font-medium text-slate-700">Sponsor Phone (Optional)</span>
                        <input
                          type="tel"
                          value={sponsorshipDraft.sponsorPhone ?? ''}
                          onChange={(e) =>
                            setSponsorshipDraft((prev) => ({ ...prev, sponsorPhone: e.target.value }))
                          }
                          placeholder="+234..."
                          className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                        />
                      </label>
                    </>
                  )}

                <label className="block sm:col-span-2">
                  <span className="font-medium text-slate-700">Notes (Optional)</span>
                  <textarea
                    rows={2}
                    value={sponsorshipDraft.notes ?? ''}
                    onChange={(e) =>
                      setSponsorshipDraft((prev) => ({ ...prev, notes: e.target.value }))
                    }
                    placeholder="Optional billing or scholarship note"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-200">
                <p className="text-[11px] text-slate-500">
                  Saved in simulated frontend state only — does not grant Parent / Guardian account access.
                </p>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 cursor-pointer"
                >
                  Save Sponsorship Arrangement
                </button>
              </div>
            </form>

            <EmptyState
              title="No tuition or payment invoices recorded yet"
              description="Once enrolment is confirmed and billing records are published, receipts and payment history will appear here."
            />
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmUnlinkOpen}
        title="Unlink Parent / Guardian Account?"
        description="Removing this link immediately stops the parent account from viewing your progress. Your own Student Portal, courses, and records remain completely unaffected."
        confirmLabel="Unlink Account"
        danger
        onCancel={() => setConfirmUnlinkOpen(false)}
        onConfirm={() => {
          if (acceptedLink) {
            setLinkFeedback(unlinkParentStudent(student.id, acceptedLink.parentId));
          }
          setConfirmUnlinkOpen(false);
        }}
      />
    </PortalLayout>
  );
}
