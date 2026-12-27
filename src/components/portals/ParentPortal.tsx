import { useMemo, useState } from 'react';
import {
  Award,
  BookMarked,
  CalendarDays,
  CheckSquare,
  CreditCard,
  FileText,
  Info,
  LayoutDashboard,
  Link2,
  Megaphone,
  RefreshCcw,
  Unlink,
  UserPlus,
  Users,
} from 'lucide-react';
import { TOTAL_MUSHAF_PAGES } from '../../data/surahs';
import { COURSES } from '../../data/mockData';
import {
  computeAttendanceStats,
  computeStudentHifzStats,
  computeStudentMurajaahStats,
  useInstitute,
} from '../../context/InstituteContext';
import { ParentProfile } from '../../types';
import { PortalLayout, PortalNavItem } from './PortalLayout';
import { PortalLoginView } from '../common/PortalLoginView';
import { MushafProgressBar } from '../common/MushafProgress';
import { ConfirmDialog, EmptyState, StatCard } from '../common/UiPrimitives';
import type { PortalAuthenticatedUser } from '../../types/academic';
import { LiveParentPortalView } from './PortalLiveTimetableView';

type ParentTab =
  | 'overview'
  | 'requests'
  | 'hifz'
  | 'murajaah'
  | 'attendance'
  | 'timetable'
  | 'assessments'
  | 'reports'
  | 'payments'
  | 'announcements';

/**
 * Parent / Guardian Portal entry point.
 * Displays a clean login screen by default until live authentication is enabled.
 * Includes an explicit opt-in simulated preview mode to demonstrate optional student-parent
 * linking, Accept/Reject request workflows, and multi-student monitoring.
 */
export function ParentPortal() {
  const {
    authenticatedAccount,
    parents,
    previewMode,
    previewParent,
    enterPreviewMode,
    navigateToPublicPage,
    navigateToSection,
  } = useInstitute();

  const authenticatedParent = useMemo(() => {
    if (!authenticatedAccount || authenticatedAccount.role !== 'parent') return null;
    return parents.find((p) => p.id === authenticatedAccount.profileId) ?? null;
  }, [authenticatedAccount, parents]);

  const [liveSession, setLiveSession] = useState<{
    token: string;
    user: PortalAuthenticatedUser;
  } | null>(null);

  const parent = authenticatedParent ?? (previewMode ? previewParent : null);

  if (liveSession) {
    return (
      <LiveParentPortalView
        token={liveSession.token}
        user={liveSession.user}
        onLogout={() => setLiveSession(null)}
      />
    );
  }

  if (!parent) {
    return (
      <PortalLoginView
        roleLabel="Parent / Guardian Portal"
        heading="Parent & Guardian Sign In"
        subtitle="View progress only for students whose optional account linking request has been accepted. One parent account may monitor multiple linked students."
        identifierLabel="Email Address or Username"
        identifierPlaceholder="Enter your registered email or username"
        identifierHint="Students are never auto-assigned to a parent account — every link requires explicit confirmation."
        instructions={[
          'One parent account may be linked to multiple enrolled students where applicable.',
          'You will only see students who have an accepted linking request with your account.',
          'Financial sponsorship is tracked separately from Parent / Guardian portal access.',
        ]}
        primaryLinkLabel="Submit a Student Admission Application"
        onPrimaryLink={() => navigateToPublicPage('admission')}
        onBackHome={() => navigateToPublicPage('home')}
        onSwitchRole={[
          { label: 'Student Portal', onClick: () => navigateToSection('student') },
          { label: 'Apply as a Tutor', onClick: () => navigateToSection('tutor') },
        ]}
        previewActionLabel="Open Simulated Preview"
        previewActionNote="Preview the Parent / Guardian Portal with zero pre-linked students, accept or reject incoming linking requests, and test multi-student access."
        onPreviewAction={() => enterPreviewMode('parent')}
        accountCategory="parents"
        onAuthenticated={setLiveSession}
      />
    );
  }

  return <ParentDashboard parent={parent} isPreview={!authenticatedParent && previewMode} />;
}

/**
 * Connected Parent / Guardian Dashboard.
 * Strictly scopes all student views to accepted link requests only.
 */
function ParentDashboard({
  parent,
  isPreview,
}: {
  parent: ParentProfile;
  isPreview: boolean;
}) {
  const {
    getAcceptedLinkedStudents,
    linkRequests,
    previewStudents,
    createParentLinkRequestByCode,
    respondToLinkRequest,
    cancelLinkRequest,
    unlinkParentStudent,
    hifzRecords,
    murajaahRecords,
    attendanceRecords,
    announcements,
    enterPreviewMode,
    exitPreviewToLogin,
    resetPreviewLinking,
  } = useInstitute();

  const [tab, setTab] = useState<ParentTab>('overview');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [linkingCodeInput, setLinkingCodeInput] = useState('');
  const [relationshipInput, setRelationshipInput] = useState('Father');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [unlinkTargetId, setUnlinkTargetId] = useState<string | null>(null);

  const linkedStudents = getAcceptedLinkedStudents(parent.id);
  const allParentRequests = linkRequests.filter((r) => r.parentId === parent.id);
  const pendingRequests = allParentRequests.filter((r) => r.status === 'Pending');
  const incomingPending = pendingRequests.filter((r) => r.initiator === 'student');
  const historyRequests = allParentRequests.filter(
    (r) => r.status === 'Rejected' || r.status === 'Unlinked'
  );

  const activeStudent =
    linkedStudents.find((s) => s.id === selectedStudentId) ?? linkedStudents[0] ?? null;

  const activeLink = activeStudent
    ? allParentRequests.find(
        (r) => r.studentId === activeStudent.id && r.status === 'Accepted'
      ) ?? null
    : null;

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'Family Overview', icon: LayoutDashboard },
    { id: 'requests', label: 'Linking Requests', icon: Link2, badge: pendingRequests.length },
    { id: 'hifz', label: 'Hifz Progress', icon: BookMarked },
    { id: 'murajaah', label: "Muraja'ah Progress", icon: RefreshCcw },
    { id: 'attendance', label: 'Attendance', icon: CheckSquare },
    { id: 'timetable', label: 'Timetable', icon: CalendarDays },
    { id: 'assessments', label: 'Assessments & Notes', icon: Award },
    { id: 'reports', label: 'Monthly Reports', icon: FileText },
    { id: 'payments', label: 'Tuition & Sponsorship', icon: CreditCard },
    { id: 'announcements', label: 'Announcements', icon: Megaphone },
  ];

  const handleRequestByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createParentLinkRequestByCode({
      parentId: parent.id,
      linkingCode: linkingCodeInput,
      relationship: relationshipInput,
    });
    setFeedback(res);
    if (res.ok) setLinkingCodeInput('');
  };

  const parentAnnouncements = announcements.filter((a) => a.audience.includes('parent'));
  const unlinkTarget = linkedStudents.find((s) => s.id === unlinkTargetId) ?? null;

  const headerControls =
    linkedStudents.length > 0 ? (
      <select
        aria-label="Select linked student"
        value={activeStudent?.id ?? ''}
        onChange={(e) => setSelectedStudentId(e.target.value)}
        className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-royal-700/20"
      >
        {linkedStudents.map((s) => (
          <option key={s.id} value={s.id}>
            {s.fullName} ({s.studentCode})
          </option>
        ))}
      </select>
    ) : undefined;

  const renderNoLinkedState = () => (
    <EmptyState
      title="No linked student accounts found yet"
      description="Only students whose optional linking request has been accepted appear in your Parent / Guardian Dashboard. Send a request using a student's unique linking code, or accept an incoming request under Linking Requests."
      actionLabel={
        pendingRequests.length > 0
          ? `Review ${pendingRequests.length} Pending Request${pendingRequests.length > 1 ? 's' : ''}`
          : 'Open Linking Requests'
      }
      onAction={() => setTab('requests')}
    />
  );

  const renderPermissionBlocked = (label: string) => (
    <EmptyState
      title={`${label} not shared`}
      description="The student account holder has not enabled parent/guardian visibility for this section in their linking permissions."
    />
  );

  const hifzStats = activeStudent
    ? computeStudentHifzStats(hifzRecords, activeStudent.id)
    : null;
  const murajaahStats = activeStudent
    ? computeStudentMurajaahStats(murajaahRecords, activeStudent.id)
    : null;
  const attStats = activeStudent
    ? computeAttendanceStats(attendanceRecords, activeStudent.id)
    : null;

  return (
    <PortalLayout
      role="parent"
      roleTitle="Parent / Guardian Portal"
      userName={parent.fullName}
      userSubtitle={
        linkedStudents.length > 0
          ? `${linkedStudents.length} Linked Student${linkedStudents.length > 1 ? 's' : ''}`
          : 'No Linked Students'
      }
      navItems={navItems}
      activeTab={tab}
      onSelectTab={(id) => setTab(id as ParentTab)}
      headerControls={headerControls}
    >
      <div className="space-y-6">
        {isPreview && (
          <div className="p-3.5 rounded-lg bg-gold-50 border border-gold-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs text-royal-950">
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 text-gold-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <span className="font-semibold">Simulated Frontend Preview:</span> Parent account starts with <span className="font-semibold">0 linked students</span>. Switch to the Student Preview to initiate a linking request, or enter a preview linking code under <span className="font-semibold">Linking Requests</span>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => enterPreviewMode('student')}
                className="px-3 py-1.5 bg-royal-800 text-white rounded-md font-medium hover:bg-royal-900 cursor-pointer whitespace-nowrap"
              >
                Open Student Preview
              </button>
              <button
                type="button"
                onClick={resetPreviewLinking}
                className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-md font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Reset Demo Links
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

        {/* FAMILY OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="pb-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-gold-700">Parent / Guardian Account</p>
                <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#0F1E36]">
                  Assalamu &apos;Alaikum, {parent.fullName}
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Access is restricted to students whose optional linking request has been accepted.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('requests')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 cursor-pointer whitespace-nowrap self-start sm:self-auto"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Linking Requests
                {pendingRequests.length > 0 && ` (${pendingRequests.length})`}
              </button>
            </div>

            {incomingPending.length > 0 && (
              <div className="p-4 rounded-lg bg-royal-50 border border-royal-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-royal-900">
                <p className="font-medium">
                  You have {incomingPending.length} pending student linking request
                  {incomingPending.length > 1 ? 's' : ''} awaiting your acceptance or rejection.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('requests')}
                  className="font-semibold underline cursor-pointer whitespace-nowrap self-start sm:self-auto"
                >
                  Review Now
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard
                label="Linked Students"
                value={String(linkedStudents.length)}
                subtext="Only accepted links appear here"
                accent="royal"
              />
              <StatCard
                label="Pending Requests"
                value={String(pendingRequests.length)}
                subtext="Awaiting confirmation"
                accent="gold"
              />
              <StatCard
                label="Guardian Relationship"
                value={parent.relationship}
                subtext="Separate from financial sponsorship"
              />
            </div>

            {linkedStudents.length === 0 ? (
              renderNoLinkedState()
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-2xl font-semibold text-[#0F1E36] flex items-center gap-2">
                    <Users className="w-5 h-5 text-royal-800" />
                    Linked Student Accounts ({linkedStudents.length})
                  </h2>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {linkedStudents.map((stu) => {
                    const link = allParentRequests.find(
                      (r) => r.studentId === stu.id && r.status === 'Accepted'
                    );
                    const courseTitles = stu.enrolledCourseIds
                      .map((id) => COURSES.find((c) => c.id === id)?.shortTitle ?? id)
                      .join(', ');
                    const isSelected = activeStudent?.id === stu.id;
                    return (
                      <div
                        key={stu.id}
                        className={`bg-white border rounded-lg p-5 space-y-4 transition-colors ${
                          isSelected ? 'border-royal-800 ring-1 ring-royal-800/15' : 'border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-mono text-xs text-royal-800 font-semibold">
                              {stu.studentCode}
                            </p>
                            <h3 className="font-serif text-xl font-semibold text-[#0F1E36] mt-0.5">
                              {stu.fullName}
                            </h3>
                            <p className="text-xs text-slate-600 mt-0.5">
                              Relationship: {link?.relationship ?? 'Linked Guardian'} · Courses: {courseTitles || 'None yet'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setUnlinkTargetId(stu.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-rose-700 border border-rose-200 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer whitespace-nowrap"
                          >
                            <Unlink className="w-3 h-3" />
                            Unlink
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs">
                          <div>
                            <p className="text-[11px] text-slate-500">Assigned Tutor</p>
                            <p className="font-medium text-slate-800">
                              {stu.assignedTutorName ?? 'Not yet assigned'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-500">Tuition Arrangement</p>
                            <p className="font-medium text-slate-800">
                              {link?.permissions.viewTuition
                                ? stu.sponsorship?.type || 'Not Specified'
                                : 'Private / Not shared'}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStudentId(stu.id);
                              setTab('hifz');
                            }}
                            className="px-3 py-1.5 text-xs font-medium bg-royal-50 text-royal-900 rounded hover:bg-royal-100 cursor-pointer"
                          >
                            View Hifz
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStudentId(stu.id);
                              setTab('murajaah');
                            }}
                            className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-800 rounded hover:bg-slate-200 cursor-pointer"
                          >
                            View Muraja&apos;ah
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStudentId(stu.id);
                              setTab('attendance');
                            }}
                            className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-800 rounded hover:bg-slate-200 cursor-pointer"
                          >
                            Attendance
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* LINKING REQUESTS & ACCEPT / REJECT */}
        {tab === 'requests' && (
          <div className="space-y-6">
            <div className="pb-5 border-b border-slate-200">
              <p className="text-xs font-medium text-gold-700">Account Linking</p>
              <h1 className="mt-1 font-serif text-3xl font-semibold text-[#0F1E36]">
                Manage Student Linking Requests
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 max-w-3xl leading-relaxed">
                Accept or reject incoming requests from student accounts, or initiate a request using a student&apos;s unique linking code. One parent account may link to multiple students once each request is accepted.
              </p>
            </div>

            {feedback && (
              <div
                className={`p-4 rounded-lg border text-xs flex items-start gap-2.5 ${
                  feedback.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{feedback.message}</p>
              </div>
            )}

            {/* Incoming / Pending Requests */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">
                  Pending Requests ({pendingRequests.length})
                </h2>
              </div>
              {pendingRequests.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No pending linking requests right now. Send one using a student&apos;s linking code below, or switch to the Student Preview to initiate a request.
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {pendingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs"
                    >
                      <div className="space-y-1">
                        <p className="font-semibold text-sm text-[#0F1E36]">
                          {req.studentName}{' '}
                          <span className="font-mono text-xs text-royal-800 font-medium">
                            ({req.studentCode})
                          </span>
                        </p>
                        <p className="text-slate-600">
                          {req.initiator === 'student'
                            ? `Initiated by student · Relationship: ${req.relationship}`
                            : `Initiated by parent · Relationship: ${req.relationship}`}
                          <span className="mx-2 text-slate-300">·</span>
                          Code: <span className="font-mono">{req.linkingCode}</span>
                        </p>
                        <p className="text-[11px] text-slate-400">Requested {req.createdAt}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setFeedback(respondToLinkRequest(req.id, 'Accepted'))}
                          className="px-4 py-2 bg-emerald-700 text-white rounded-md font-semibold hover:bg-emerald-800 cursor-pointer"
                        >
                          Accept Link
                        </button>
                        <button
                          type="button"
                          onClick={() => setFeedback(respondToLinkRequest(req.id, 'Rejected'))}
                          className="px-4 py-2 bg-white border border-rose-300 text-rose-700 rounded-md font-semibold hover:bg-rose-50 cursor-pointer"
                        >
                          Reject
                        </button>
                        {req.initiator === 'parent' && (
                          <button
                            type="button"
                            onClick={() => setFeedback(cancelLinkRequest(req.id))}
                            className="px-3 py-2 bg-white border border-slate-300 text-slate-600 rounded-md font-medium hover:bg-slate-50 cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Request Link Using Student Linking Code */}
            <form
              onSubmit={handleRequestByCode}
              className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 max-w-2xl"
            >
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">
                  Link a Student by Unique Code
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Enter the linking code shown inside the student&apos;s portal. In simulated preview mode, you may test linking one or both independent students to demonstrate multi-child monitoring.
                </p>
              </div>
              {isPreview && (
                <div className="p-3 rounded-md bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                  <p className="font-semibold text-slate-700">Available Simulated Linking Codes:</p>
                  {previewStudents.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-3">
                      <span>
                        {s.fullName} ({s.studentCode})
                      </span>
                      <button
                        type="button"
                        onClick={() => setLinkingCodeInput(s.linkingCode ?? '')}
                        className="font-mono font-semibold text-royal-800 hover:underline cursor-pointer"
                      >
                        {s.linkingCode}
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <label className="block">
                  <span className="font-medium text-slate-700">Student Linking Code *</span>
                  <input
                    type="text"
                    value={linkingCodeInput}
                    onChange={(e) => setLinkingCodeInput(e.target.value)}
                    placeholder="e.g., QA-4829-PRV"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">Relationship</span>
                  <select
                    value={relationshipInput}
                    onChange={(e) => setRelationshipInput(e.target.value)}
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
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                Create Linking Request
              </button>
            </form>

            {/* Request History */}
            {historyRequests.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="font-serif text-lg font-semibold text-[#0F1E36]">
                    Rejected &amp; Unlinked History
                  </h2>
                </div>
                <div className="divide-y divide-slate-200 text-xs">
                  {historyRequests.map((req) => (
                    <div key={req.id} className="px-6 py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-slate-800">
                          {req.studentName} ({req.studentCode})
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

        {/* LINKED STUDENT ACADEMIC VIEWS */}
        {tab === 'hifz' &&
          (!activeStudent
            ? renderNoLinkedState()
            : activeLink && !activeLink.permissions.viewProgress
            ? renderPermissionBlocked('Hifz progress')
            : (
                <div className="space-y-6">
                  <div className="bg-white border border-slate-200 rounded-lg p-6">
                    <p className="text-xs text-slate-500 mb-3">
                      Viewing: <span className="font-semibold text-[#0F1E36]">{activeStudent.fullName}</span> ({activeStudent.studentCode})
                    </p>
                    <MushafProgressBar pagesMemorized={hifzStats?.totalPages ?? 0} />
                  </div>
                  <EmptyState
                    title="No Hifz records available yet"
                    description={`New memorisation against the ${TOTAL_MUSHAF_PAGES}-page Mushaf is tracked separately from Muraja'ah and will appear here once recorded by an assigned tutor.`}
                  />
                </div>
              ))}

        {tab === 'murajaah' &&
          (!activeStudent
            ? renderNoLinkedState()
            : activeLink && !activeLink.permissions.viewProgress
            ? renderPermissionBlocked("Muraja'ah progress")
            : (
                <EmptyState
                  title="No Muraja'ah records available yet"
                  description={`Revision sessions for ${activeStudent.fullName} are tracked separately from new memorisation and will appear here once lessons begin.`}
                />
              ))}

        {tab === 'attendance' &&
          (!activeStudent
            ? renderNoLinkedState()
            : activeLink && !activeLink.permissions.viewAttendance
            ? renderPermissionBlocked('Attendance records')
            : (
                <div className="space-y-4">
                  <StatCard
                    label={`Attendance Rate — ${activeStudent.fullName}`}
                    value={attStats && attStats.total > 0 ? `${attStats.rate}%` : '—'}
                    subtext="No attendance records recorded yet"
                  />
                  <EmptyState
                    title="No attendance records available"
                    description="Present, Late, and Absent logs recorded by the tutor will appear here."
                  />
                </div>
              ))}

        {tab === 'timetable' &&
          (!activeStudent
            ? renderNoLinkedState()
            : activeLink && !activeLink.permissions.viewTimetable
            ? renderPermissionBlocked('Timetable')
            : (
                <EmptyState
                  title="No classes scheduled yet"
                  description={`Weekly class schedules for ${activeStudent.fullName} will appear here once confirmed.`}
                />
              ))}

        {tab === 'assessments' &&
          (!activeStudent
            ? renderNoLinkedState()
            : activeLink && !activeLink.permissions.viewProgress
            ? renderPermissionBlocked('Assessments & tutor remarks')
            : (
                <EmptyState
                  title="No assessment records available"
                  description={`Assessment evaluations and written tutor comments for ${activeStudent.fullName} will appear here once published.`}
                />
              ))}

        {tab === 'reports' &&
          (!activeStudent
            ? renderNoLinkedState()
            : activeLink && !activeLink.permissions.viewReports
            ? renderPermissionBlocked('Monthly reports')
            : (
                <EmptyState
                  title="No monthly reports available"
                  description={`Printable weekly and monthly reports for ${activeStudent.fullName} will appear here once issued.`}
                />
              ))}

        {tab === 'payments' &&
          (!activeStudent
            ? renderNoLinkedState()
            : activeLink && !activeLink.permissions.viewTuition
            ? renderPermissionBlocked('Tuition & sponsorship records')
            : (
                <div className="space-y-6">
                  <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
                    <p className="text-xs font-medium text-gold-700">Separate from Guardian Linking</p>
                    <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">
                      Tuition &amp; Sponsorship — {activeStudent.fullName}
                    </h2>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
                      <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                        <dt className="text-slate-500">Declared Arrangement</dt>
                        <dd className="mt-1 font-semibold text-[#0F1E36]">
                          {activeStudent.sponsorship?.type || 'Not Specified'}
                        </dd>
                      </div>
                      <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                        <dt className="text-slate-500">Named Sponsor / Organisation</dt>
                        <dd className="mt-1 font-semibold text-[#0F1E36]">
                          {activeStudent.sponsorship?.sponsorName || 'Not specified'}
                        </dd>
                      </div>
                    </dl>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Being linked as a Parent / Guardian does not automatically imply financial responsibility, and sponsors do not receive portal access unless linked separately.
                    </p>
                  </div>
                  <EmptyState
                    title="No payment records available"
                    description="Tuition invoices and verified receipts will appear here once enrolment and billing are active."
                  />
                </div>
              ))}

        {tab === 'announcements' &&
          (parentAnnouncements.length === 0 ? (
            <EmptyState
              title="No announcements yet"
              description="Institutional updates relevant to linked families will appear here."
            />
          ) : null)}
      </div>

      <ConfirmDialog
        open={Boolean(unlinkTarget)}
        title="Unlink Student Account?"
        description={
          unlinkTarget
            ? `Remove ${unlinkTarget.fullName} (${unlinkTarget.studentCode}) from this Parent / Guardian Dashboard? The student's own account remains unaffected and fully independent.`
            : ''
        }
        confirmLabel="Unlink Student"
        danger
        onCancel={() => setUnlinkTargetId(null)}
        onConfirm={() => {
          if (unlinkTarget) {
            setFeedback(unlinkParentStudent(unlinkTarget.id, parent.id));
            if (selectedStudentId === unlinkTarget.id) setSelectedStudentId('');
          }
          setUnlinkTargetId(null);
        }}
      />
    </PortalLayout>
  );
}
