export type SubscriptionType = 'Monthly' | 'Semester';

export type FeePaymentStatus =
  | 'Unpaid'
  | 'Partially Paid'
  | 'Paid'
  | 'Overdue'
  | 'Pending Verification'
  | 'Refunded'
  | 'Cancelled';

export type TransactionStatus =
  | 'Confirmed'
  | 'Pending Verification'
  | 'Refunded'
  | 'Cancelled';

export type AdjustmentType =
  | 'Discount'
  | 'Scholarship'
  | 'Fee Reduction'
  | 'Waiver'
  | 'Other Adjustment';

export interface FeeAdjustmentRecord {
  id: string;
  type: AdjustmentType;
  amount: number;
  reason: string;
  approvedBy: string;
  recordedAt: string;
}

export interface EnrichedFeeRecord {
  id: string;
  referenceCode: string;
  studentId: string;
  studentAccountId: string;
  studentName: string;
  studentEmail: string;
  courseId: string;
  courseTitle: string;
  courseCode: string;
  semesterId: string | null;
  semesterName: string | null;
  subscriptionType: SubscriptionType;
  billingPeriod: string;
  amountPayable: number;
  currency: string;
  dueDate: string;
  adjustments: FeeAdjustmentRecord[];
  totalAdjustments: number;
  amountPaid: number;
  outstandingBalance: number;
  paymentStatus: FeePaymentStatus;
  overdueDays: number;
  cancelledReason?: string;
  notes: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface EnrichedTransactionRecord {
  id: string;
  transactionRef: string;
  receiptNumber: string | null;
  feeId: string;
  feeReferenceCode: string;
  studentId: string;
  studentAccountId: string;
  studentName: string;
  courseTitle: string;
  subscriptionType: string;
  amount: number;
  currency: string;
  paymentDate: string;
  paymentMethod: string;
  externalReference: string;
  billingPeriod: string;
  description: string;
  status: TransactionStatus;
  recordedBy: string;
  confirmedBy: string | null;
  confirmedAt: string | null;
  refundReason?: string;
  refundedBy?: string;
  refundedAt?: string;
  cancelledReason?: string;
  cancelledBy?: string;
  cancelledAt?: string;
  balanceAfterPayment: number | null;
  currentFeeBalance: number | null;
  currentFeeStatus: FeePaymentStatus | null;
  notes: string;
  source: 'offline_admin' | 'online_provider';
  createdAt: string;
  updatedAt: string;
}

export interface FinanceReceipt {
  receiptNumber: string;
  transactionRef: string;
  externalReference: string;
  studentId: string;
  studentAccountId: string;
  studentName: string;
  courseTitle: string;
  subscriptionType: string;
  billingPeriod: string;
  description: string;
  amountReceived: number;
  currency: string;
  paymentDate: string;
  paymentMethod: string;
  remainingBalance: number;
  confirmedBy: string;
  confirmedAt: string;
  footerNote: string;
}

export interface FinanceSettings {
  currency: string;
  paymentMethods: string[];
  receiptFooterNote: string;
}

export interface OnlinePaymentProviderStatus {
  configured: boolean;
  providers: string[];
  mode: 'configured' | 'not_configured';
  message: string;
}

export interface FinanceOverviewMetrics {
  currency: string;
  totalRevenueReceived: number;
  revenueThisMonth: number;
  outstandingPaymentsTotal: number;
  outstandingFeesCount: number;
  overduePaymentsTotal: number;
  overdueFeesCount: number;
  studentsWithActiveSubscriptions: number;
  confirmedTransactionsCount: number;
  pendingVerificationCount: number;
}

export interface FinanceDirectoryStudent {
  id: string;
  accountId: string;
  fullName: string;
  email: string;
  selectedCourseIds: string[];
}

export interface FinanceDirectoryCourse {
  id: string;
  code: string;
  title: string;
  category: string;
  active: boolean;
}

export interface FinanceDirectorySemester {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
}

export interface FinanceAuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  targetType: 'fee' | 'payment' | 'adjustment' | 'settings' | 'report';
  targetId: string;
  targetLabel: string;
  details: string;
}

export interface FinanceReportData {
  ok: boolean;
  currency: string;
  generatedAt: string;
  filters: {
    dateFrom: string;
    dateTo: string;
    studentId: string;
    subscriptionType: string;
    status: string;
  };
  summary: {
    totalRevenue: number;
    totalRefunded: number;
    totalAdjustments: number;
    totalOutstanding: number;
    totalOverdue: number;
    confirmedCount: number;
    outstandingCount: number;
    overdueCount: number;
  };
  monthlyRevenue: Array<{ month: string; amount: number }>;
  semesterRevenue: Array<{ name: string; count: number; amount: number }>;
  paymentMethods: Array<{ method: string; count: number; amount: number }>;
  outstandingFees: EnrichedFeeRecord[];
  overdueFees: EnrichedFeeRecord[];
  transactions: EnrichedTransactionRecord[];
  refunds: EnrichedTransactionRecord[];
  adjustments: Array<{
    feeReferenceCode: string;
    studentName: string;
    studentAccountId: string;
    type: string;
    amount: number;
    reason: string;
    approvedBy: string;
    recordedAt: string;
  }>;
}

export const FEE_STATUS_LIST: FeePaymentStatus[] = [
  'Unpaid',
  'Partially Paid',
  'Paid',
  'Overdue',
  'Pending Verification',
  'Refunded',
  'Cancelled',
];

export const TRANSACTION_STATUS_LIST: TransactionStatus[] = [
  'Confirmed',
  'Pending Verification',
  'Refunded',
  'Cancelled',
];

export const ADJUSTMENT_TYPES: AdjustmentType[] = [
  'Discount',
  'Scholarship',
  'Fee Reduction',
  'Waiver',
  'Other Adjustment',
];

export function formatMoney(amount: number, currency = 'NGN'): string {
  const safeAmount = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  try {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: currency || 'NGN',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount);
  } catch {
    return `${currency} ${safeAmount.toFixed(2)}`;
  }
}

export function generateIdempotencyKey(prefix = 'pay'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}
