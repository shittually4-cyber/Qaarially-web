import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Edit3,
  FileText,
  History,
  Info,
  Loader2,
  Percent,
  Plus,
  Receipt,
  Search,
  Settings,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import {
  ADJUSTMENT_TYPES,
  FEE_STATUS_LIST,
  TRANSACTION_STATUS_LIST,
  formatMoney,
  generateIdempotencyKey,
  type AdjustmentType,
  type EnrichedFeeRecord,
  type EnrichedTransactionRecord,
  type FinanceAuditLogEntry,
  type FinanceDirectoryCourse,
  type FinanceDirectorySemester,
  type FinanceDirectoryStudent,
  type FinanceOverviewMetrics,
  type FinanceReceipt,
  type FinanceSettings,
  type OnlinePaymentProviderStatus,
  type SubscriptionType,
  type TransactionStatus,
} from '../../../types/finance';
import {
  createStudentFee,
  fetchAdminReceipt,
  fetchFinanceAuditLogs,
  fetchFinanceDirectory,
  fetchFinanceFees,
  fetchFinanceOverview,
  fetchFinanceTransactions,
  fetchStudentFinanceHistory,
  recordFeeAdjustment,
  recordPaymentTransaction,
  updateFinanceSettings,
  updateStudentFee,
  updateTransactionStatus,
} from '../../../utils/financeApi';
import { EmptyState } from '../../common/UiPrimitives';
import { FeeStatusText, TransactionStatusText, formatDateTimeShort } from './financeHelpers';
import { FinancialReportsTab } from './FinancialReportsTab';
import { ReceiptModal } from './ReceiptModal';

type FinanceTab = 'overview' | 'fees' | 'payments' | 'outstanding' | 'reports' | 'history';
type PeriodPreset = 'all' | 'daily' | 'monthly' | 'semester' | 'custom';

export function FinancialManagementView() {
  const { adminAuthToken } = useCms();
  const { showToast } = useInstitute();

  const [tab, setTab] = useState<FinanceTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Reference directory & settings
  const [settings, setSettings] = useState<FinanceSettings>({
    currency: 'NGN',
    paymentMethods: ['Bank Transfer', 'Online Payment', 'Cash'],
    receiptFooterNote: '',
  });
  const [onlineProvider, setOnlineProvider] = useState<OnlinePaymentProviderStatus | null>(null);
  const [students, setStudents] = useState<FinanceDirectoryStudent[]>([]);
  const [courses, setCourses] = useState<FinanceDirectoryCourse[]>([]);
  const [semesters, setSemesters] = useState<FinanceDirectorySemester[]>([]);

  // Overview state & filters
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [selectedSemesterFilter, setSelectedSemesterFilter] = useState('');
  const [metrics, setMetrics] = useState<FinanceOverviewMetrics | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<EnrichedTransactionRecord[]>([]);

  // Tab data
  const [fees, setFees] = useState<EnrichedFeeRecord[]>([]);
  const [transactions, setTransactions] = useState<EnrichedTransactionRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<FinanceAuditLogEntry[]>([]);

  // Filters
  const [feeSearch, setFeeSearch] = useState('');
  const [feeStatusFilter, setFeeStatusFilter] = useState('');
  const [feeSubFilter, setFeeSubFilter] = useState('');
  const [txnSearch, setTxnSearch] = useState('');
  const [txnStatusFilter, setTxnStatusFilter] = useState('');
  const [txnMethodFilter, setTxnMethodFilter] = useState('');
  const [outSearch, setOutSearch] = useState('');
  const [outStatusFilter, setOutStatusFilter] = useState('');
  const [outSortBy, setOutSortBy] = useState<'dueDate' | 'balance' | 'overdueDays'>('overdueDays');

  // Modals
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [editingFee, setEditingFee] = useState<EnrichedFeeRecord | null>(null);
  const [feeForm, setFeeForm] = useState({
    studentId: '',
    courseId: '',
    semesterId: '',
    subscriptionType: 'Monthly' as SubscriptionType,
    billingPeriod: '',
    amountPayable: '',
    dueDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });
  const [savingFee, setSavingFee] = useState(false);
  const [feeFormError, setFeeFormError] = useState<string | null>(null);

  const [adjFee, setAdjFee] = useState<EnrichedFeeRecord | null>(null);
  const [adjForm, setAdjForm] = useState({
    type: 'Discount' as AdjustmentType,
    amount: '',
    reason: '',
  });
  const [savingAdj, setSavingAdj] = useState(false);
  const [adjError, setAdjError] = useState<string | null>(null);

  const [payModalFee, setPayModalFee] = useState<EnrichedFeeRecord | null>(null);
  const [payForm, setPayForm] = useState({
    feeId: '',
    amount: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMethod: 'Bank Transfer',
    externalReference: '',
    description: '',
    status: 'Confirmed' as 'Confirmed' | 'Pending Verification',
    notes: '',
  });
  const [payIdempotencyKey, setPayIdempotencyKey] = useState('');
  const [savingPay, setSavingPay] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const [statusModalTxn, setStatusModalTxn] = useState<{
    txn: EnrichedTransactionRecord;
    targetStatus: TransactionStatus;
  } | null>(null);
  const [statusReason, setStatusReason] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  const [activeReceipt, setActiveReceipt] = useState<FinanceReceipt | null>(null);

  const [historyModal, setHistoryModal] = useState<{
    loading: boolean;
    studentName: string;
    studentAccountId: string;
    currency: string;
    totals?: { totalBilled: number; totalPaid: number; totalAdjustments: number; totalOutstanding: number };
    fees: EnrichedFeeRecord[];
    transactions: EnrichedTransactionRecord[];
  } | null>(null);

  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    currency: 'NGN',
    paymentMethodsText: 'Bank Transfer, Online Payment, Cash',
    receiptFooterNote: '',
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const overviewParams = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (periodPreset === 'daily') {
      return { dateFrom: today, dateTo: today };
    }
    if (periodPreset === 'monthly') {
      const ym = today.slice(0, 7);
      const [y, m] = ym.split('-').map(Number);
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return { dateFrom: `${ym}-01`, dateTo: `${ym}-${String(lastDay).padStart(2, '0')}` };
    }
    if (periodPreset === 'semester' && selectedSemesterFilter) {
      return { semesterId: selectedSemesterFilter };
    }
    if (periodPreset === 'custom') {
      return { dateFrom: customFrom || undefined, dateTo: customTo || undefined };
    }
    return undefined;
  }, [periodPreset, selectedSemesterFilter, customFrom, customTo]);

  const loadAll = useCallback(async () => {
    if (!adminAuthToken) return;
    setLoading(true);
    setError(null);
    const [dirRes, ovRes, feesRes, txnsRes, audRes] = await Promise.all([
      fetchFinanceDirectory(adminAuthToken),
      fetchFinanceOverview(adminAuthToken, overviewParams),
      fetchFinanceFees(adminAuthToken),
      fetchFinanceTransactions(adminAuthToken),
      fetchFinanceAuditLogs(adminAuthToken),
    ]);

    if (dirRes.ok) {
      if (dirRes.settings) {
        setSettings(dirRes.settings);
      }
      if (dirRes.onlineProvider) setOnlineProvider(dirRes.onlineProvider);
      setStudents(dirRes.students);
      setCourses(dirRes.courses);
      setSemesters(dirRes.semesters);
    }

    if (ovRes.ok && ovRes.metrics) {
      setMetrics(ovRes.metrics);
      setRecentTransactions(ovRes.recentTransactions);
    } else {
      setError(ovRes.error || 'Could not load financial overview.');
    }

    if (feesRes.ok) setFees(feesRes.items);
    if (txnsRes.ok) setTransactions(txnsRes.items);
    if (audRes.ok) setAuditLogs(audRes.items);
    setLoading(false);
  }, [adminAuthToken, overviewParams]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const currency = settings.currency || 'NGN';

  const offlineMethods = useMemo(
    () =>
      settings.paymentMethods.filter(
        (m) => onlineProvider?.configured || m.toLowerCase() !== 'online payment'
      ),
    [settings.paymentMethods, onlineProvider]
  );

  // Filtered Fees
  const filteredFees = useMemo(() => {
    const q = feeSearch.trim().toLowerCase();
    return fees.filter((f) => {
      if (feeStatusFilter && f.paymentStatus !== feeStatusFilter) return false;
      if (feeSubFilter && f.subscriptionType !== feeSubFilter) return false;
      if (
        q &&
        ![f.referenceCode, f.studentName, f.studentAccountId, f.courseTitle, f.billingPeriod]
          .join(' ')
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [fees, feeSearch, feeStatusFilter, feeSubFilter]);

  // Filtered Transactions
  const filteredTransactions = useMemo(() => {
    const q = txnSearch.trim().toLowerCase();
    return transactions.filter((t) => {
      if (txnStatusFilter && t.status !== txnStatusFilter) return false;
      if (txnMethodFilter && t.paymentMethod !== txnMethodFilter) return false;
      if (
        q &&
        ![
          t.transactionRef,
          t.receiptNumber || '',
          t.externalReference,
          t.studentName,
          t.studentAccountId,
          t.feeReferenceCode,
          t.billingPeriod,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [transactions, txnSearch, txnStatusFilter, txnMethodFilter]);

  // Filtered & Sorted Outstanding Fees
  const outstandingRows = useMemo(() => {
    const q = outSearch.trim().toLowerCase();
    const list = fees.filter((f) => {
      const isOpen =
        (f.paymentStatus === 'Unpaid' ||
          f.paymentStatus === 'Partially Paid' ||
          f.paymentStatus === 'Overdue') &&
        f.outstandingBalance > 0;
      if (!isOpen) return false;
      if (outStatusFilter && f.paymentStatus !== outStatusFilter) return false;
      if (
        q &&
        ![f.referenceCode, f.studentName, f.studentAccountId, f.courseTitle, f.billingPeriod]
          .join(' ')
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (outSortBy === 'balance') return b.outstandingBalance - a.outstandingBalance;
      if (outSortBy === 'dueDate') return a.dueDate.localeCompare(b.dueDate);
      return b.overdueDays - a.overdueDays || a.dueDate.localeCompare(b.dueDate);
    });
    return list;
  }, [fees, outSearch, outStatusFilter, outSortBy]);

  // Open Create Fee modal
  const openCreateFee = () => {
    setEditingFee(null);
    setFeeForm({
      studentId: students[0]?.id || '',
      courseId: courses[0]?.id || '',
      semesterId: '',
      subscriptionType: 'Monthly',
      billingPeriod: '',
      amountPayable: '',
      dueDate: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setFeeFormError(null);
    setFeeModalOpen(true);
  };

  const openEditFee = (f: EnrichedFeeRecord) => {
    setEditingFee(f);
    setFeeForm({
      studentId: f.studentId,
      courseId: f.courseId,
      semesterId: f.semesterId || '',
      subscriptionType: f.subscriptionType,
      billingPeriod: f.billingPeriod,
      amountPayable: String(f.amountPayable),
      dueDate: f.dueDate,
      notes: f.notes || '',
    });
    setFeeFormError(null);
    setFeeModalOpen(true);
  };

  const handleSaveFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken) return;
    setFeeFormError(null);
    const parsedAmt = Number(feeForm.amountPayable);
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      setFeeFormError('Enter a valid tuition fee amount greater than zero.');
      return;
    }
    if (!feeForm.billingPeriod.trim()) {
      setFeeFormError('Please specify a billing period (for example, January 2027 or Semester 1).');
      return;
    }

    setSavingFee(true);
    const res = editingFee
      ? await updateStudentFee(adminAuthToken, editingFee.id, {
          subscriptionType: feeForm.subscriptionType,
          billingPeriod: feeForm.billingPeriod.trim(),
          amountPayable: parsedAmt,
          dueDate: feeForm.dueDate,
          notes: feeForm.notes.trim(),
        })
      : await createStudentFee(adminAuthToken, {
          studentId: feeForm.studentId,
          courseId: feeForm.courseId,
          semesterId: feeForm.semesterId || null,
          subscriptionType: feeForm.subscriptionType,
          billingPeriod: feeForm.billingPeriod.trim(),
          amountPayable: parsedAmt,
          currency,
          dueDate: feeForm.dueDate,
          notes: feeForm.notes.trim(),
        });
    setSavingFee(false);

    if (!res.ok) {
      setFeeFormError(res.data?.error || 'Could not save fee record.');
      return;
    }
    setFeeModalOpen(false);
    showToast(editingFee ? 'Fee record updated.' : 'Student fee record created.');
    await loadAll();
  };

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken || !adjFee) return;
    setAdjError(null);
    const parsedAmt = Number(adjForm.amount);
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      setAdjError('Enter a valid adjustment amount greater than zero.');
      return;
    }
    if (!adjForm.reason.trim()) {
      setAdjError('A reason is required for every approved discount or adjustment.');
      return;
    }
    setSavingAdj(true);
    const res = await recordFeeAdjustment(adminAuthToken, adjFee.id, {
      type: adjForm.type,
      amount: parsedAmt,
      reason: adjForm.reason.trim(),
    });
    setSavingAdj(false);
    if (!res.ok) {
      setAdjError(res.data?.error || 'Unable to apply adjustment.');
      return;
    }
    setAdjFee(null);
    setAdjForm({ type: 'Discount', amount: '', reason: '' });
    showToast('Adjustment recorded and balance updated.');
    await loadAll();
  };

  const openRecordPayment = (fee?: EnrichedFeeRecord) => {
    const targetFee =
      fee ||
      fees.find(
        (f) => f.paymentStatus !== 'Paid' && f.paymentStatus !== 'Cancelled' && f.outstandingBalance > 0
      ) ||
      null;
    setPayModalFee(targetFee);
    setPayForm({
      feeId: targetFee?.id || '',
      amount: targetFee ? String(targetFee.outstandingBalance) : '',
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMethod: offlineMethods[0] || 'Bank Transfer',
      externalReference: '',
      description: '',
      status: 'Confirmed',
      notes: '',
    });
    setPayIdempotencyKey(generateIdempotencyKey('qai-pay'));
    setPayError(null);
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken) return;
    setPayError(null);
    if (!payForm.feeId) {
      setPayError('Select a student fee record.');
      return;
    }
    const parsedAmt = Number(payForm.amount);
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      setPayError('Enter a valid payment amount greater than zero.');
      return;
    }
    setSavingPay(true);
    const res = await recordPaymentTransaction(adminAuthToken, {
      feeId: payForm.feeId,
      amount: parsedAmt,
      paymentDate: payForm.paymentDate,
      paymentMethod: payForm.paymentMethod,
      externalReference: payForm.externalReference.trim() || undefined,
      idempotencyKey: payIdempotencyKey || generateIdempotencyKey('qai-pay'),
      description: payForm.description.trim() || undefined,
      status: payForm.status,
      notes: payForm.notes.trim() || undefined,
    });
    setSavingPay(false);
    if (!res.ok) {
      setPayError(res.data?.error || 'Could not record payment.');
      return;
    }
    setPayModalFee(null);
    setPayForm((p) => ({ ...p, feeId: '', externalReference: '', notes: '' }));
    showToast(
      payForm.status === 'Confirmed'
        ? 'Payment confirmed and receipt generated.'
        : 'Payment recorded as Pending Verification.'
    );
    await loadAll();
  };

  const handleUpdateTxnStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken || !statusModalTxn) return;
    if (
      (statusModalTxn.targetStatus === 'Refunded' || statusModalTxn.targetStatus === 'Cancelled') &&
      !statusReason.trim()
    ) {
      showToast('A reason is required for refunds and cancellations.');
      return;
    }
    setSavingStatus(true);
    const res = await updateTransactionStatus(adminAuthToken, statusModalTxn.txn.id, {
      status: statusModalTxn.targetStatus,
      reason: statusReason.trim() || undefined,
    });
    setSavingStatus(false);
    if (!res.ok) {
      showToast(res.data?.error || 'Could not update transaction status.');
      return;
    }
    setStatusModalTxn(null);
    setStatusReason('');
    showToast(`Transaction marked as ${statusModalTxn.targetStatus}.`);
    await loadAll();
  };

  const handleViewReceipt = async (txnId: string) => {
    if (!adminAuthToken) return;
    const res = await fetchAdminReceipt(adminAuthToken, txnId);
    if (!res.ok || !res.receipt) {
      showToast(res.error || 'Receipt not available.');
      return;
    }
    setActiveReceipt(res.receipt);
  };

  const handleViewStudentHistory = async (studentId: string, studentName: string, accountId: string) => {
    if (!adminAuthToken) return;
    setHistoryModal({
      loading: true,
      studentName,
      studentAccountId: accountId,
      currency,
      fees: [],
      transactions: [],
    });
    const res = await fetchStudentFinanceHistory(adminAuthToken, studentId);
    if (!res.ok) {
      setHistoryModal(null);
      showToast(res.data?.error || 'Could not load student payment history.');
      return;
    }
    setHistoryModal({
      loading: false,
      studentName: res.data.student.fullName,
      studentAccountId: res.data.student.accountId,
      currency: res.data.currency || currency,
      totals: res.data.totals,
      fees: res.data.fees || [],
      transactions: res.data.transactions || [],
    });
  };

  const openSettings = () => {
    setSettingsForm({
      currency: settings.currency,
      paymentMethodsText: settings.paymentMethods.join(', '),
      receiptFooterNote: settings.receiptFooterNote,
    });
    setSettingsModalOpen(true);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken) return;
    const methods = settingsForm.paymentMethodsText
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    setSavingSettings(true);
    const res = await updateFinanceSettings(adminAuthToken, {
      currency: settingsForm.currency.trim().toUpperCase(),
      paymentMethods: methods,
      receiptFooterNote: settingsForm.receiptFooterNote.trim(),
    });
    setSavingSettings(false);
    if (!res.ok) {
      showToast(res.data?.error || 'Unable to update financial settings.');
      return;
    }
    setSettingsModalOpen(false);
    showToast('Financial settings updated.');
    await loadAll();
  };

  const navTabs: Array<{ id: FinanceTab; label: string; icon: typeof Wallet }> = [
    { id: 'overview', label: 'Overview', icon: Wallet },
    { id: 'fees', label: `Fees & Subscriptions (${fees.length})`, icon: FileText },
    { id: 'payments', label: `Payment Records (${transactions.length})`, icon: CreditCard },
    { id: 'outstanding', label: `Outstanding (${outstandingRows.length})`, icon: AlertCircle },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'history', label: 'Activity History', icon: History },
  ];

  const selectedPayFeeObj = fees.find((f) => f.id === payForm.feeId) || null;
  const isPayModalOpen = Boolean(payModalFee !== null || payForm.feeId === '__new__');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-gold-700">Stage 8 · Institutional Billing &amp; Receipts</p>
          <h1 className="font-serif text-3xl font-semibold text-[#0F1E36] tracking-tight">
            Financial Management &amp; Payments
          </h1>
          <p className="text-xs text-slate-600">
            Manage configurable tuition fees, monthly and four-month semester subscriptions, offline payment verification, receipts, and financial reports. Unpaid fees never alter student account or academic status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openSettings}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-[#0F1E36] rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            Settings ({currency})
          </button>
          <button
            type="button"
            onClick={openCreateFee}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-royal-900 text-royal-900 rounded-md hover:bg-royal-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Assign Student Fee
          </button>
          <button
            type="button"
            onClick={() => {
              const firstOpen = fees.find(
                (f) => f.paymentStatus !== 'Paid' && f.paymentStatus !== 'Cancelled' && f.outstandingBalance > 0
              );
              if (firstOpen) openRecordPayment(firstOpen);
              else setPayForm((p) => ({ ...p, feeId: '__new__' }));
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5" />
            Record Payment
          </button>
        </div>
      </div>

      {/* Honest online gateway banner */}
      {onlineProvider && !onlineProvider.configured && (
        <div className="no-print flex items-start gap-2.5 p-3.5 rounded-lg bg-gold-50/80 border border-gold-200 text-xs text-[#0F1E36]">
          <Info className="w-4 h-4 text-gold-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Online Payments Status:</strong> {onlineProvider.message} No online payments are simulated.
          </p>
        </div>
      )}

      {/* Navigation Tabs */}
      <nav aria-label="Financial management sections" className="no-print flex flex-wrap gap-1 border-b border-slate-200">
        {navTabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-royal-900 text-royal-900 bg-white'
                  : 'border-transparent text-slate-600 hover:text-[#0F1E36] hover:bg-slate-100/70'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </nav>

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {error}
        </div>
      )}

      {loading && tab !== 'reports' ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
          Loading financial records...
        </div>
      ) : (
        <>
          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="space-y-6">
              {/* Period Filters */}
              <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center gap-3 text-xs">
                <span className="font-semibold text-[#0F1E36]">Reporting Period:</span>
                {(['all', 'daily', 'monthly', 'semester', 'custom'] as PeriodPreset[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriodPreset(p)}
                    className={`px-3 py-1.5 rounded-md font-medium border cursor-pointer capitalize ${
                      periodPreset === p
                        ? 'bg-royal-900 text-white border-royal-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {p === 'all' ? 'All Time' : p}
                  </button>
                ))}
                {periodPreset === 'semester' && (
                  <select
                    value={selectedSemesterFilter}
                    onChange={(e) => setSelectedSemesterFilter(e.target.value)}
                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-md"
                  >
                    <option value="">Select semester...</option>
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
                {periodPreset === 'custom' && (
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-md"
                    />
                    <span className="text-slate-400">to</span>
                    <input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-md"
                    />
                  </div>
                )}
              </div>

              {/* 6 Real KPI Cards */}
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {[
                  {
                    label: 'Total Revenue Received',
                    value: formatMoney(metrics?.totalRevenueReceived ?? 0, currency),
                    note: `${metrics?.confirmedTransactionsCount ?? 0} confirmed transaction${(metrics?.confirmedTransactionsCount ?? 0) === 1 ? '' : 's'}`,
                    accent: 'text-emerald-800',
                    icon: Wallet,
                  },
                  {
                    label: 'Revenue This Month',
                    value: formatMoney(metrics?.revenueThisMonth ?? 0, currency),
                    note: 'Confirmed payments dated this calendar month',
                    accent: 'text-royal-900',
                    icon: CreditCard,
                  },
                  {
                    label: 'Outstanding Payments',
                    value: formatMoney(metrics?.outstandingPaymentsTotal ?? 0, currency),
                    note: `${metrics?.outstandingFeesCount ?? 0} fee record${(metrics?.outstandingFeesCount ?? 0) === 1 ? '' : 's'} awaiting settlement`,
                    accent: 'text-[#0F1E36]',
                    icon: FileText,
                  },
                  {
                    label: 'Overdue Payments',
                    value: formatMoney(metrics?.overduePaymentsTotal ?? 0, currency),
                    note: `${metrics?.overdueFeesCount ?? 0} fee record${(metrics?.overdueFeesCount ?? 0) === 1 ? '' : 's'} past due date`,
                    accent: 'text-rose-800',
                    icon: AlertCircle,
                  },
                  {
                    label: 'Students with Active Subscriptions',
                    value: String(metrics?.studentsWithActiveSubscriptions ?? 0),
                    note: 'Unique students with active monthly or semester fee plans',
                    accent: 'text-royal-800',
                    icon: Users,
                  },
                  {
                    label: 'Pending Verification',
                    value: String(metrics?.pendingVerificationCount ?? 0),
                    note: 'Unconfirmed transactions excluded from revenue totals',
                    accent: 'text-gold-700',
                    icon: CheckCircle2,
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.label}
                      className="bg-white border border-slate-200 rounded-lg p-5 flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs font-medium text-slate-500">{card.label}</p>
                        <p className={`text-2xl font-bold tracking-tight tabular-nums ${card.accent}`}>
                          {card.value}
                        </p>
                        <p className="text-[11px] text-slate-500">{card.note}</p>
                      </div>
                      <div className="w-9 h-9 rounded-md bg-slate-50 border border-slate-200/80 text-royal-800 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                  );
                })}
              </section>

              {/* Recent Transactions */}
              <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#0F1E36]">Recent Transactions</h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Calculated strictly from persisted payment records
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('payments')}
                    className="text-xs font-medium text-royal-800 hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>

                {recentTransactions.length === 0 ? (
                  <div className="p-8">
                    <EmptyState
                      title="No financial transactions recorded yet"
                      description="Assign a student fee under Fees & Subscriptions and record confirmed Bank Transfer, Cash, or approved offline payments to populate live revenue metrics."
                    />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2.5 px-5 font-semibold">Reference</th>
                          <th className="py-2.5 px-4 font-semibold">Student</th>
                          <th className="py-2.5 px-4 font-semibold">Method</th>
                          <th className="py-2.5 px-4 font-semibold">Date</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                          <th className="py-2.5 px-5 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {recentTransactions.map((t) => (
                          <tr key={t.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-5 font-mono text-[11px] font-medium text-royal-800 whitespace-nowrap">
                              {t.transactionRef}
                            </td>
                            <td className="py-3 px-4 font-medium text-[#0F1E36]">
                              {t.studentName}
                              <span className="block font-mono text-[10px] text-slate-500">
                                {t.studentAccountId}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-600">{t.paymentMethod}</td>
                            <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                              {t.paymentDate}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold text-[#0F1E36] whitespace-nowrap">
                              {formatMoney(t.amount, t.currency)}
                            </td>
                            <td className="py-3 px-5">
                              <TransactionStatusText status={t.status} />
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

          {/* FEES & SUBSCRIPTIONS TAB */}
          {tab === 'fees' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center gap-3 text-xs">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={feeSearch}
                    onChange={(e) => setFeeSearch(e.target.value)}
                    placeholder="Search student, ID, fee ref, course, or period..."
                    className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
                <select
                  value={feeSubFilter}
                  onChange={(e) => setFeeSubFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  <option value="">All Subscription Types</option>
                  <option value="Monthly">Monthly</option>
                  <option value="Semester">Four-Month Semester</option>
                </select>
                <select
                  value={feeStatusFilter}
                  onChange={(e) => setFeeStatusFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  <option value="">All Statuses</option>
                  {FEE_STATUS_LIST.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {filteredFees.length === 0 ? (
                <EmptyState
                  title="No student fee records found"
                  description="Assign a Monthly or Four-Month Semester tuition fee with a configurable amount to any student account."
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">Ref / Student</th>
                          <th className="py-2.5 px-4 font-semibold">Course &amp; Plan</th>
                          <th className="py-2.5 px-4 font-semibold">Due Date</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Payable</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Paid / Adj.</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Balance</th>
                          <th className="py-2.5 px-4 font-semibold">Status</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredFees.map((f) => (
                          <tr key={f.id} className="hover:bg-slate-50/70 align-top">
                            <td className="py-3 px-4">
                              <p className="font-mono text-[11px] font-semibold text-royal-800">
                                {f.referenceCode}
                              </p>
                              <p className="font-medium text-[#0F1E36]">{f.studentName}</p>
                              <p className="font-mono text-[10px] text-slate-500">
                                {f.studentAccountId}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-[#0F1E36]">{f.courseTitle}</p>
                              <p className="text-[11px] text-slate-500">
                                {f.subscriptionType} · {f.billingPeriod}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                              {f.dueDate}
                              {f.overdueDays > 0 && (
                                <span className="block text-rose-700 font-sans">
                                  {f.overdueDays} day{f.overdueDays === 1 ? '' : 's'} overdue
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-[#0F1E36] whitespace-nowrap">
                              {formatMoney(f.amountPayable, f.currency)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono whitespace-nowrap">
                              <span className="text-emerald-800 block">
                                {formatMoney(f.amountPaid, f.currency)}
                              </span>
                              {f.totalAdjustments > 0 && (
                                <span className="text-[10px] text-gold-700 block">
                                  −{formatMoney(f.totalAdjustments, f.currency)} adj.
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold text-[#0F1E36] whitespace-nowrap">
                              {formatMoney(f.outstandingBalance, f.currency)}
                            </td>
                            <td className="py-3 px-4">
                              <FeeStatusText status={f.paymentStatus} />
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                              {f.paymentStatus !== 'Paid' &&
                                f.paymentStatus !== 'Cancelled' &&
                                f.outstandingBalance > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => openRecordPayment(f)}
                                    className="px-2 py-1 text-[11px] font-semibold bg-royal-900 text-white rounded hover:bg-royal-800 cursor-pointer"
                                  >
                                    Pay
                                  </button>
                                )}
                              <button
                                type="button"
                                onClick={() => openEditFee(f)}
                                title="Edit fee record"
                                className="p-1 text-slate-600 hover:text-royal-900 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5 inline" />
                              </button>
                              {f.paymentStatus !== 'Cancelled' && f.outstandingBalance > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdjFee(f);
                                    setAdjForm({ type: 'Discount', amount: '', reason: '' });
                                    setAdjError(null);
                                  }}
                                  title="Record approved discount or adjustment"
                                  className="p-1 text-gold-700 hover:text-gold-600 cursor-pointer"
                                >
                                  <Percent className="w-3.5 h-3.5 inline" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  handleViewStudentHistory(f.studentId, f.studentName, f.studentAccountId)
                                }
                                title="View student payment history"
                                className="p-1 text-slate-600 hover:text-royal-900 cursor-pointer"
                              >
                                <History className="w-3.5 h-3.5 inline" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PAYMENT RECORDS TAB */}
          {tab === 'payments' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center gap-3 text-xs">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={txnSearch}
                    onChange={(e) => setTxnSearch(e.target.value)}
                    placeholder="Search txn ref, receipt #, student, or external reference..."
                    className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
                <select
                  value={txnMethodFilter}
                  onChange={(e) => setTxnMethodFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  <option value="">All Methods</option>
                  {settings.paymentMethods.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  value={txnStatusFilter}
                  onChange={(e) => setTxnStatusFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  <option value="">All Statuses</option>
                  {TRANSACTION_STATUS_LIST.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {filteredTransactions.length === 0 ? (
                <EmptyState
                  title="No payment records yet"
                  description="Record confirmed or pending-verification offline payments against student fee records to issue official receipts."
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">Transaction / Receipt</th>
                          <th className="py-2.5 px-4 font-semibold">Student &amp; Period</th>
                          <th className="py-2.5 px-4 font-semibold">Method / Ext. Ref</th>
                          <th className="py-2.5 px-4 font-semibold">Date / Recorded By</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                          <th className="py-2.5 px-4 font-semibold">Status</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredTransactions.map((t) => (
                          <tr key={t.id} className="hover:bg-slate-50/70 align-top">
                            <td className="py-3 px-4">
                              <p className="font-mono text-[11px] font-semibold text-royal-800">
                                {t.transactionRef}
                              </p>
                              <p className="font-mono text-[10px] text-slate-500">
                                {t.receiptNumber || 'No receipt issued'}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-[#0F1E36]">{t.studentName}</p>
                              <p className="text-[11px] text-slate-500">
                                {t.studentAccountId} · {t.billingPeriod}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="text-[#0F1E36]">{t.paymentMethod}</p>
                              {t.externalReference && (
                                <p className="font-mono text-[10px] text-slate-500">
                                  {t.externalReference}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-mono text-[11px] text-slate-600">{t.paymentDate}</p>
                              <p className="text-[10px] text-slate-500 truncate max-w-[150px]">
                                {t.recordedBy}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold text-[#0F1E36] whitespace-nowrap">
                              {formatMoney(t.amount, t.currency)}
                            </td>
                            <td className="py-3 px-4">
                              <TransactionStatusText status={t.status} />
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                              {t.status === 'Confirmed' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleViewReceipt(t.id)}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-royal-50 text-royal-900 border border-royal-200 rounded hover:bg-royal-100 cursor-pointer"
                                  >
                                    <Receipt className="w-3 h-3" />
                                    Receipt
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStatusModalTxn({ txn: t, targetStatus: 'Refunded' });
                                      setStatusReason('');
                                    }}
                                    className="text-[11px] font-medium text-amber-800 hover:underline cursor-pointer"
                                  >
                                    Refund
                                  </button>
                                </>
                              )}
                              {t.status === 'Pending Verification' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStatusModalTxn({ txn: t, targetStatus: 'Confirmed' });
                                      setStatusReason('');
                                    }}
                                    className="px-2 py-1 text-[11px] font-semibold bg-emerald-800 text-white rounded hover:bg-emerald-700 cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStatusModalTxn({ txn: t, targetStatus: 'Cancelled' });
                                      setStatusReason('');
                                    }}
                                    className="text-[11px] font-medium text-rose-700 hover:underline cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* OUTSTANDING PAYMENTS TAB */}
          {tab === 'outstanding' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center gap-3 text-xs">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={outSearch}
                    onChange={(e) => setOutSearch(e.target.value)}
                    placeholder="Search student name, ID, or fee reference..."
                    className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
                <select
                  value={outStatusFilter}
                  onChange={(e) => setOutStatusFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  <option value="">Unpaid / Partially Paid / Overdue</option>
                  <option value="Unpaid">Unpaid</option>
                  <option value="Partially Paid">Partially Paid</option>
                  <option value="Overdue">Overdue</option>
                </select>
                <div className="inline-flex items-center gap-1.5">
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
                  <select
                    value={outSortBy}
                    onChange={(e) =>
                      setOutSortBy(e.target.value as 'dueDate' | 'balance' | 'overdueDays')
                    }
                    className="px-3 py-2 bg-white border border-slate-300 rounded-md"
                  >
                    <option value="overdueDays">Sort: Most Overdue</option>
                    <option value="balance">Sort: Highest Balance</option>
                    <option value="dueDate">Sort: Earliest Due Date</option>
                  </select>
                </div>
              </div>

              {outstandingRows.length === 0 ? (
                <EmptyState
                  title="No outstanding payments"
                  description="There are currently no unpaid, partially paid, or overdue fee records matching your filters."
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">Student</th>
                          <th className="py-2.5 px-4 font-semibold">Subscription</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Fee Amount</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Amount Paid</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Balance</th>
                          <th className="py-2.5 px-4 font-semibold">Due Date / Overdue</th>
                          <th className="py-2.5 px-4 font-semibold">Status</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {outstandingRows.map((f) => (
                          <tr key={f.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4">
                              <p className="font-medium text-[#0F1E36]">{f.studentName}</p>
                              <p className="font-mono text-[10px] text-slate-500">
                                {f.studentAccountId} · {f.referenceCode}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              {f.subscriptionType}
                              <span className="block text-[11px] text-slate-500">
                                {f.billingPeriod}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-slate-700 whitespace-nowrap">
                              {formatMoney(f.amountPayable, f.currency)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-emerald-800 whitespace-nowrap">
                              {formatMoney(f.amountPaid, f.currency)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold text-rose-800 whitespace-nowrap">
                              {formatMoney(f.outstandingBalance, f.currency)}
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap">
                              {f.dueDate}
                              <span
                                className={`block font-sans ${
                                  f.overdueDays > 0 ? 'text-rose-700 font-semibold' : 'text-slate-500'
                                }`}
                              >
                                {f.overdueDays > 0
                                  ? `${f.overdueDays} day${f.overdueDays === 1 ? '' : 's'} overdue`
                                  : 'Not yet overdue'}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <FeeStatusText status={f.paymentStatus} />
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleViewStudentHistory(f.studentId, f.studentName, f.studentAccountId)
                                }
                                className="text-[11px] font-medium text-royal-800 hover:underline cursor-pointer"
                              >
                                History
                              </button>
                              <button
                                type="button"
                                onClick={() => openRecordPayment(f)}
                                className="px-2.5 py-1 text-[11px] font-semibold bg-royal-900 text-white rounded hover:bg-royal-800 cursor-pointer"
                              >
                                Record Payment
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* REPORTS TAB */}
          {tab === 'reports' && adminAuthToken && (
            <FinancialReportsTab token={adminAuthToken} students={students} />
          )}

          {/* ACTIVITY HISTORY TAB */}
          {tab === 'history' && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden text-xs">
              <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
                <h2 className="font-semibold text-[#0F1E36]">Financial Administrative Activity History</h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Chronological audit log of fee assignments, edits, discounts/adjustments, payments, refunds, and settings changes
                </p>
              </div>
              {auditLogs.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    title="No financial activity logged yet"
                    description="Every fee creation, discount reason, payment confirmation, refund, and settings change will be logged here."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                        <th className="py-2.5 px-4 font-semibold">Action</th>
                        <th className="py-2.5 px-4 font-semibold">Target</th>
                        <th className="py-2.5 px-4 font-semibold">Details</th>
                        <th className="py-2.5 px-4 font-semibold">Actor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                            {formatDateTimeShort(log.timestamp)}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-royal-900 whitespace-nowrap">
                            {log.action}
                          </td>
                          <td className="py-2.5 px-4 text-[#0F1E36]">{log.targetLabel}</td>
                          <td className="py-2.5 px-4 text-slate-600 max-w-md">{log.details}</td>
                          <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">{log.actor}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* CREATE / EDIT FEE MODAL */}
      {feeModalOpen && (
        <div className="no-print fixed inset-0 z-50 bg-[#0A1B38]/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">
                {editingFee ? `Edit Fee — ${editingFee.referenceCode}` : 'Assign Student Fee'}
              </h2>
              <button type="button" onClick={() => setFeeModalOpen(false)} className="text-slate-500 hover:text-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveFee} className="p-5 space-y-3.5 text-xs">
              {!editingFee && (
                <>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Student *</label>
                    <select
                      required
                      value={feeForm.studentId}
                      onChange={(e) => setFeeForm((f) => ({ ...f, studentId: e.target.value }))}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                    >
                      <option value="">Select student...</option>
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.fullName} ({s.accountId})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Enrolled Course / Programme *</label>
                    <select
                      required
                      value={feeForm.courseId}
                      onChange={(e) => setFeeForm((f) => ({ ...f, courseId: e.target.value }))}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                    >
                      <option value="">Select course...</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title} ({c.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Subscription Type *</label>
                  <select
                    value={feeForm.subscriptionType}
                    onChange={(e) =>
                      setFeeForm((f) => ({ ...f, subscriptionType: e.target.value as SubscriptionType }))
                    }
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                  >
                    <option value="Monthly">Monthly Subscription</option>
                    <option value="Semester">Four-Month Semester</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Amount Payable ({currency}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={feeForm.amountPayable}
                    onChange={(e) => setFeeForm((f) => ({ ...f, amountPayable: e.target.value }))}
                    placeholder="Enter fee amount"
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Billing Period *</label>
                  <input
                    type="text"
                    required
                    value={feeForm.billingPeriod}
                    onChange={(e) => setFeeForm((f) => ({ ...f, billingPeriod: e.target.value }))}
                    placeholder={
                      feeForm.subscriptionType === 'Semester'
                        ? 'e.g. Semester 1 (Jan–Apr)'
                        : 'e.g. January 2027'
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Payment Due Date *</label>
                  <input
                    type="date"
                    required
                    value={feeForm.dueDate}
                    onChange={(e) => setFeeForm((f) => ({ ...f, dueDate: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              {!editingFee && feeForm.subscriptionType === 'Semester' && semesters.length > 0 && (
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Link to Academic Semester (optional)</label>
                  <select
                    value={feeForm.semesterId}
                    onChange={(e) => setFeeForm((f) => ({ ...f, semesterId: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                  >
                    <option value="">None</option>
                    {semesters.map((sem) => (
                      <option key={sem.id} value={sem.id}>
                        {sem.name} ({sem.startDate} to {sem.endDate})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="font-medium text-slate-700">Internal Notes (optional)</label>
                <textarea
                  rows={2}
                  value={feeForm.notes}
                  onChange={(e) => setFeeForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              {feeFormError && (
                <p className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800">{feeFormError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFeeModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingFee}
                  className="px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                >
                  {savingFee ? 'Saving...' : editingFee ? 'Save Changes' : 'Create Fee Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DISCOUNT / ADJUSTMENT MODAL */}
      {adjFee && (
        <div className="no-print fixed inset-0 z-50 bg-[#0A1B38]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">
                Record Approved Adjustment
              </h2>
              <button type="button" onClick={() => setAdjFee(null)} className="text-slate-500 hover:text-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAdjustment} className="p-5 space-y-3.5 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-0.5">
                <p className="font-semibold text-[#0F1E36]">
                  {adjFee.studentName} ({adjFee.referenceCode})
                </p>
                <p className="text-slate-600">
                  Remaining Balance:{' '}
                  <strong className="font-mono">{formatMoney(adjFee.outstandingBalance, adjFee.currency)}</strong>
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Type *</label>
                  <select
                    value={adjForm.type}
                    onChange={(e) => setAdjForm((a) => ({ ...a, type: e.target.value as AdjustmentType }))}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                  >
                    {ADJUSTMENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Amount ({adjFee.currency}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={adjForm.amount}
                    onChange={(e) => setAdjForm((a) => ({ ...a, amount: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="font-medium text-slate-700">Reason (mandatory &amp; audited) *</label>
                <textarea
                  rows={3}
                  required
                  value={adjForm.reason}
                  onChange={(e) => setAdjForm((a) => ({ ...a, reason: e.target.value }))}
                  placeholder="Provide the approval justification..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
              {adjError && (
                <p className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800">{adjError}</p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjFee(null)}
                  className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAdj}
                  className="px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                >
                  {savingAdj ? 'Saving...' : 'Apply Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECORD PAYMENT MODAL */}
      {isPayModalOpen && (
        <div className="no-print fixed inset-0 z-50 bg-[#0A1B38]/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Record Payment</h2>
              <button
                type="button"
                onClick={() => {
                  setPayModalFee(null);
                  setPayForm((p) => ({ ...p, feeId: '' }));
                }}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePayment} className="p-5 space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="font-medium text-slate-700">Student Fee Record *</label>
                <select
                  required
                  value={payForm.feeId === '__new__' ? '' : payForm.feeId}
                  onChange={(e) => {
                    const target = fees.find((f) => f.id === e.target.value);
                    setPayModalFee(target || null);
                    setPayForm((p) => ({
                      ...p,
                      feeId: e.target.value,
                      amount: target ? String(target.outstandingBalance) : p.amount,
                    }));
                  }}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  <option value="">Select open fee record...</option>
                  {fees
                    .filter((f) => f.paymentStatus !== 'Paid' && f.paymentStatus !== 'Cancelled' && f.outstandingBalance > 0)
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.referenceCode} — {f.studentName} (Bal: {formatMoney(f.outstandingBalance, f.currency)})
                      </option>
                    ))}
                </select>
              </div>

              {selectedPayFeeObj && (
                <div className="p-3 rounded-lg bg-royal-50/70 border border-royal-100 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-royal-900">{selectedPayFeeObj.studentName}</p>
                    <p className="text-[11px] text-slate-600">{selectedPayFeeObj.courseTitle} · {selectedPayFeeObj.billingPeriod}</p>
                  </div>
                  <p className="font-mono font-bold text-royal-900">
                    {formatMoney(selectedPayFeeObj.outstandingBalance, selectedPayFeeObj.currency)}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">
                    Amount ({selectedPayFeeObj?.currency || currency}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={payForm.amount}
                    onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Payment Date *</label>
                  <input
                    type="date"
                    required
                    value={payForm.paymentDate}
                    onChange={(e) => setPayForm((p) => ({ ...p, paymentDate: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Payment Method *</label>
                  <select
                    value={payForm.paymentMethod}
                    onChange={(e) => setPayForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                  >
                    {offlineMethods.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Transaction Status *</label>
                  <select
                    value={payForm.status}
                    onChange={(e) =>
                      setPayForm((p) => ({
                        ...p,
                        status: e.target.value as 'Confirmed' | 'Pending Verification',
                      }))
                    }
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                  >
                    <option value="Confirmed">Confirmed (Issue Receipt)</option>
                    <option value="Pending Verification">Pending Verification</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-medium text-slate-700">External Reference / Bank Slip No. (duplicate-checked)</label>
                <input
                  type="text"
                  value={payForm.externalReference}
                  onChange={(e) => setPayForm((p) => ({ ...p, externalReference: e.target.value }))}
                  placeholder="Optional bank transfer reference or receipt book number"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              <div className="space-y-1">
                <label className="font-medium text-slate-700">Notes (optional)</label>
                <textarea
                  rows={2}
                  value={payForm.notes}
                  onChange={(e) => setPayForm((p) => ({ ...p, notes: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              <p className="text-[11px] text-slate-500">
                Never enter payment card numbers, CVVs, or banking passwords. Duplicate external references and duplicate form submissions are blocked automatically.
              </p>

              {payError && (
                <p className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-800">{payError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPayModalFee(null);
                    setPayForm((p) => ({ ...p, feeId: '' }));
                  }}
                  className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPay || !payForm.feeId || payForm.feeId === '__new__'}
                  className="px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                >
                  {savingPay ? 'Processing...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM / REFUND / CANCEL MODAL */}
      {statusModalTxn && (
        <div className="no-print fixed inset-0 z-50 bg-[#0A1B38]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">
                Mark Transaction {statusModalTxn.targetStatus}
              </h2>
              <button type="button" onClick={() => setStatusModalTxn(null)} className="text-slate-500 hover:text-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUpdateTxnStatus} className="p-5 space-y-3.5 text-xs">
              <p className="text-slate-600">
                Transaction <span className="font-mono font-semibold text-[#0F1E36]">{statusModalTxn.txn.transactionRef}</span> (
                <span className="font-mono">{formatMoney(statusModalTxn.txn.amount, statusModalTxn.txn.currency)}</span>) for{' '}
                <strong>{statusModalTxn.txn.studentName}</strong>.
              </p>
              {(statusModalTxn.targetStatus === 'Refunded' || statusModalTxn.targetStatus === 'Cancelled') && (
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Reason (required) *</label>
                  <textarea
                    rows={3}
                    required
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    placeholder="Document the reason for this refund or cancellation..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStatusModalTxn(null)}
                  className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStatus}
                  className="px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                >
                  {savingStatus ? 'Updating...' : `Confirm ${statusModalTxn.targetStatus}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STUDENT PAYMENT HISTORY MODAL */}
      {historyModal && (
        <div className="no-print fixed inset-0 z-50 bg-[#0A1B38]/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-3xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">
                  Payment History — {historyModal.studentName}
                </h2>
                <p className="font-mono text-[11px] text-royal-800">{historyModal.studentAccountId}</p>
              </div>
              <button type="button" onClick={() => setHistoryModal(null)} className="text-slate-500 hover:text-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
              {historyModal.loading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
                  Loading complete payment history...
                </div>
              ) : (
                <>
                  {historyModal.totals && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                        <p className="text-[11px] text-slate-500">Total Billed</p>
                        <p className="font-mono font-bold text-[#0F1E36]">
                          {formatMoney(historyModal.totals.totalBilled, historyModal.currency)}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                        <p className="text-[11px] text-slate-500">Confirmed Paid</p>
                        <p className="font-mono font-bold text-emerald-800">
                          {formatMoney(historyModal.totals.totalPaid, historyModal.currency)}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                        <p className="text-[11px] text-slate-500">Adjustments</p>
                        <p className="font-mono font-bold text-gold-700">
                          {formatMoney(historyModal.totals.totalAdjustments, historyModal.currency)}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                        <p className="text-[11px] text-slate-500">Outstanding</p>
                        <p className="font-mono font-bold text-rose-800">
                          {formatMoney(historyModal.totals.totalOutstanding, historyModal.currency)}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <h3 className="font-semibold text-[#0F1E36]">Transactions ({historyModal.transactions.length})</h3>
                    {historyModal.transactions.length === 0 ? (
                      <p className="text-slate-500">No payments recorded for this student yet.</p>
                    ) : (
                      <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                        {historyModal.transactions.map((t) => (
                          <div key={t.id} className="p-3 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-mono text-[11px] font-semibold text-royal-800">
                                {t.transactionRef} · {t.paymentDate}
                              </p>
                              <p className="text-slate-600">{t.paymentMethod} · {t.billingPeriod}</p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-mono font-semibold text-[#0F1E36]">
                                {formatMoney(t.amount, t.currency)}
                              </span>
                              <TransactionStatusText status={t.status} />
                              {t.status === 'Confirmed' && (
                                <button
                                  type="button"
                                  onClick={() => handleViewReceipt(t.id)}
                                  className="text-royal-800 hover:underline font-medium cursor-pointer"
                                >
                                  Receipt
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FINANCE SETTINGS MODAL */}
      {settingsModalOpen && (
        <div className="no-print fixed inset-0 z-50 bg-[#0A1B38]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Financial Settings</h2>
              <button type="button" onClick={() => setSettingsModalOpen(false)} className="text-slate-500 hover:text-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSettings} className="p-5 space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="font-medium text-slate-700">Default Currency (3-letter ISO code)</label>
                <input
                  type="text"
                  maxLength={3}
                  required
                  value={settingsForm.currency}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, currency: e.target.value.toUpperCase() }))}
                  placeholder="NGN, USD, GBP, EUR..."
                  className="w-full px-3 py-2 font-mono uppercase border border-slate-300 rounded-md"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-slate-700">Accepted Payment Methods (comma-separated)</label>
                <input
                  type="text"
                  required
                  value={settingsForm.paymentMethodsText}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, paymentMethodsText: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-slate-700">Official Receipt Footer Note</label>
                <textarea
                  rows={3}
                  value={settingsForm.receiptFooterNote}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, receiptFooterNote: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSettingsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                >
                  {savingSettings ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* OFFICIAL RECEIPT MODAL */}
      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}
