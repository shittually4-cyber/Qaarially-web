import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  GraduationCap,
  Info,
  Loader2,
  Printer,
  Search,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import { INSTITUTE_INFO } from '../../../data/mockData';
import { formatMoney } from '../../../types/finance';
import type { InstitutionalAnalyticsReport } from '../../../types/stage9';
import type {
  ExtendedAttendanceReportData,
  ExtendedStudentReportRow,
} from '../../../types/stage10And11';
import { downloadAnalyticsCsv, fetchAnalyticsReport } from '../../../utils/stage9Api';
import {
  fetchExtendedAdmissionsReport,
  fetchExtendedAttendanceReport,
  fetchExtendedIndicators,
  fetchExtendedStudentReports,
} from '../../../utils/stage10And11Api';
import { BrandMark } from '../../common/BrandMark';

type ReportTab =
  | 'overview'
  | 'students'
  | 'attendance'
  | 'hifz'
  | 'assessments'
  | 'admissions';

interface IndicatorsData {
  totalRegisteredStudents: number;
  activeStudents: number;
  inactiveStudents: number;
  totalTutors: number;
  totalParents: number;
  pendingAdmissions: number;
  activeCourses: number;
  totalAttendanceRecords: number;
  hifzTrackingConnected: boolean;
  assessmentsConnected: boolean;
  financeCurrency: string;
  confirmedRevenueCount: number;
}

interface AdmissionsReportItem {
  id: string;
  referenceCode: string;
  fullName: string;
  status: string;
  submittedAt: string;
  selectedCourseTitles: string[];
  classFormat: string;
  classMode: string;
  linkedStudentAccountId: string | null;
}

interface AdmissionsReportSummary {
  total: number;
  pending: number;
  underReview: number;
  awaitingInfo: number;
  approved: number;
  rejected: number;
  enrolledFromApproved: number;
}

const REPORT_TABS: Array<{ key: ReportTab; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'students', label: 'Student Reports' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'hifz', label: 'Hifz & Muraja’ah' },
  { key: 'assessments', label: 'Academic Performance' },
  { key: 'admissions', label: 'Admissions' },
];

export function ReportsAnalyticsView() {
  const { adminAuthToken, publishedContent } = useCms();
  const { showToast } = useInstitute();

  const [activeTab, setActiveTab] = useState<ReportTab>('overview');

  // Stage 9 Overview state
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [report, setReport] = useState<InstitutionalAnalyticsReport | null>(null);
  const [indicators, setIndicators] = useState<IndicatorsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Stage 10 Student Reports state
  const [studentSearch, setStudentSearch] = useState('');
  const [studentCourseId, setStudentCourseId] = useState('');
  const [studentTutorId, setStudentTutorId] = useState('');
  const [studentSessionId, setStudentSessionId] = useState('');
  const [studentSemesterId, setStudentSemesterId] = useState('');
  const [studentRows, setStudentRows] = useState<ExtendedStudentReportRow[]>([]);
  const [studentFilters, setStudentFilters] = useState<{
    courses: Array<{ id: string; title: string; code: string }>;
    tutors: Array<{ id: string; fullName: string; accountId: string }>;
    sessions: Array<{ id: string; name: string }>;
    semesters: Array<{ id: string; name: string }>;
  }>({ courses: [], tutors: [], sessions: [], semesters: [] });
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<ExtendedStudentReportRow | null>(null);

  // Stage 10 Attendance Report state
  const [attFrom, setAttFrom] = useState('');
  const [attTo, setAttTo] = useState('');
  const [attStudentId, setAttStudentId] = useState('');
  const [attTutorId, setAttTutorId] = useState('');
  const [attCourseId, setAttCourseId] = useState('');
  const [attClassId, setAttClassId] = useState('');
  const [attData, setAttData] = useState<ExtendedAttendanceReportData | null>(null);
  const [attLoading, setAttLoading] = useState(false);

  // Stage 10 Admissions Report state
  const [admFrom, setAdmFrom] = useState('');
  const [admTo, setAdmTo] = useState('');
  const [admStatus, setAdmStatus] = useState('');
  const [admCourse, setAdmCourse] = useState('');
  const [admClassMode, setAdmClassMode] = useState('');
  const [admSummary, setAdmSummary] = useState<AdmissionsReportSummary | null>(null);
  const [admItems, setAdmItems] = useState<AdmissionsReportItem[]>([]);
  const [admLoading, setAdmLoading] = useState(false);

  const loadReport = useCallback(async () => {
    if (!adminAuthToken) return;
    setLoading(true);
    const [res, indRes] = await Promise.all([
      fetchAnalyticsReport(adminAuthToken, { dateFrom, dateTo }),
      fetchExtendedIndicators(adminAuthToken),
    ]);
    if (res.ok && res.report) {
      setReport(res.report);
    } else {
      showToast(res.error || 'Could not load institutional reports.');
    }
    if (indRes.ok && indRes.indicators) {
      setIndicators(indRes.indicators);
    }
    setLoading(false);
  }, [adminAuthToken, dateFrom, dateTo, showToast]);

  const loadStudents = useCallback(async () => {
    if (!adminAuthToken) return;
    setStudentsLoading(true);
    const res = await fetchExtendedStudentReports(adminAuthToken, {
      search: studentSearch,
      courseId: studentCourseId,
      tutorId: studentTutorId,
      sessionId: studentSessionId,
      semesterId: studentSemesterId,
    });
    if (res.ok) {
      setStudentRows(res.students);
      if (res.filters) setStudentFilters(res.filters);
    } else {
      showToast('Could not load student reports.');
    }
    setStudentsLoading(false);
  }, [
    adminAuthToken,
    studentSearch,
    studentCourseId,
    studentTutorId,
    studentSessionId,
    studentSemesterId,
    showToast,
  ]);

  const loadAttendance = useCallback(async () => {
    if (!adminAuthToken) return;
    setAttLoading(true);
    const res = await fetchExtendedAttendanceReport(adminAuthToken, {
      dateFrom: attFrom,
      dateTo: attTo,
      studentId: attStudentId,
      tutorId: attTutorId,
      courseId: attCourseId,
      classId: attClassId,
    });
    if (res.ok && res.report) {
      setAttData(res.report);
    } else {
      showToast('Could not load attendance report.');
    }
    setAttLoading(false);
  }, [adminAuthToken, attFrom, attTo, attStudentId, attTutorId, attCourseId, attClassId, showToast]);

  const loadAdmissions = useCallback(async () => {
    if (!adminAuthToken) return;
    setAdmLoading(true);
    const res = await fetchExtendedAdmissionsReport(adminAuthToken, {
      dateFrom: admFrom,
      dateTo: admTo,
      status: admStatus,
      course: admCourse,
      classMode: admClassMode,
    });
    if (res.ok) {
      setAdmSummary(res.data.summary || null);
      setAdmItems(res.data.items || []);
    } else {
      showToast('Could not load admissions report.');
    }
    setAdmLoading(false);
  }, [adminAuthToken, admFrom, admTo, admStatus, admCourse, admClassMode, showToast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  useEffect(() => {
    if (activeTab === 'students') loadStudents();
  }, [activeTab, loadStudents]);

  useEffect(() => {
    if (activeTab === 'attendance') loadAttendance();
  }, [activeTab, loadAttendance]);

  useEffect(() => {
    if (activeTab === 'admissions') loadAdmissions();
  }, [activeTab, loadAdmissions]);

  const handleExport = async (section: 'courses' | 'tutors' | 'attendance') => {
    if (!adminAuthToken) return;
    setExporting(true);
    const res = await downloadAnalyticsCsv(adminAuthToken, section, { dateFrom, dateTo });
    setExporting(false);
    if (!res.ok) showToast(res.error || 'Export failed.');
    else showToast(`Exported ${section} CSV report.`);
  };

  const maxEnrolment = Math.max(
    1,
    ...(report?.courseDistribution.map((c) => c.totalEnrolments) || [1])
  );

  const instituteName = publishedContent.global.fullName || INSTITUTE_INFO.fullName;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-gold-700">Stage 10 · Institutional Intelligence</p>
          <h1 className="font-serif text-3xl font-semibold text-[#0F1E36] tracking-tight">
            Reports and Analytics
          </h1>
          <p className="text-xs text-slate-600">
            Live enrolment, inactive accounts, retention, admissions funnel, attendance accuracy, course distribution, and tutor workload calculated strictly from persisted records.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-royal-900 text-white text-xs font-semibold rounded-md hover:bg-royal-800 cursor-pointer shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
          Print / Save PDF
        </button>
      </div>

      {/* Section Tabs */}
      <div className="no-print flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200">
        {REPORT_TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-t-md whitespace-nowrap transition-colors cursor-pointer border-b-2 ${
                active
                  ? 'border-royal-900 text-royal-900 bg-white'
                  : 'border-transparent text-slate-600 hover:text-[#0F1E36] hover:bg-slate-100/70'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Filters & Export Controls */}
          <div className="no-print bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-end justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">From Date</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="px-2.5 py-2 border border-slate-300 rounded-md"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">To Date</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="px-2.5 py-2 border border-slate-300 rounded-md"
                />
              </div>
              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom('');
                    setDateTo('');
                  }}
                  className="py-2 text-royal-800 hover:underline font-medium cursor-pointer"
                >
                  Clear Dates
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExport('courses')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-md font-medium text-[#0F1E36] hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Courses CSV
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExport('attendance')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-md font-medium text-[#0F1E36] hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Attendance CSV
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExport('tutors')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-md font-medium text-[#0F1E36] hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Tutors CSV
              </button>
            </div>
          </div>

          {/* Honest live-data notice */}
          <div className="no-print flex items-start gap-2.5 p-3.5 rounded-lg bg-royal-50/70 border border-royal-100 text-xs text-royal-900">
            <Info className="w-4 h-4 text-royal-800 shrink-0 mt-0.5" />
            <p>
              All metrics below reflect real records stored across Admissions, Accounts, Academic Management, and Financial Management. Confirmed payments only are counted toward revenue. Zero fabricated figures are shown.
            </p>
          </div>

          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
              Compiling institutional analytics...
            </div>
          ) : !report ? (
            <div className="p-8 bg-white border border-slate-200 rounded-lg text-center text-xs text-slate-500">
              Unable to load report data.
            </div>
          ) : (
            <div className="space-y-6 print-sheet">
              {/* Print Header */}
              <div className="hidden print-only border-b-2 border-royal-900 pb-4 mb-4">
                <div className="flex items-center gap-3">
                  <BrandMark logoSrc={publishedContent.global.logoUrl || undefined} size={38} />
                  <div>
                    <h2 className="font-serif text-xl font-bold text-royal-900">{instituteName}</h2>
                    <p className="text-xs text-slate-600">
                      Institutional Reports &amp; Analytics · Generated{' '}
                      {new Date(report.generatedAt).toLocaleString('en-GB')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Core KPI Grid */}
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[
                  {
                    label: 'Active Students',
                    value: String(report.enrolmentSummary.activeStudents),
                    note: `${indicators?.inactiveStudents ?? Math.max(0, report.enrolmentSummary.totalStudents - report.enrolmentSummary.activeStudents)} inactive · ${report.enrolmentSummary.totalStudents} total · ${report.enrolmentSummary.totalParents} parents`,
                    icon: Users,
                    accent: 'text-royal-900',
                  },
                  {
                    label: 'Student Retention Rate',
                    value: `${report.enrolmentSummary.retentionRatePercent}%`,
                    note: `${report.enrolmentSummary.enrolledAcademicStudents} enrolled · ${report.enrolmentSummary.completedStudents} completed · ${report.enrolmentSummary.withdrawnStudents} withdrawn`,
                    icon: GraduationCap,
                    accent: 'text-emerald-800',
                  },
                  {
                    label: 'Attendance Rate',
                    value: `${report.attendanceSummary.attendanceRatePercent}%`,
                    note: `${report.attendanceSummary.present + report.attendanceSummary.late} present/late of ${report.attendanceSummary.total} logged`,
                    icon: CheckCircle2,
                    accent: 'text-royal-800',
                  },
                  {
                    label: 'Confirmed Revenue',
                    value: formatMoney(
                      report.financialSnapshot.totalConfirmedRevenue,
                      report.financialSnapshot.currency
                    ),
                    note: `Outstanding: ${formatMoney(
                      report.financialSnapshot.outstandingTotal,
                      report.financialSnapshot.currency
                    )} (${report.financialSnapshot.outstandingFeesCount})`,
                    icon: Wallet,
                    accent: 'text-gold-700',
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.label}
                      className="bg-white border border-slate-200 rounded-lg p-5 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs font-medium text-slate-500">{card.label}</p>
                        <p className={`text-2xl font-bold tracking-tight tabular-nums ${card.accent}`}>
                          {card.value}
                        </p>
                        <p className="text-[11px] text-slate-500 leading-relaxed">{card.note}</p>
                      </div>
                      <div className="w-9 h-9 rounded-md bg-slate-50 border border-slate-200 text-royal-800 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                  );
                })}
              </section>

              {/* Stage 10 Honest Data-Coverage Status Strip */}
              {indicators && (
                <section className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">Inactive / Non-Active Students</p>
                      <p className="text-xl font-bold text-[#0F1E36] tabular-nums mt-0.5">
                        {indicators.inactiveStudents}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Suspended, paused, or pending accounts excluded from active count.
                      </p>
                    </div>
                    <UserCheck className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
                    <p className="text-[11px] font-semibold text-gold-700">Hifz &amp; Muraja’ah Logs</p>
                    <p className="text-xs font-medium text-[#0F1E36]">
                      {indicators.hifzTrackingConnected ? 'Connected' : 'Not yet connected to live backend'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('hifz')}
                      className="text-[11px] text-royal-800 hover:underline font-medium cursor-pointer"
                    >
                      View separation policy
                    </button>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
                    <p className="text-[11px] font-semibold text-gold-700">Academic Assessments</p>
                    <p className="text-xs font-medium text-[#0F1E36]">
                      {indicators.assessmentsConnected ? 'Connected' : 'Not yet connected to live backend'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('assessments')}
                      className="text-[11px] text-royal-800 hover:underline font-medium cursor-pointer"
                    >
                      View scoring policy
                    </button>
                  </div>
                </section>
              )}

              {/* Admissions Funnel & Attendance Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
                <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                    <h2 className="font-semibold text-[#0F1E36]">Admissions Funnel</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('admissions')}
                      className="no-print text-[11px] text-royal-800 hover:underline font-medium cursor-pointer"
                    >
                      Detailed Report
                    </button>
                  </div>
                  <div className="p-5 grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {[
                      { label: 'Total Received', val: report.admissionsFunnel.total, color: 'text-[#0F1E36]' },
                      { label: 'Pending', val: report.admissionsFunnel.pending, color: 'text-gold-700' },
                      { label: 'Under Review', val: report.admissionsFunnel.underReview, color: 'text-royal-800' },
                      { label: 'Awaiting Info', val: report.admissionsFunnel.awaitingInfo, color: 'text-amber-800' },
                      { label: 'Approved', val: report.admissionsFunnel.approved, color: 'text-emerald-800' },
                      { label: 'Rejected', val: report.admissionsFunnel.rejected, color: 'text-rose-800' },
                    ].map((st) => (
                      <div key={st.label} className="p-3 rounded-md bg-slate-50 border border-slate-200/80">
                        <p className="text-[11px] text-slate-500">{st.label}</p>
                        <p className={`text-xl font-bold tabular-nums mt-0.5 ${st.color}`}>{st.val}</p>
                      </div>
                    ))}
                  </div>
                  <p className="px-5 pb-4 text-[11px] text-slate-500">
                    Approved applications converted to student accounts:{' '}
                    <strong className="text-[#0F1E36]">{report.admissionsFunnel.convertedToStudent}</strong>
                    {' · '}Approved does not mean enrolled until a Student account exists.
                  </p>
                </section>

                <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                    <h2 className="font-semibold text-[#0F1E36]">Attendance Trend Summary</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('attendance')}
                      className="no-print text-[11px] text-royal-800 hover:underline font-medium cursor-pointer"
                    >
                      Detailed Report
                    </button>
                  </div>
                  {report.attendanceSummary.monthlyTrend.length === 0 ? (
                    <p className="p-6 text-center text-slate-500">
                      No attendance records logged in the selected reporting period yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                          <tr>
                            <th className="py-2 px-4 font-semibold">Month</th>
                            <th className="py-2 px-3 font-semibold text-right">Present</th>
                            <th className="py-2 px-3 font-semibold text-right">Late</th>
                            <th className="py-2 px-3 font-semibold text-right">Excused</th>
                            <th className="py-2 px-3 font-semibold text-right">Absent</th>
                            <th className="py-2 px-4 font-semibold text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {report.attendanceSummary.monthlyTrend.map((m) => (
                            <tr key={m.month}>
                              <td className="py-2.5 px-4 font-mono text-[11px] text-[#0F1E36]">{m.month}</td>
                              <td className="py-2.5 px-3 text-right font-mono text-emerald-800">{m.present}</td>
                              <td className="py-2.5 px-3 text-right font-mono text-gold-700">{m.late}</td>
                              <td className="py-2.5 px-3 text-right font-mono text-slate-600">{m.excused}</td>
                              <td className="py-2.5 px-3 text-right font-mono text-rose-800">{m.absent}</td>
                              <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#0F1E36]">{m.total}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>

              {/* Course Distribution */}
              <section className="bg-white border border-slate-200 rounded-lg overflow-hidden text-xs">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-royal-800" />
                  <h2 className="font-semibold text-[#0F1E36]">
                    Course Distribution ({report.courseDistribution.length} Official Programmes)
                  </h2>
                </div>
                <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {report.courseDistribution.map((c) => {
                    const widthPct = Math.round((c.totalEnrolments / maxEnrolment) * 100);
                    return (
                      <div key={c.courseId} className="p-3.5 rounded-lg border border-slate-200/90 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0F1E36] truncate">{c.title}</p>
                            <p className="text-[11px] text-slate-500">
                              {c.code} · {c.category}
                            </p>
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-royal-900 shrink-0">
                            {c.activeEnrolments} active
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-royal-800 rounded-full transition-all"
                            style={{ width: `${c.totalEnrolments === 0 ? 0 : Math.max(8, widthPct)}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {c.totalEnrolments} total enrolment{c.totalEnrolments === 1 ? '' : 's'} · {c.classesCount} class{c.classesCount === 1 ? '' : 'es'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Tutor Session Completion */}
              <section className="bg-white border border-slate-200 rounded-lg overflow-hidden text-xs">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
                  <h2 className="font-semibold text-[#0F1E36]">
                    Tutor Session Completion &amp; Workload ({report.tutorMetrics.length})
                  </h2>
                </div>
                {report.tutorMetrics.length === 0 ? (
                  <p className="p-6 text-center text-slate-500">
                    No tutor accounts have been created yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2.5 px-5 font-semibold">Tutor</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Students</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Classes</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Completed / Total Slots</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Completion</th>
                          <th className="py-2.5 px-5 font-semibold text-right">Attendance Logged</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {report.tutorMetrics.map((t) => (
                          <tr key={t.tutorId}>
                            <td className="py-3 px-5">
                              <p className="font-semibold text-[#0F1E36]">{t.fullName}</p>
                              <p className="font-mono text-[10px] text-slate-500">{t.accountId}</p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono">{t.assignedStudents}</td>
                            <td className="py-3 px-4 text-right font-mono">{t.assignedClasses}</td>
                            <td className="py-3 px-4 text-right font-mono">
                              {t.completedSlots} / {t.totalTimetableSlots}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold text-royal-900">
                              {t.completionRatePercent}%
                            </td>
                            <td className="py-3 px-5 text-right font-mono">{t.attendanceMarked}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* STUDENT REPORTS TAB */}
      {activeTab === 'students' && (
        <div className="space-y-4 text-xs">
          <div className="no-print bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search student, ID, course..."
                className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <select
              value={studentCourseId}
              onChange={(e) => setStudentCourseId(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
            >
              <option value="">All Courses</option>
              {studentFilters.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <select
              value={studentTutorId}
              onChange={(e) => setStudentTutorId(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
            >
              <option value="">All Tutors</option>
              {studentFilters.tutors.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </select>
            <select
              value={studentSessionId}
              onChange={(e) => setStudentSessionId(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
            >
              <option value="">All Sessions</option>
              {studentFilters.sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={studentSemesterId}
              onChange={(e) => setStudentSemesterId(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
            >
              <option value="">All Semesters</option>
              {studentFilters.semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h2 className="font-semibold text-[#0F1E36]">
                Individual &amp; Group Student Reports ({studentRows.length})
              </h2>
              <span className="text-[11px] text-slate-500">Click any student to open a printable profile</span>
            </div>
            {studentsLoading ? (
              <div className="py-10 flex items-center justify-center gap-2 text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
                Loading student reports...
              </div>
            ) : studentRows.length === 0 ? (
              <p className="p-8 text-center text-slate-500">
                No registered students match the current filters.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-5 font-semibold">Student</th>
                      <th className="py-2.5 px-4 font-semibold">Account Status</th>
                      <th className="py-2.5 px-4 font-semibold">Assigned Tutor</th>
                      <th className="py-2.5 px-4 font-semibold">Courses</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Attendance</th>
                      <th className="py-2.5 px-5 font-semibold text-right">Report</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {studentRows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-5">
                          <p className="font-semibold text-[#0F1E36]">{row.fullName}</p>
                          <p className="font-mono text-[10px] text-slate-500">
                            {row.accountId} · Joined {row.registrationDate || '—'}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-[#0F1E36]">{row.accountStatus}</span>
                          <p className="text-[10px] text-slate-500">{row.academicStatus}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{row.assignedTutorName}</td>
                        <td className="py-3 px-4 text-slate-700 max-w-[220px] truncate">
                          {row.enrolledCourses.length > 0 ? row.enrolledCourses.join(', ') : 'None assigned'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {row.attendance.total > 0 ? `${row.attendance.attendancePercent}% (${row.attendance.total})` : '—'}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedStudent(row)}
                            className="inline-flex items-center gap-1 text-royal-800 hover:underline font-semibold cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ATTENDANCE TAB */}
      {activeTab === 'attendance' && (
        <div className="space-y-4 text-xs">
          <div className="no-print flex items-start gap-2.5 p-3.5 rounded-lg bg-royal-50/70 border border-royal-100 text-royal-900">
            <Info className="w-4 h-4 text-royal-800 shrink-0 mt-0.5" />
            <p>
              Cancelled classes and cancelled timetable slots are strictly excluded from absence calculations so attendance rates remain accurate.
            </p>
          </div>

          <div className="no-print bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <input
              type="date"
              value={attFrom}
              onChange={(e) => setAttFrom(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
              aria-label="From date"
            />
            <input
              type="date"
              value={attTo}
              onChange={(e) => setAttTo(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
              aria-label="To date"
            />
            <select
              value={attCourseId}
              onChange={(e) => setAttCourseId(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
            >
              <option value="">All Courses</option>
              {attData?.filters.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <select
              value={attClassId}
              onChange={(e) => setAttClassId(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
            >
              <option value="">All Classes</option>
              {attData?.filters.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={attTutorId}
              onChange={(e) => setAttTutorId(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
            >
              <option value="">All Tutors</option>
              {attData?.filters.tutors.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </select>
            <select
              value={attStudentId}
              onChange={(e) => setAttStudentId(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
            >
              <option value="">All Students</option>
              {attData?.filters.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName}
                </option>
              ))}
            </select>
          </div>

          {attLoading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
              Loading attendance report...
            </div>
          ) : attData ? (
            <>
              <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {[
                  { label: 'Active Slots', val: attData.summary.totalScheduledClasses, color: 'text-[#0F1E36]' },
                  { label: 'Cancelled Excluded', val: attData.summary.cancelledClassesExcluded, color: 'text-gold-700' },
                  { label: 'Logged', val: attData.summary.recordedCount, color: 'text-[#0F1E36]' },
                  { label: 'Present', val: attData.summary.present, color: 'text-emerald-800' },
                  { label: 'Late', val: attData.summary.late, color: 'text-amber-700' },
                  { label: 'Absent', val: attData.summary.absent, color: 'text-rose-800' },
                  { label: 'Rate', val: `${attData.summary.attendancePercent}%`, color: 'text-royal-900' },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white border border-slate-200 rounded-lg p-3.5">
                    <p className="text-[10px] font-medium text-slate-500">{stat.label}</p>
                    <p className={`text-lg font-bold tabular-nums mt-0.5 ${stat.color}`}>{stat.val}</p>
                  </div>
                ))}
              </section>

              <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
                  <h2 className="font-semibold text-[#0F1E36]">Attendance Records ({attData.records.length})</h2>
                </div>
                {attData.records.length === 0 ? (
                  <p className="p-8 text-center text-slate-500">
                    No attendance records match the selected filters.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">Date</th>
                          <th className="py-2.5 px-4 font-semibold">Student</th>
                          <th className="py-2.5 px-4 font-semibold">Class / Course</th>
                          <th className="py-2.5 px-4 font-semibold">Tutor</th>
                          <th className="py-2.5 px-4 font-semibold">Status</th>
                          <th className="py-2.5 px-4 font-semibold">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {attData.records.map((rec) => (
                          <tr key={rec.id}>
                            <td className="py-2.5 px-4 font-mono text-[11px]">{rec.date}</td>
                            <td className="py-2.5 px-4 font-medium text-[#0F1E36]">
                              {rec.studentName}
                              {rec.studentAccountId ? (
                                <span className="block font-mono text-[10px] text-slate-500">{rec.studentAccountId}</span>
                              ) : null}
                            </td>
                            <td className="py-2.5 px-4">
                              <p className="text-[#0F1E36]">{rec.className}</p>
                              <p className="text-[10px] text-slate-500">{rec.courseTitle}</p>
                            </td>
                            <td className="py-2.5 px-4 text-slate-700">{rec.tutorName}</td>
                            <td className="py-2.5 px-4 font-semibold">
                              {rec.classCancelled ? (
                                <span className="text-slate-500">Excluded (Class Cancelled)</span>
                              ) : (
                                rec.status
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600">
                              {rec.absenceReason || rec.tutorRemarks || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      )}

      {/* HIFZ & MURAJA'AH TAB (HONEST UNCONNECTED STATUS) */}
      {activeTab === 'hifz' && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-royal-50 border border-royal-100 text-royal-900 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold text-gold-700">Backend Status · Not Yet Connected</p>
              <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">
                Hifz &amp; Muraja’ah Progress Reporting
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                QAARI Ally Institute strictly separates <strong>new memorisation (Hifz)</strong> from <strong>revision (Muraja’ah)</strong>. Dedicated backend tracking tables for daily Surah/Ayah logs, memorisation quality ratings, and revision cycles have not yet been connected.
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                To maintain institutional honesty, zero placeholder memorisation counts, fabricated Surah completion bars, or sample revision histories are displayed here. Once live Hifz and Muraja’ah logging is connected, separate reports will populate automatically in this tab.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 text-xs">
            <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-1">
              <p className="font-semibold text-[#0F1E36]">Track 1 · Hifz (New Memorisation)</p>
              <p className="text-slate-600">Status: Awaiting dedicated live memorisation log connection.</p>
            </div>
            <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-1">
              <p className="font-semibold text-[#0F1E36]">Track 2 · Muraja’ah (Revision)</p>
              <p className="text-slate-600">Status: Awaiting dedicated live revision log connection.</p>
            </div>
          </div>
        </section>
      )}

      {/* ACADEMIC PERFORMANCE TAB (HONEST UNCONNECTED STATUS) */}
      {activeTab === 'assessments' && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-royal-50 border border-royal-100 text-royal-900 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold text-gold-700">Backend Status · Not Yet Connected</p>
              <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">
                Academic Performance &amp; Assessments
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Dedicated term assessment, oral examination, and grading records are not yet connected to the backend store. In keeping with institutional accuracy standards, <strong>missing assessments are never recorded or averaged as zero scores</strong>.
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                No fabricated grades, rankings, or pass/fail percentages are shown. Once authorised tutors submit verified assessment rubrics, semester performance summaries will appear automatically here.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ADMISSIONS REPORT TAB */}
      {activeTab === 'admissions' && (
        <div className="space-y-4 text-xs">
          <div className="no-print flex items-start gap-2.5 p-3.5 rounded-lg bg-royal-50/70 border border-royal-100 text-royal-900">
            <ClipboardList className="w-4 h-4 text-royal-800 shrink-0 mt-0.5" />
            <p>
              <strong>Approved does not mean enrolled.</strong> An approved application is only counted as enrolled once an administrator explicitly creates and links a Student account.
            </p>
          </div>

          <div className="no-print bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="date"
              value={admFrom}
              onChange={(e) => setAdmFrom(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
              aria-label="From date"
            />
            <input
              type="date"
              value={admTo}
              onChange={(e) => setAdmTo(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
              aria-label="To date"
            />
            <select
              value={admStatus}
              onChange={(e) => setAdmStatus(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
            >
              <option value="">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Under Review">Under Review</option>
              <option value="Awaiting Information">Awaiting Information</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
            <input
              type="text"
              value={admCourse}
              onChange={(e) => setAdmCourse(e.target.value)}
              placeholder="Filter by course..."
              className="px-2.5 py-2 border border-slate-300 rounded-md"
            />
            <select
              value={admClassMode}
              onChange={(e) => setAdmClassMode(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 rounded-md"
            >
              <option value="">All Class Modes</option>
              <option value="Online">Online</option>
              <option value="Physical">Physical</option>
            </select>
          </div>

          {admLoading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
              Loading admissions report...
            </div>
          ) : admSummary ? (
            <>
              <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {[
                  { label: 'Total', val: admSummary.total, color: 'text-[#0F1E36]' },
                  { label: 'Pending', val: admSummary.pending, color: 'text-gold-700' },
                  { label: 'Under Review', val: admSummary.underReview, color: 'text-royal-800' },
                  { label: 'Awaiting Info', val: admSummary.awaitingInfo, color: 'text-amber-800' },
                  { label: 'Approved', val: admSummary.approved, color: 'text-emerald-800' },
                  { label: 'Rejected', val: admSummary.rejected, color: 'text-rose-800' },
                  { label: 'Enrolled (Linked)', val: admSummary.enrolledFromApproved, color: 'text-royal-900' },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white border border-slate-200 rounded-lg p-3.5">
                    <p className="text-[10px] font-medium text-slate-500">{stat.label}</p>
                    <p className={`text-lg font-bold tabular-nums mt-0.5 ${stat.color}`}>{stat.val}</p>
                  </div>
                ))}
              </section>

              <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
                  <h2 className="font-semibold text-[#0F1E36]">Applications ({admItems.length})</h2>
                </div>
                {admItems.length === 0 ? (
                  <p className="p-8 text-center text-slate-500">
                    No admission applications match the selected filters.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">Reference</th>
                          <th className="py-2.5 px-4 font-semibold">Applicant</th>
                          <th className="py-2.5 px-4 font-semibold">Submitted</th>
                          <th className="py-2.5 px-4 font-semibold">Courses</th>
                          <th className="py-2.5 px-4 font-semibold">Mode / Format</th>
                          <th className="py-2.5 px-4 font-semibold">Status</th>
                          <th className="py-2.5 px-4 font-semibold">Enrolment Link</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {admItems.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2.5 px-4 font-mono text-[11px]">{item.referenceCode}</td>
                            <td className="py-2.5 px-4 font-medium text-[#0F1E36]">{item.fullName}</td>
                            <td className="py-2.5 px-4 text-slate-600">{(item.submittedAt || '').slice(0, 10)}</td>
                            <td className="py-2.5 px-4 text-slate-700 max-w-[200px] truncate">
                              {item.selectedCourseTitles.join(', ') || '—'}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600">
                              {item.classMode} · {item.classFormat}
                            </td>
                            <td className="py-2.5 px-4 font-semibold text-[#0F1E36]">{item.status}</td>
                            <td className="py-2.5 px-4 text-slate-600">
                              {item.linkedStudentAccountId ? (
                                <span className="font-mono text-emerald-800">{item.linkedStudentAccountId}</span>
                              ) : (
                                'Not enrolled'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      )}

      {/* Printable Individual Student Profile Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl print-sheet">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <BrandMark logoSrc={publishedContent.global.logoUrl || undefined} size={36} />
                <div>
                  <h3 className="font-serif text-lg font-bold text-royal-900">{instituteName}</h3>
                  <p className="text-[11px] text-slate-500">Individual Student Progress &amp; Enrolment Report</p>
                </div>
              </div>
              <div className="no-print flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-royal-900 text-white text-xs font-semibold rounded-md hover:bg-royal-800 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  className="p-1.5 text-slate-500 hover:text-[#0F1E36] cursor-pointer"
                  aria-label="Close student report"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-md p-4">
                <div>
                  <p className="text-[10px] font-medium text-slate-500">Student Name</p>
                  <p className="font-semibold text-[#0F1E36] text-sm">{selectedStudent.fullName}</p>
                  <p className="font-mono text-[11px] text-slate-600">{selectedStudent.accountId}</p>
                </div>
                <div>
                  <p className="text-[10px] font-medium text-slate-500">Account &amp; Academic Status</p>
                  <p className="font-semibold text-[#0F1E36]">
                    {selectedStudent.accountStatus} · {selectedStudent.academicStatus}
                  </p>
                  <p className="text-[11px] text-slate-600">Registered: {selectedStudent.registrationDate || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-medium text-slate-500">Assigned Tutor</p>
                  <p className="font-medium text-[#0F1E36]">{selectedStudent.assignedTutorName}</p>
                </div>
                <div>
                  <p className="text-[10px] font-medium text-slate-500">Classes / Active Slots</p>
                  <p className="font-medium text-[#0F1E36]">
                    {selectedStudent.classesCount} class{selectedStudent.classesCount === 1 ? '' : 'es'} · {selectedStudent.scheduledSlotsCount} scheduled slot{selectedStudent.scheduledSlotsCount === 1 ? '' : 's'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-[#0F1E36]">Enrolled Courses</h4>
                {selectedStudent.enrolledCourses.length === 0 ? (
                  <p className="text-slate-500">No courses currently assigned.</p>
                ) : (
                  <ul className="list-disc list-inside space-y-1 text-slate-700">
                    {selectedStudent.enrolledCourses.map((course) => (
                      <li key={course}>{course}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-[#0F1E36]">Attendance Summary</h4>
                <div className="grid grid-cols-5 gap-2 text-center">
                  {[
                    { label: 'Total', val: selectedStudent.attendance.total },
                    { label: 'Present', val: selectedStudent.attendance.present },
                    { label: 'Late', val: selectedStudent.attendance.late },
                    { label: 'Excused', val: selectedStudent.attendance.excused },
                    { label: 'Absent', val: selectedStudent.attendance.absent },
                  ].map((item) => (
                    <div key={item.label} className="p-2.5 rounded border border-slate-200 bg-slate-50">
                      <p className="text-[10px] text-slate-500">{item.label}</p>
                      <p className="font-mono font-bold text-[#0F1E36]">{item.val}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-md border border-slate-200 bg-slate-50">
                  <p className="text-[10px] font-semibold text-gold-700">Hifz &amp; Muraja’ah</p>
                  <p className="text-slate-600 mt-0.5">{selectedStudent.hifzTrackingStatus}</p>
                </div>
                <div className="p-3 rounded-md border border-slate-200 bg-slate-50">
                  <p className="text-[10px] font-semibold text-gold-700">Assessments</p>
                  <p className="text-slate-600 mt-0.5">{selectedStudent.assessmentStatus}</p>
                </div>
              </div>

              {selectedStudent.academicRemarks && (
                <div className="space-y-1">
                  <h4 className="font-semibold text-[#0F1E36]">Academic Remarks</h4>
                  <p className="text-slate-700 whitespace-pre-line">{selectedStudent.academicRemarks}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
