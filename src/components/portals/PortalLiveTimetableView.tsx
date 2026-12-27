import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CheckSquare,
  ExternalLink,
  Info,
  Loader2,
  LogOut,
  MapPin,
  Receipt,
  Users,
  Wallet,
} from 'lucide-react';
import {
  DAYS_OF_WEEK,
  type AttendanceStatus,
  type EnrichedTimetableEntry,
  type PortalAuthenticatedUser,
} from '../../types/academic';
import {
  fetchParentChildTimetable,
  fetchParentChildren,
  fetchPortalOverview,
  fetchPortalTimetable,
  recordTutorAttendance,
} from '../../utils/academicApi';
import {
  formatMoney,
  type EnrichedFeeRecord,
  type EnrichedTransactionRecord,
  type FinanceReceipt,
  type OnlinePaymentProviderStatus,
} from '../../types/finance';
import {
  fetchMyStudentFinance,
  fetchParentChildFinance,
  fetchPortalReceipt,
} from '../../utils/financeApi';
import { ReceiptModal } from '../admin/finance/ReceiptModal';
import { FeeStatusText, TransactionStatusText } from '../admin/finance/financeHelpers';
import { PortalNotificationsSection } from './PortalNotificationsSection';
import { BrandMark } from '../common/BrandMark';
import { EmptyState } from '../common/UiPrimitives';
import { useInstitute } from '../../context/InstituteContext';
import { INSTITUTE_INFO } from '../../data/mockData';

function WeeklyTimetableGrid({
  entries,
  emptyTitle,
  emptyDescription,
  showStudents = false,
}: {
  entries: EnrichedTimetableEntry[];
  emptyTitle: string;
  emptyDescription: string;
  showStudents?: boolean;
}) {
  if (entries.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
      {DAYS_OF_WEEK.map((day) => {
        const dayItems = entries
          .filter((e) => e.dayOfWeek === day)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        if (dayItems.length === 0) return null;
        return (
          <div key={day} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <h3 className="font-semibold text-royal-900 border-b border-slate-100 pb-1.5 flex items-center justify-between">
              <span>{day}</span>
              <span className="font-mono text-[11px] text-slate-500">{dayItems.length}</span>
            </h3>
            <div className="space-y-2.5">
              {dayItems.map((entry) => (
                <div
                  key={entry.id}
                  className={`p-3 rounded-md border text-[11px] space-y-1 ${
                    entry.status === 'Cancelled'
                      ? 'bg-slate-50 border-slate-200 text-slate-500 line-through'
                      : 'bg-slate-50/70 border-slate-200 text-[#0F1E36]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-royal-800">
                      {entry.startTime}–{entry.endTime}
                    </span>
                    <span className="text-[10px] text-slate-500">{entry.status}</span>
                  </div>
                  <p className="font-semibold">{entry.className}</p>
                  <p className="text-slate-600">{entry.courseTitle}</p>
                  <p className="text-slate-600">
                    Tutor: {entry.tutorName} · {entry.classType} · {entry.format}
                  </p>
                  {showStudents && entry.students.length > 0 && (
                    <p className="text-slate-500">
                      Students: {entry.students.map((s) => s.fullName).join(', ')}
                    </p>
                  )}
                  {entry.format === 'Online' && entry.meetingLink && (
                    <a
                      href={entry.meetingLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-royal-800 hover:underline pt-0.5"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Join Class
                    </a>
                  )}
                  {entry.format === 'Physical' && entry.location && (
                    <p className="inline-flex items-center gap-1 text-slate-600 pt-0.5">
                      <MapPin className="w-3 h-3 text-royal-800" />
                      {entry.location}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function LivePortalShell({
  roleTitle,
  user,
  onLogout,
  children,
}: {
  roleTitle: string;
  user: PortalAuthenticatedUser;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const { navigateToPublicPage } = useInstitute();
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F1E36] flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
        <button
          type="button"
          onClick={() => navigateToPublicPage('home')}
          className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <BrandMark size={28} />
          <span className="font-serif text-lg font-semibold text-royal-900">
            {INSTITUTE_INFO.name}
          </span>
        </button>

        <div className="flex items-center gap-4 text-xs">
          <div className="hidden sm:block text-right">
            <p className="font-semibold text-[#0F1E36]">{user.fullName}</p>
            <p className="text-[11px] font-mono text-royal-800">
              {roleTitle} · {user.accountId}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </header>
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-8">{children}</main>
    </div>
  );
}

export function LiveStudentPortalView({
  token,
  user,
  onLogout,
}: {
  token: string;
  user: PortalAuthenticatedUser;
  onLogout: () => void;
}) {
  const { showToast } = useInstitute();
  const [entries, setEntries] = useState<EnrichedTimetableEntry[]>([]);
  const [enrolments, setEnrolments] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [fees, setFees] = useState<EnrichedFeeRecord[]>([]);
  const [transactions, setTransactions] = useState<EnrichedTransactionRecord[]>([]);
  const [onlineProvider, setOnlineProvider] = useState<OnlinePaymentProviderStatus | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<FinanceReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const [tt, ov, fin] = await Promise.all([
        fetchPortalTimetable(token),
        fetchPortalOverview(token),
        fetchMyStudentFinance(token),
      ]);
      if (!active) return;
      if (!tt.ok) setError(tt.error || 'Unable to load your timetable.');
      else setEntries(tt.entries);
      if (ov.ok) {
        setEnrolments(ov.data.enrolments || []);
        setAttendance(ov.data.attendance || []);
      }
      if (fin.ok) {
        setFees(fin.data.fees || []);
        setTransactions(fin.data.transactions || []);
        setOnlineProvider(fin.data.onlineProvider || null);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const handleOpenReceipt = async (txnId: string) => {
    const res = await fetchPortalReceipt(token, txnId);
    if (!res.ok || !res.receipt) {
      showToast(res.error || 'Receipt is not available.');
      return;
    }
    setActiveReceipt(res.receipt);
  };

  return (
    <LivePortalShell roleTitle="Student" user={user} onLogout={onLogout}>
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-gold-700">Verified Student Account</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F1E36]">
          Assalamu &apos;Alaikum, {user.fullName}
        </h1>
        <p className="text-xs text-slate-600 mt-1">
          Showing only your own enrolled courses, class timetable, and attendance records.
        </p>
      </div>

      <PortalNotificationsSection token={token} />

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
          Loading your schedule...
        </div>
      ) : error ? (
        <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">{error}</div>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-[#0F1E36] flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-royal-800" />
              My Weekly Timetable
            </h2>
            <WeeklyTimetableGrid
              entries={entries}
              emptyTitle="No classes scheduled yet"
              emptyDescription="Your confirmed weekly timetable will appear here once scheduled by the institute."
            />
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="font-serif text-xl font-semibold text-[#0F1E36] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-royal-800" />
                Enrolled Courses ({enrolments.length})
              </h2>
              {enrolments.length === 0 ? (
                <p className="text-slate-500">No course enrolments recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {enrolments.map((enr) => (
                    <li key={enr.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#0F1E36]">{enr.courseTitle}</p>
                        <p className="text-[11px] text-slate-500">Tutor: {enr.tutorName}</p>
                      </div>
                      <span className="font-semibold text-royal-800">{enr.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="font-serif text-xl font-semibold text-[#0F1E36] flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-royal-800" />
                Recent Attendance ({attendance.length})
              </h2>
              {attendance.length === 0 ? (
                <p className="text-slate-500">No attendance records logged yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                  {attendance.slice(0, 12).map((a) => (
                    <li key={a.id} className="py-2 flex items-center justify-between gap-3">
                      <span className="font-mono text-[11px] text-slate-600">{a.date}</span>
                      <span className="font-semibold text-[#0F1E36]">{a.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="space-y-4 text-xs">
            <h2 className="font-serif text-2xl font-semibold text-[#0F1E36] flex items-center gap-2">
              <Wallet className="w-5 h-5 text-royal-800" />
              My Fees, Payments &amp; Receipts
            </h2>

            {onlineProvider && !onlineProvider.configured && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-gold-50/70 border border-gold-200 text-[11px] text-[#0F1E36]">
                <Info className="w-4 h-4 text-gold-700 shrink-0 mt-0.5" />
                <p>
                  Online payment checkout is not enabled yet. Payments made by Bank Transfer or Cash are confirmed by the institute administration, after which your official receipt appears below.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                <h3 className="font-serif text-xl font-semibold text-[#0F1E36]">
                  My Fee Records ({fees.length})
                </h3>
                {fees.length === 0 ? (
                  <p className="text-slate-500">No tuition fee records have been assigned yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {fees.map((f) => (
                      <li key={f.id} className="py-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#0F1E36]">
                            {f.courseTitle} · {f.subscriptionType}
                          </span>
                          <FeeStatusText status={f.paymentStatus} />
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {f.billingPeriod} · Due {f.dueDate} · Ref: <span className="font-mono">{f.referenceCode}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-4 text-[11px] pt-0.5">
                          <span>Payable: <strong className="font-mono">{formatMoney(f.amountPayable, f.currency)}</strong></span>
                          <span>Paid: <strong className="font-mono text-emerald-800">{formatMoney(f.amountPaid, f.currency)}</strong></span>
                          <span>Balance: <strong className="font-mono text-[#0F1E36]">{formatMoney(f.outstandingBalance, f.currency)}</strong></span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                <h3 className="font-serif text-xl font-semibold text-[#0F1E36]">
                  Payment History &amp; Receipts ({transactions.length})
                </h3>
                {transactions.length === 0 ? (
                  <p className="text-slate-500">No payment transactions recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {transactions.map((t) => (
                      <li key={t.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className="font-mono text-[11px] font-semibold text-royal-800">
                            {t.transactionRef} · {t.paymentDate}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            {t.paymentMethod} · {t.billingPeriod}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-semibold text-[#0F1E36]">
                            {formatMoney(t.amount, t.currency)}
                          </span>
                          <TransactionStatusText status={t.status} />
                          {t.status === 'Confirmed' && (
                            <button
                              type="button"
                              onClick={() => handleOpenReceipt(t.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-royal-50 text-royal-900 border border-royal-200 rounded hover:bg-royal-100 cursor-pointer"
                            >
                              <Receipt className="w-3 h-3" />
                              Receipt
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
        </>
      )}
    </LivePortalShell>
  );
}

export function LiveParentPortalView({
  token,
  user,
  onLogout,
}: {
  token: string;
  user: PortalAuthenticatedUser;
  onLogout: () => void;
}) {
  const { showToast } = useInstitute();
  const [children, setChildren] = useState<any[]>([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [entries, setEntries] = useState<EnrichedTimetableEntry[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [childFees, setChildFees] = useState<EnrichedFeeRecord[]>([]);
  const [childTransactions, setChildTransactions] = useState<EnrichedTransactionRecord[]>([]);
  const [tuitionAccessDenied, setTuitionAccessDenied] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<FinanceReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [childError, setChildError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const res = await fetchParentChildren(token);
      if (!active) return;
      if (res.ok) {
        const list = res.data.children || [];
        setChildren(list);
        if (list.length > 0) setSelectedChildId(list[0].studentId);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!selectedChildId) {
      setEntries([]);
      setAttendance([]);
      setChildFees([]);
      setChildTransactions([]);
      setTuitionAccessDenied(null);
      return;
    }
    let active = true;
    (async () => {
      setChildError(null);
      setTuitionAccessDenied(null);
      const [res, finRes] = await Promise.all([
        fetchParentChildTimetable(token, selectedChildId),
        fetchParentChildFinance(token, selectedChildId),
      ]);
      if (!active) return;
      if (!res.ok) {
        setChildError(res.data?.error || 'Not authorised to view this student schedule.');
        setEntries([]);
        setAttendance([]);
      } else {
        setEntries(res.data.entries || []);
        setAttendance(res.data.attendance || []);
      }
      if (!finRes.ok) {
        setChildFees([]);
        setChildTransactions([]);
        setTuitionAccessDenied(
          finRes.data?.error || 'Financial information is not authorised for this linked student.'
        );
      } else {
        setChildFees(finRes.data.fees || []);
        setChildTransactions(finRes.data.transactions || []);
      }
    })();
    return () => {
      active = false;
    };
  }, [token, selectedChildId]);

  const handleOpenChildReceipt = async (txnId: string) => {
    const res = await fetchPortalReceipt(token, txnId);
    if (!res.ok || !res.receipt) {
      showToast(res.error || 'Receipt is not available.');
      return;
    }
    setActiveReceipt(res.receipt);
  };

  const activeChild = children.find((c) => c.studentId === selectedChildId);

  return (
    <LivePortalShell roleTitle="Parent / Guardian" user={user} onLogout={onLogout}>
      <div className="border-b border-slate-200 pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-gold-700">Verified Parent / Guardian Account</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F1E36]">
            Assalamu &apos;Alaikum, {user.fullName}
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Displaying timetables strictly for authorised linked students with granted visibility permissions.
          </p>
        </div>

        {children.length > 0 && (
          <select
            value={selectedChildId}
            onChange={(e) => setSelectedChildId(e.target.value)}
            aria-label="Select authorised linked student"
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md font-medium"
          >
            {children.map((c) => (
              <option key={c.studentId} value={c.studentId}>
                {c.fullName} ({c.accountId})
              </option>
            ))}
          </select>
        )}
      </div>

      <PortalNotificationsSection token={token} />

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
          Loading authorised linked students...
        </div>
      ) : children.length === 0 ? (
        <EmptyState
          title="No authorised linked students"
          description="You will only see class timetables for students linked and authorised with your account by the student or institute administrator."
        />
      ) : childError ? (
        <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          {childError}
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-[#0F1E36] flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-royal-800" />
              Weekly Timetable — {activeChild?.fullName || 'Student'}
            </h2>
            <WeeklyTimetableGrid
              entries={entries}
              emptyTitle="No classes scheduled yet"
              emptyDescription="No timetable slots are currently scheduled for this linked student."
            />
          </section>

          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
            <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">
              Attendance Summary ({attendance.length})
            </h2>
            {attendance.length === 0 ? (
              <p className="text-slate-500">No shared attendance records available yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {attendance.slice(0, 12).map((a) => (
                  <li key={a.id} className="py-2 flex items-center justify-between gap-3">
                    <span className="font-mono text-[11px] text-slate-600">{a.date}</span>
                    <span className="font-semibold text-[#0F1E36]">{a.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs">
            <h2 className="font-serif text-xl font-semibold text-[#0F1E36] flex items-center gap-2">
              <Wallet className="w-4 h-4 text-royal-800" />
              Tuition &amp; Receipts — {activeChild?.fullName || 'Student'}
            </h2>
            {tuitionAccessDenied ? (
              <p className="text-slate-600 p-3 rounded-md bg-slate-50 border border-slate-200">
                {tuitionAccessDenied}
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-2.5">
                  <h3 className="font-semibold text-[#0F1E36]">Fee Records ({childFees.length})</h3>
                  {childFees.length === 0 ? (
                    <p className="text-slate-500">No tuition fee records assigned yet.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                      {childFees.map((f) => (
                        <li key={f.id} className="p-3 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#0F1E36]">
                              {f.courseTitle} ({f.subscriptionType})
                            </span>
                            <FeeStatusText status={f.paymentStatus} />
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {f.billingPeriod} · Due {f.dueDate}
                          </p>
                          <p className="text-[11px] text-slate-700">
                            Balance: <strong className="font-mono">{formatMoney(f.outstandingBalance, f.currency)}</strong> (Paid: <span className="font-mono text-emerald-800">{formatMoney(f.amountPaid, f.currency)}</span>)
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="space-y-2.5">
                  <h3 className="font-semibold text-[#0F1E36]">
                    Payments &amp; Receipts ({childTransactions.length})
                  </h3>
                  {childTransactions.length === 0 ? (
                    <p className="text-slate-500">No payment records available yet.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                      {childTransactions.map((t) => (
                        <li key={t.id} className="p-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-mono text-[11px] font-semibold text-royal-800">
                              {t.transactionRef} · {t.paymentDate}
                            </p>
                            <p className="text-[11px] text-slate-600">{t.paymentMethod}</p>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono font-semibold text-[#0F1E36]">
                              {formatMoney(t.amount, t.currency)}
                            </span>
                            <TransactionStatusText status={t.status} />
                            {t.status === 'Confirmed' && (
                              <button
                                type="button"
                                onClick={() => handleOpenChildReceipt(t.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-royal-50 text-royal-900 border border-royal-200 rounded hover:bg-royal-100 cursor-pointer"
                              >
                                <Receipt className="w-3 h-3" />
                                Receipt
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>

          <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
        </>
      )}
    </LivePortalShell>
  );
}

export function LiveTutorPortalView({
  token,
  user,
  onLogout,
}: {
  token: string;
  user: PortalAuthenticatedUser;
  onLogout: () => void;
}) {
  const { showToast } = useInstitute();
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [entries, setEntries] = useState<EnrichedTimetableEntry[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [attForm, setAttForm] = useState({
    classId: '',
    studentId: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'Present' as AttendanceStatus,
    absenceReason: '',
    tutorRemarks: '',
  });
  const [savingAtt, setSavingAtt] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [ov, tt] = await Promise.all([
      fetchPortalOverview(token),
      fetchPortalTimetable(token),
    ]);
    if (ov.ok) {
      setClasses(ov.data.classes || []);
      setStudents(ov.data.students || []);
      setCourses(ov.data.courses || []);
      setAttendance(ov.data.attendance || []);
    }
    if (tt.ok) setEntries(tt.entries);
    setLoading(false);
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedClass = classes.find((c) => c.id === attForm.classId);

  const handleLogAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attForm.classId || !attForm.studentId) {
      showToast('Select a class and student.');
      return;
    }
    setSavingAtt(true);
    const res = await recordTutorAttendance(token, attForm);
    setSavingAtt(false);
    if (!res.ok) {
      showToast(res.data?.error || 'Could not record attendance.');
      return;
    }
    setAttForm((prev) => ({ ...prev, absenceReason: '', tutorRemarks: '' }));
    await loadData();
    showToast('Attendance recorded.');
  };

  return (
    <LivePortalShell roleTitle="Tutor" user={user} onLogout={onLogout}>
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-gold-700">Verified Tutor Workspace</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F1E36]">
          Assalamu &apos;Alaikum, {user.fullName}
        </h1>
        <p className="text-xs text-slate-600 mt-1">
          Showing only your assigned classes, students, teaching timetable, and attendance recording. Institutional schedule changes are managed by administration.
        </p>
      </div>

      <PortalNotificationsSection token={token} />

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
          Loading your teaching workspace...
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-[#0F1E36] flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-royal-800" />
              My Teaching Timetable
            </h2>
            <WeeklyTimetableGrid
              entries={entries}
              showStudents
              emptyTitle="No classes assigned yet"
              emptyDescription="Your weekly teaching schedule will appear here once assigned by an administrator."
            />
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="font-serif text-xl font-semibold text-[#0F1E36] flex items-center gap-2">
                <Users className="w-4 h-4 text-royal-800" />
                Assigned Classes ({classes.length}) &amp; Students ({students.length})
              </h2>
              {classes.length === 0 ? (
                <p className="text-slate-500">No classes assigned to your account yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {classes.map((cls) => (
                    <div key={cls.id} className="py-3 space-y-1">
                      <p className="font-semibold text-[#0F1E36]">
                        {cls.name} <span className="font-mono text-[11px] text-royal-800">({cls.referenceCode})</span>
                      </p>
                      <p className="text-slate-600">{cls.courseTitle} · {cls.type} · {cls.format}</p>
                      <p className="text-slate-500">
                        Students: {cls.students?.map((s: any) => s.fullName).join(', ') || 'None'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              {courses.length > 0 && (
                <p className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                  Assigned Courses: {courses.map((c) => c.title).join(', ')}
                </p>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <h2 className="font-serif text-xl font-semibold text-[#0F1E36] flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-royal-800" />
                Record Attendance
              </h2>
              <form onSubmit={handleLogAttendance} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={attForm.classId}
                    onChange={(e) => setAttForm({ ...attForm, classId: e.target.value, studentId: '' })}
                    className="px-3 py-2 bg-white border border-slate-300 rounded-md"
                  >
                    <option value="">Select assigned class *</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.referenceCode})
                      </option>
                    ))}
                  </select>
                  <select
                    value={attForm.studentId}
                    onChange={(e) => setAttForm({ ...attForm, studentId: e.target.value })}
                    className="px-3 py-2 bg-white border border-slate-300 rounded-md"
                  >
                    <option value="">Select student *</option>
                    {(selectedClass?.students || []).map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={attForm.date}
                    onChange={(e) => setAttForm({ ...attForm, date: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-md"
                  />
                  <select
                    value={attForm.status}
                    onChange={(e) => setAttForm({ ...attForm, status: e.target.value as AttendanceStatus })}
                    className="px-3 py-2 bg-white border border-slate-300 rounded-md"
                  >
                    <option value="Present">Present</option>
                    <option value="Absent">Absent</option>
                    <option value="Late">Late</option>
                    <option value="Excused">Excused</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={attForm.absenceReason}
                  onChange={(e) => setAttForm({ ...attForm, absenceReason: e.target.value })}
                  placeholder="Absence reason (optional)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
                <input
                  type="text"
                  value={attForm.tutorRemarks}
                  onChange={(e) => setAttForm({ ...attForm, tutorRemarks: e.target.value })}
                  placeholder="Tutor remarks (optional)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
                <button
                  type="submit"
                  disabled={savingAtt || classes.length === 0}
                  className="px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                >
                  {savingAtt ? 'Saving...' : 'Save Attendance'}
                </button>
              </form>

              {attendance.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-1.5 max-h-40 overflow-y-auto">
                  {attendance.slice(0, 8).map((a) => (
                    <p key={a.id} className="text-[11px] text-slate-600 flex justify-between gap-2">
                      <span className="font-mono">{a.date}</span>
                      <span className="font-semibold text-[#0F1E36]">{a.status}</span>
                    </p>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </LivePortalShell>
  );
}
