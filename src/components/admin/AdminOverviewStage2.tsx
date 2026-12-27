import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  ClipboardList,
  Globe,
  Info,
  Mail,
  ShieldCheck,
  Users,
  UsersRound,
  UserCog,
  BarChart3,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { AccountsSummary, ManagedStudentRecord } from '../../types/accounts';
import { AdmissionsSummary } from '../../types/admissions';
import { fetchAccountsSummary, fetchStudents } from '../../utils/accountsApi';
import { fetchAdmissionsSummary } from '../../utils/admissionsApi';
import { AdminModuleKey } from './adminRoutes';

interface AdminOverviewStage2Props {
  onSelectModule: (key: AdminModuleKey) => void;
}

const formatIsoShort = (iso?: string): string => {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export function AdminOverviewStage2({ onSelectModule }: AdminOverviewStage2Props) {
  const { publishedContent, adminSession, adminAuthToken, revisions } = useCms();

  const [summary, setSummary] = useState<AccountsSummary | null>(null);
  const [admissionsSummary, setAdmissionsSummary] = useState<AdmissionsSummary | null>(null);
  const [managedStudents, setManagedStudents] = useState<ManagedStudentRecord[]>([]);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!adminAuthToken) return;
    (async () => {
      const [sumRes, stuRes, admRes] = await Promise.all([
        fetchAccountsSummary(adminAuthToken),
        fetchStudents(adminAuthToken),
        fetchAdmissionsSummary(adminAuthToken),
      ]);
      if (!active) return;
      if (sumRes.ok) {
        setSummary(sumRes.summary);
        setSummaryError(null);
      } else {
        setSummaryError(sumRes.error || 'Could not load live account counts.');
      }
      if (stuRes.ok) {
        setManagedStudents(stuRes.items);
      }
      if (admRes.ok && admRes.summary) {
        setAdmissionsSummary(admRes.summary);
      }
    })();
    return () => {
      active = false;
    };
  }, [adminAuthToken]);

  const courses = publishedContent.courses.items;
  const activeCoursesCount = useMemo(
    () => courses.filter((c) => c.availability === 'Open').length,
    [courses]
  );

  const nonArchivedStudents = useMemo(
    () => managedStudents.filter((s) => s.accountStatus !== 'Archived'),
    [managedStudents]
  );

  const totalStudents = summary?.totalStudents ?? 0;
  const activeStudentsCount = summary?.activeStudents ?? 0;
  const totalParents = summary?.totalParents ?? 0;
  const totalTutors = summary?.totalTutors ?? 0;

  // Real course categories for honest enrolment overview from persisted Stage 3 student records.
  const enrolmentByCategory = useMemo(() => {
    const map = new Map<string, { courses: number; enrolled: number }>();
    courses.forEach((course) => {
      const prev = map.get(course.category) ?? { courses: 0, enrolled: 0 };
      const enrolledInCourse = nonArchivedStudents.filter((s) =>
        s.selectedCourseIds.includes(course.id)
      ).length;
      map.set(course.category, {
        courses: prev.courses + 1,
        enrolled: prev.enrolled + enrolledInCourse,
      });
    });
    return Array.from(map.entries()).map(([category, counts]) => ({
      category,
      ...counts,
    }));
  }, [courses, nonArchivedStudents]);

  // Genuine recent administrative activity (current session + Stage 3 account audit logs + stored revisions).
  const recentActivities = useMemo(() => {
    const items: Array<{
      id: string;
      time: string;
      module: string;
      action: string;
      actor: string;
    }> = [];

    if (adminSession) {
      items.push({
        id: 'act-session-current',
        time: formatIsoShort(adminSession.signedInAt),
        module: 'Authentication',
        action: 'Verified administrator sign-in session started',
        actor: adminSession.displayName || adminSession.email,
      });
    }

    (summary?.recentAuditLogs ?? []).slice(0, 6).forEach((entry) => {
      const moduleLabel =
        entry.category === 'students'
          ? 'Students'
          : entry.category === 'parents'
          ? 'Parents'
          : entry.category === 'tutors'
          ? 'Tutors'
          : 'Links';
      items.push({
        id: entry.id,
        time: formatIsoShort(entry.timestamp),
        module: moduleLabel,
        action: `${entry.action} — ${entry.targetLabel}`,
        actor: entry.actor,
      });
    });

    revisions.slice(0, 3).forEach((rev) => {
      items.push({
        id: rev.id,
        time: rev.timestamp,
        module: rev.pageLabel,
        action: `${rev.action} — ${rev.summary}`,
        actor: rev.author,
      });
    });

    return items.slice(0, 7);
  }, [adminSession, summary, revisions]);

  // Summary cards are strictly static informational readouts (not clickable buttons).
  const summaryCards = [
    {
      label: 'Total Students',
      value: totalStudents,
      sourceNote: summary
        ? summary.archivedStudents > 0
          ? `Live persisted store · ${summary.archivedStudents} archived`
          : 'Live persisted account store'
        : summaryError
        ? 'Could not reach account store'
        : 'Loading persisted records...',
      icon: Users,
      accent: 'text-royal-900',
    },
    {
      label: 'Active Students',
      value: activeStudentsCount,
      sourceNote: summary
        ? 'Accounts with Active portal status'
        : 'Loading persisted records...',
      icon: Users,
      accent: 'text-royal-900',
    },
    {
      label: 'Total Parents/Guardians',
      value: totalParents,
      sourceNote: summary
        ? `${summary.authorisedLinks} authorised student link${summary.authorisedLinks === 1 ? '' : 's'}`
        : 'Loading persisted records...',
      icon: UsersRound,
      accent: 'text-[#0F1E36]',
    },
    {
      label: 'Total Tutors',
      value: totalTutors,
      sourceNote: summary
        ? `${summary.activeTutors} active faculty account${summary.activeTutors === 1 ? '' : 's'}`
        : 'Loading persisted records...',
      icon: UserCog,
      accent: 'text-[#0F1E36]',
    },
    {
      label: 'Pending Applications',
      value: admissionsSummary?.pending ?? 0,
      sourceNote: admissionsSummary
        ? `${admissionsSummary.total} total received · ${admissionsSummary.approved} approved`
        : 'Loading persisted applications...',
      icon: ClipboardList,
      accent: 'text-gold-700',
    },
    {
      label: 'Active Courses',
      value: activeCoursesCount,
      sourceNote: `Live from ${courses.length}-course catalogue`,
      icon: BookOpen,
      accent: 'text-emerald-800',
    },
  ];

  const quickAccessItems: Array<{
    key: AdminModuleKey;
    label: string;
    detail: string;
    icon: typeof ClipboardList;
  }> = [
    { key: 'students', label: 'Student Management', detail: `${totalStudents} managed account${totalStudents === 1 ? '' : 's'}`, icon: Users },
    { key: 'parents', label: 'Parent/Guardian Accounts', detail: `${totalParents} guardian account${totalParents === 1 ? '' : 's'}`, icon: UsersRound },
    { key: 'tutors', label: 'Tutor Management', detail: `${totalTutors} faculty account${totalTutors === 1 ? '' : 's'}`, icon: UserCog },
    { key: 'admissions', label: 'Admissions', detail: `${admissionsSummary?.pending ?? 0} pending review`, icon: ClipboardList },
    { key: 'courses', label: 'Courses and Programmes', detail: `${courses.length} official programmes`, icon: BookOpen },
    { key: 'timetables', label: 'Timetables and Classes', detail: 'Schedules & conflict checks', icon: CalendarClock },
    { key: 'cms', label: 'Website Content', detail: 'Public pages & media', icon: Globe },
    { key: 'reports', label: 'Reports and Analytics', detail: 'Enrolment, retention & trends', icon: BarChart3 },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Heading */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-royal-800">
            {publishedContent.global.fullName}
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#0F1E36] tracking-tight">
            Administrative Dashboard Overview
          </h1>
          <p className="text-xs text-slate-600">
            Signed in as <span className="font-medium text-[#0F1E36]">{adminSession?.displayName || 'Administrator'}</span>. Monitor institutional readiness and navigate across control modules.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 shrink-0">
          <ShieldCheck className="w-4 h-4" />
          <span>Protected Session Active</span>
        </div>
      </div>

      {/* Honest Data-Source Notice */}
      <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-royal-50/70 border border-royal-100 text-xs text-royal-900">
        <Info className="w-4 h-4 text-royal-800 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Live Data Notice:</strong> Student, parent/guardian, tutor, and admission application counts reflect persisted records saved on the server (<span className="font-mono text-[11px]">local file store</span> — no fabricated data).
        </p>
      </div>

      {/* 6 Summary Cards (non-clickable static KPI readouts) */}
      <section aria-label="Institutional summary metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white border border-slate-200/90 rounded-lg p-5 flex items-start justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <p className={`text-3xl font-semibold tracking-tight tabular-nums ${card.accent}`}>
                  {card.value}
                </p>
                <p className="text-[11px] text-slate-500 leading-relaxed">{card.sourceNote}</p>
              </div>
              <div className="w-9 h-9 rounded-md bg-slate-50 border border-slate-200/80 text-royal-800 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Main Content Split: Activity & Enrolment */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Administrative Activities */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0F1E36]">
                Recent Administrative Activities
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Current session verification and stored revision history
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectModule('audit-logs')}
              className="text-xs font-medium text-royal-800 hover:underline cursor-pointer whitespace-nowrap"
            >
              Audit Logs
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-5 font-semibold whitespace-nowrap">Timestamp</th>
                  <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Area</th>
                  <th className="py-2.5 px-4 font-semibold">Activity</th>
                  <th className="py-2.5 px-5 font-semibold whitespace-nowrap">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentActivities.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-5 text-center text-slate-500">
                      No administrative activity recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentActivities.map((act) => (
                    <tr key={act.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {act.time}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0F1E36] whitespace-nowrap">
                        {act.module}
                      </td>
                      <td className="py-3 px-4 text-slate-600 min-w-[200px]">{act.action}</td>
                      <td className="py-3 px-5 text-slate-600 whitespace-nowrap">{act.actor}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Student Enrolment Overview */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0F1E36]">
                Student Enrolment Overview
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Live distribution by official programme category
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectModule('reports')}
              className="text-xs font-medium text-royal-800 hover:underline cursor-pointer whitespace-nowrap"
            >
              Reports
            </button>
          </div>

          <div className="p-5 space-y-4 flex-1">
            {enrolmentByCategory.map((row) => {
              const pct =
                nonArchivedStudents.length > 0
                  ? Math.round((row.enrolled / nonArchivedStudents.length) * 100)
                  : 0;
              return (
                <div key={row.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-medium text-[#0F1E36]">{row.category}</span>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {row.enrolled} enrolled · {row.courses} {row.courses === 1 ? 'course' : 'courses'}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-royal-800 rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}

            <p className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 leading-relaxed">
              {nonArchivedStudents.length === 0
                ? 'Enrolment bars remain at 0% until student accounts with selected courses are created under Student Management.'
                : `Calculated from ${nonArchivedStudents.length} non-archived student account${nonArchivedStudents.length === 1 ? '' : 's'}.`}
            </p>
          </div>
        </section>
      </div>

      {/* Recently Received Admission Applications */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F1E36]">
              Recently Received Admission Applications
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Live persisted applications submitted through the Admissions portal
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectModule('admissions')}
            className="text-xs font-medium text-royal-800 hover:underline cursor-pointer whitespace-nowrap"
          >
            Open Admissions
          </button>
        </div>

        {!admissionsSummary || admissionsSummary.recent.length === 0 ? (
          <div className="p-8 text-center space-y-2.5">
            <div className="w-10 h-10 rounded-full bg-slate-50 border border-slate-200 text-slate-400 flex items-center justify-center mx-auto">
              <Mail className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-[#0F1E36]">
              No admission applications received yet
            </h3>
            <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
              New applications submitted through the public Admission form are saved directly to the admissions queue with unique reference numbers and will appear here immediately.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-5 font-semibold">Reference</th>
                  <th className="py-2.5 px-4 font-semibold">Applicant</th>
                  <th className="py-2.5 px-4 font-semibold">Courses</th>
                  <th className="py-2.5 px-4 font-semibold">Submitted</th>
                  <th className="py-2.5 px-5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {admissionsSummary.recent.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-mono text-[11px] font-medium text-royal-800 whitespace-nowrap">
                      {app.referenceCode}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0F1E36] whitespace-nowrap">
                      {app.fullName}
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-[220px] truncate">
                      {app.selectedCourseTitles.join(', ') || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {formatIsoShort(app.submittedAt)}
                    </td>
                    <td className="py-3 px-5 font-medium text-slate-700 whitespace-nowrap">
                      {app.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Quick Access */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[#0F1E36]">Quick Access</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Direct navigation to administrative modules inside this control centre
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {quickAccessItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectModule(item.key)}
                className="text-left bg-white border border-slate-200 rounded-lg p-4 hover:border-royal-700/50 hover:bg-royal-50/30 transition-colors cursor-pointer flex flex-col gap-3"
              >
                <div className="w-8 h-8 rounded-md bg-royal-50 text-royal-800 flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#0F1E36]">{item.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{item.detail}</p>
                </div>
                <span className="mt-auto inline-flex items-center gap-1 text-[11px] font-semibold text-royal-800">
                  Open section
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
