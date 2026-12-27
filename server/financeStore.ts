import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'finance-store.json');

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

export type AdjustmentType = 'Discount' | 'Scholarship' | 'Fee Reduction' | 'Waiver' | 'Other Adjustment';

export interface FeeAdjustmentRecord {
  id: string;
  type: AdjustmentType;
  amount: number; // positive number subtracted from payable amount
  reason: string;
  approvedBy: string;
  recordedAt: string;
}

export interface StudentFeeRecord {
  id: string;
  referenceCode: string; // QAI-FEE-YYYY-XXXX
  studentId: string;
  courseId: string;
  semesterId: string | null;
  subscriptionType: SubscriptionType;
  billingPeriod: string; // e.g. "January 2027" or "Semester 1 (Jan–Apr 2027)"
  amountPayable: number;
  currency: string;
  dueDate: string; // YYYY-MM-DD
  adjustments: FeeAdjustmentRecord[];
  // Derived automatically from confirmed transactions and approved adjustments:
  totalAdjustments: number;
  amountPaid: number;
  outstandingBalance: number;
  paymentStatus: FeePaymentStatus;
  cancelledReason?: string;
  notes: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentTransactionRecord {
  id: string;
  transactionRef: string; // QAI-TXN-YYYY-XXXX
  receiptNumber: string | null; // QAI-RCP-YYYY-XXXX (generated only when Confirmed)
  feeId: string;
  studentId: string;
  amount: number;
  currency: string;
  paymentDate: string; // YYYY-MM-DD
  paymentMethod: string; // Bank Transfer, Online Payment, Cash, or custom configured method
  externalReference: string; // Bank slip / transfer ref / provider reference (duplicate checked)
  idempotencyKey: string | null;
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
  notes: string;
  source: 'offline_admin' | 'online_provider';
  createdAt: string;
  updatedAt: string;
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

export interface FinanceSettings {
  currency: string; // Configurable ISO currency code (e.g. NGN, USD, GBP, EUR)
  paymentMethods: string[]; // Configurable list of accepted methods
  receiptFooterNote: string;
}

export interface FinanceStoreData {
  counters: {
    fees: Record<string, number>;
    transactions: Record<string, number>;
    receipts: Record<string, number>;
  };
  settings: FinanceSettings;
  fees: StudentFeeRecord[];
  transactions: PaymentTransactionRecord[];
  auditLogs: FinanceAuditLogEntry[];
}

export const DEFAULT_PAYMENT_METHODS = ['Bank Transfer', 'Online Payment', 'Cash'];

const DEFAULT_STORE: FinanceStoreData = {
  counters: {
    fees: {},
    transactions: {},
    receipts: {},
  },
  settings: {
    currency: 'NGN',
    paymentMethods: [...DEFAULT_PAYMENT_METHODS],
    receiptFooterNote:
      'Thank you for supporting Qur’an memorization and Islamic education at QAARI Ally Institute. Please retain this receipt for your records.',
  },
  fees: [],
  transactions: [],
  auditLogs: [],
};

// Keys that must never be accepted or stored in financial payloads (PCI/credential hygiene).
const FORBIDDEN_SECRET_KEYS = new Set([
  'cardnumber',
  'card_number',
  'ccnumber',
  'cvv',
  'cvc',
  'securitycode',
  'pin',
  'expiry',
  'expirymonth',
  'expiryyear',
  'cardexpiry',
  'password',
  'bankpassword',
]);

export function containsForbiddenCardData(obj: unknown, depth = 0): boolean {
  if (!obj || typeof obj !== 'object' || depth > 4) return false;
  if (Array.isArray(obj)) {
    return obj.some((item) => containsForbiddenCardData(item, depth + 1));
  }
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (FORBIDDEN_SECRET_KEYS.has(key.toLowerCase().replace(/[^a-z0-9_]/g, ''))) {
      return true;
    }
    if (value && typeof value === 'object' && containsForbiddenCardData(value, depth + 1)) {
      return true;
    }
  }
  return false;
}

export function toMinorUnits(amount: number): number {
  return Math.round((Number(amount) || 0) * 100);
}

export function fromMinorUnits(minor: number): number {
  return Math.round(minor) / 100;
}

export function isValidMoneyAmount(value: unknown): value is number {
  if (typeof value === 'string') {
    if (!value.trim()) return false;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 && parsed <= 100_000_000;
  }
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 100_000_000;
}

export function normalizeMoney(value: unknown): number {
  const num = typeof value === 'string' ? Number(value) : Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return fromMinorUnits(Math.round(num * 100));
}

export function isValidDateYmd(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return false;
  const d = new Date(`${value.trim()}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value.trim();
}

export function getTodayYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

export function computeOverdueDays(dueDate: string, status: FeePaymentStatus, refDateYmd = getTodayYmd()): number {
  if (status === 'Paid' || status === 'Cancelled' || status === 'Refunded') return 0;
  if (!isValidDateYmd(dueDate)) return 0;
  const dueMs = Date.parse(`${dueDate}T00:00:00Z`);
  const refMs = Date.parse(`${refDateYmd}T00:00:00Z`);
  if (refMs <= dueMs) return 0;
  return Math.floor((refMs - dueMs) / (24 * 60 * 60 * 1000));
}

function ensureSafeStorePath(): string {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Finance store path escapes allowed data directory.');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  return STORE_PATH;
}

export function loadFinanceStore(): FinanceStoreData {
  const safePath = ensureSafeStorePath();
  if (!fs.existsSync(safePath)) {
    return structuredClone(DEFAULT_STORE);
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(safePath, 'utf8')) as Partial<FinanceStoreData>;
    const settings: FinanceSettings = {
      currency:
        typeof parsed.settings?.currency === 'string' && /^[A-Z]{3}$/.test(parsed.settings.currency.toUpperCase())
          ? parsed.settings.currency.toUpperCase()
          : DEFAULT_STORE.settings.currency,
      paymentMethods:
        Array.isArray(parsed.settings?.paymentMethods) && parsed.settings.paymentMethods.length > 0
          ? parsed.settings.paymentMethods.map((m) => String(m).trim()).filter(Boolean)
          : [...DEFAULT_PAYMENT_METHODS],
      receiptFooterNote:
        typeof parsed.settings?.receiptFooterNote === 'string'
          ? parsed.settings.receiptFooterNote
          : DEFAULT_STORE.settings.receiptFooterNote,
    };
    return {
      counters: {
        fees: parsed.counters?.fees && typeof parsed.counters.fees === 'object' ? parsed.counters.fees : {},
        transactions:
          parsed.counters?.transactions && typeof parsed.counters.transactions === 'object'
            ? parsed.counters.transactions
            : {},
        receipts:
          parsed.counters?.receipts && typeof parsed.counters.receipts === 'object' ? parsed.counters.receipts : {},
      },
      settings,
      fees: Array.isArray(parsed.fees) ? parsed.fees : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
  } catch {
    return structuredClone(DEFAULT_STORE);
  }
}

export function saveFinanceStore(store: FinanceStoreData): void {
  const safePath = ensureSafeStorePath();
  const tmpPath = path.resolve(DATA_DIR, `finance-store.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Temp finance store path escapes allowed data directory.');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, safePath);
}

function nextAnnualSequence(map: Record<string, number>, prefix: string): string {
  const year = String(new Date().getUTCFullYear());
  const next = Number(map[year] || 0) + 1;
  map[year] = next;
  return `${prefix}-${year}-${String(next).padStart(4, '0')}`;
}

export function generateFeeReference(store: FinanceStoreData): string {
  return nextAnnualSequence(store.counters.fees, 'QAI-FEE');
}

export function generateTransactionReference(store: FinanceStoreData): string {
  return nextAnnualSequence(store.counters.transactions, 'QAI-TXN');
}

export function generateReceiptNumber(store: FinanceStoreData): string {
  return nextAnnualSequence(store.counters.receipts, 'QAI-RCP');
}

export function appendFinanceAudit(
  store: FinanceStoreData,
  actor: string,
  action: string,
  targetType: FinanceAuditLogEntry['targetType'],
  targetId: string,
  targetLabel: string,
  details: string
): void {
  store.auditLogs.unshift({
    id: `faud-${crypto.randomUUID()}`,
    timestamp: new Date().toISOString(),
    actor,
    action,
    targetType,
    targetId,
    targetLabel,
    details,
  });
  if (store.auditLogs.length > 500) {
    store.auditLogs = store.auditLogs.slice(0, 500);
  }
}

/**
 * Authoritative balance & payment status recalculation for a fee record.
 * Formula: Outstanding Balance = Amount Payable − Confirmed Payments − Approved Adjustments.
 * Pending Verification, Refunded, and Cancelled transactions NEVER count as confirmed payments.
 * Never mutates student accountStatus or academicStatus.
 */
export function recalculateFeeRecord(
  store: FinanceStoreData,
  fee: StudentFeeRecord,
  refDateYmd = getTodayYmd()
): StudentFeeRecord {
  const payableMinor = toMinorUnits(fee.amountPayable);
  const adjustmentsMinor = (fee.adjustments || []).reduce((sum, adj) => sum + toMinorUnits(adj.amount), 0);
  const relatedTxns = store.transactions.filter((t) => t.feeId === fee.id);

  const confirmedMinor = relatedTxns
    .filter((t) => t.status === 'Confirmed')
    .reduce((sum, t) => sum + toMinorUnits(t.amount), 0);

  const hasPendingVerification = relatedTxns.some((t) => t.status === 'Pending Verification');
  const hasRefunded = relatedTxns.some((t) => t.status === 'Refunded');

  const rawBalanceMinor = payableMinor - confirmedMinor - adjustmentsMinor;
  const outstandingMinor = Math.max(0, rawBalanceMinor);

  fee.totalAdjustments = fromMinorUnits(adjustmentsMinor);
  fee.amountPaid = fromMinorUnits(confirmedMinor);
  fee.outstandingBalance = fromMinorUnits(outstandingMinor);

  if (fee.paymentStatus === 'Cancelled') {
    // Preserve explicit Cancelled state on the fee record.
    return fee;
  }

  const netDueMinor = Math.max(0, payableMinor - adjustmentsMinor);

  if (confirmedMinor === 0 && hasRefunded && !hasPendingVerification) {
    fee.paymentStatus = 'Refunded';
  } else if (netDueMinor === 0 || outstandingMinor === 0) {
    fee.paymentStatus = 'Paid';
  } else if (confirmedMinor === 0 && hasPendingVerification) {
    fee.paymentStatus = 'Pending Verification';
  } else if (isValidDateYmd(fee.dueDate) && refDateYmd > fee.dueDate) {
    fee.paymentStatus = 'Overdue';
  } else if (confirmedMinor > 0) {
    fee.paymentStatus = 'Partially Paid';
  } else {
    fee.paymentStatus = 'Unpaid';
  }

  return fee;
}

export function recalculateAllFees(store: FinanceStoreData, refDateYmd = getTodayYmd()): void {
  for (const fee of store.fees) {
    recalculateFeeRecord(store, fee, refDateYmd);
  }
}

export function getOnlinePaymentProviderStatus() {
  const stripeConfigured = Boolean((process.env.STRIPE_SECRET_KEY || '').trim());
  const paystackConfigured = Boolean((process.env.PAYSTACK_SECRET_KEY || '').trim());
  const providers: string[] = [];
  if (stripeConfigured) providers.push('Stripe');
  if (paystackConfigured) providers.push('Paystack');
  return {
    configured: providers.length > 0,
    providers,
    mode: providers.length > 0 ? 'configured' : ('not_configured' as const),
    message:
      providers.length > 0
        ? `Online payment gateway configured: ${providers.join(', ')}.`
        : 'Online payment gateway credentials are not yet configured in server secrets. Only authorised offline payments (Bank Transfer, Cash, or other approved methods) can be recorded and confirmed right now.',
  };
}
