import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import { cleanText, loadAccountsStore, type AccountCategory } from './accountsStore.ts';
import { loadAcademicStore } from './academicStore.ts';
import { sanitizeCsvCell } from './admissionsStore.ts';
import { hashSecretSha256, loadAuthStore } from './authLifecycleStore.ts';
import {
  appendFinanceAudit,
  computeOverdueDays,
  containsForbiddenCardData,
  fromMinorUnits,
  generateFeeReference,
  generateReceiptNumber,
  generateTransactionReference,
  getOnlinePaymentProviderStatus,
  getTodayYmd,
  isValidDateYmd,
  isValidMoneyAmount,
  loadFinanceStore,
  normalizeMoney,
  recalculateAllFees,
  recalculateFeeRecord,
  saveFinanceStore,
  toMinorUnits,
  type AdjustmentType,
  type FinanceStoreData,
  type PaymentTransactionRecord,
  type StudentFeeRecord,
  type SubscriptionType,
  type TransactionStatus,
} from './financeStore.ts';

function getAdminActor(res: Response): string {
  return String(res.locals.adminSession?.email || 'Administrator');
}

function buildLookupMaps() {
  const accounts = loadAccountsStore();
  const academic = loadAcademicStore();
  const students = new Map<string, Record<string, any>>();
  const courses = new Map<string, Record<string, any>>();
  const semesters = new Map<string, Record<string, any>>();
  for (const s of accounts.students) students.set(s.id, s);
  for (const c of academic.courses) courses.set(c.id, c);
  for (const sem of academic.semesters) semesters.set(sem.id, sem);
  return { accounts, academic, students, courses, semesters };
}

function enrichFee(
  fee: StudentFeeRecord,
  maps: ReturnType<typeof buildLookupMaps>,
  refDateYmd = getTodayYmd()
) {
  const student = maps.students.get(fee.studentId);
  const course = maps.courses.get(fee.courseId);
  const semester = fee.semesterId ? maps.semesters.get(fee.semesterId) : null;
  const overdueDays = computeOverdueDays(fee.dueDate, fee.paymentStatus, refDateYmd);
  return {
    ...fee,
    studentAccountId: student?.accountId || '',
    studentName: student?.fullName || fee.studentId,
    studentEmail: student?.email || '',
    courseTitle: course?.title || fee.courseId,
    courseCode: course?.code || '',
    semesterName: semester?.name || null,
    overdueDays,
  };
}

function enrichTransaction(
  txn: PaymentTransactionRecord,
  store: FinanceStoreData,
  maps: ReturnType<typeof buildLookupMaps>
) {
  const student = maps.students.get(txn.studentId);
  const fee = store.fees.find((f) => f.id === txn.feeId);
  const course = fee ? maps.courses.get(fee.courseId) : null;
  return {
    ...txn,
    studentAccountId: student?.accountId || '',
    studentName: student?.fullName || txn.studentId,
    feeReferenceCode: fee?.referenceCode || '',
    courseTitle: course?.title || '',
    subscriptionType: fee?.subscriptionType || '',
    currentFeeBalance: fee ? fee.outstandingBalance : null,
    currentFeeStatus: fee ? fee.paymentStatus : null,
  };
}

function isInDateRange(dateYmd: string, dateFrom?: string, dateTo?: string): boolean {
  if (!dateYmd) return false;
  if (dateFrom && isValidDateYmd(dateFrom) && dateYmd < dateFrom) return false;
  if (dateTo && isValidDateYmd(dateTo) && dateYmd > dateTo) return false;
  return true;
}

const VALID_ADJUSTMENT_TYPES: AdjustmentType[] = [
  'Discount',
  'Scholarship',
  'Fee Reduction',
  'Waiver',
  'Other Adjustment',
];

function isValidAdjustmentType(value: unknown): value is AdjustmentType {
  return typeof value === 'string' && VALID_ADJUSTMENT_TYPES.includes(value as AdjustmentType);
}

export function createAdminFinanceRouter(requireAdminAuth: RequestHandler) {
  const router = express.Router();
  router.use(requireAdminAuth);
  router.use(express.json({ limit: '512kb' }));

  // Block any request attempting to transmit raw card numbers, CVVs, or banking passwords.
  router.use((req: Request, res: Response, next: NextFunction) => {
    if (req.body && containsForbiddenCardData(req.body)) {
      res.status(400).json({
        ok: false,
        error:
          'Sensitive payment card details or passwords must never be submitted or stored here.',
      });
      return;
    }
    next();
  });

  // Reference directory (students, courses, semesters) + finance settings + online gateway status.
  router.get('/directory', (_req: Request, res: Response) => {
    const store = loadFinanceStore();
    const maps = buildLookupMaps();
    res.json({
      ok: true,
      settings: store.settings,
      onlineProvider: getOnlinePaymentProviderStatus(),
      students: maps.accounts.students
        .filter((s) => s.accountStatus !== 'Archived')
        .map((s) => ({
          id: s.id,
          accountId: s.accountId,
          fullName: s.fullName,
          email: s.email,
          selectedCourseIds: Array.isArray(s.selectedCourseIds) ? s.selectedCourseIds : [],
        })),
      courses: maps.academic.courses.map((c) => ({
        id: c.id,
        code: c.code,
        title: c.title,
        category: c.category,
        active: Boolean(c.active),
      })),
      semesters: maps.academic.semesters.map((sem) => ({
        id: sem.id,
        name: sem.name,
        startDate: sem.startDate,
        endDate: sem.endDate,
        status: sem.status,
      })),
    });
  });

  // Full Financial Overview with period filtering (all, daily, monthly, semester, custom).
  router.get('/overview', (req: Request, res: Response) => {
    const store = loadFinanceStore();
    const refToday = getTodayYmd();
    recalculateAllFees(store, refToday);
    const maps = buildLookupMaps();

    const dateFrom = cleanText(req.query.dateFrom, 12);
    const dateTo = cleanText(req.query.dateTo, 12);
    const semesterId = cleanText(req.query.semesterId, 80);

    const activeMonthPrefix = refToday.slice(0, 7); // YYYY-MM

    const filteredTxns = store.transactions.filter((t) => {
      if (semesterId) {
        const fee = store.fees.find((f) => f.id === t.feeId);
        if (!fee || fee.semesterId !== semesterId) return false;
      }
      if (dateFrom || dateTo) {
        return isInDateRange(t.paymentDate, dateFrom, dateTo);
      }
      return true;
    });

    const filteredFees = store.fees.filter((f) => {
      if (semesterId && f.semesterId !== semesterId) return false;
      if (dateFrom || dateTo) {
        return isInDateRange(f.dueDate, dateFrom, dateTo);
      }
      return true;
    });

    const totalRevenueMinor = filteredTxns
      .filter((t) => t.status === 'Confirmed')
      .reduce((sum, t) => sum + toMinorUnits(t.amount), 0);

    const revenueThisMonthMinor = store.transactions
      .filter((t) => t.status === 'Confirmed' && t.paymentDate.startsWith(activeMonthPrefix))
      .reduce((sum, t) => sum + toMinorUnits(t.amount), 0);

    const outstandingFees = filteredFees.filter(
      (f) => f.paymentStatus !== 'Paid' && f.paymentStatus !== 'Cancelled' && f.paymentStatus !== 'Refunded' && f.outstandingBalance > 0
    );
    const outstandingMinor = outstandingFees.reduce(
      (sum, f) => sum + toMinorUnits(f.outstandingBalance),
      0
    );

    const overdueFees = filteredFees.filter((f) => f.paymentStatus === 'Overdue' && f.outstandingBalance > 0);
    const overdueMinor = overdueFees.reduce((sum, f) => sum + toMinorUnits(f.outstandingBalance), 0);

    const activeSubStudentIds = new Set(
      store.fees
        .filter((f) => f.paymentStatus !== 'Cancelled' && f.paymentStatus !== 'Refunded')
        .map((f) => f.studentId)
    );

    const recentTransactions = filteredTxns
      .slice(0, 10)
      .map((t) => enrichTransaction(t, store, maps));

    res.json({
      ok: true,
      settings: store.settings,
      onlineProvider: getOnlinePaymentProviderStatus(),
      metrics: {
        currency: store.settings.currency,
        totalRevenueReceived: fromMinorUnits(totalRevenueMinor),
        revenueThisMonth: fromMinorUnits(revenueThisMonthMinor),
        outstandingPaymentsTotal: fromMinorUnits(outstandingMinor),
        outstandingFeesCount: outstandingFees.length,
        overduePaymentsTotal: fromMinorUnits(overdueMinor),
        overdueFeesCount: overdueFees.length,
        studentsWithActiveSubscriptions: activeSubStudentIds.size,
        confirmedTransactionsCount: filteredTxns.filter((t) => t.status === 'Confirmed').length,
        pendingVerificationCount: filteredTxns.filter((t) => t.status === 'Pending Verification').length,
      },
      recentTransactions,
    });
  });

  // Update configurable currency, accepted offline/online payment methods, and receipt footer note.
  router.patch('/settings', (req: Request, res: Response) => {
    const store = loadFinanceStore();
    const actor = getAdminActor(res);
    const changes: string[] = [];

    if (typeof req.body?.currency === 'string') {
      const code = req.body.currency.trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(code)) {
        res.status(400).json({ ok: false, error: 'Currency must be a valid 3-letter ISO code (e.g. NGN, USD, GBP).' });
        return;
      }
      store.settings.currency = code;
      changes.push(`currency=${code}`);
    }

    if (Array.isArray(req.body?.paymentMethods)) {
      const rawMethods: unknown[] = req.body.paymentMethods;
      const cleaned: string[] = Array.from(
        new Set(rawMethods.map((m) => cleanText(m, 60)).filter(Boolean))
      );
      if (cleaned.length === 0) {
        res.status(400).json({ ok: false, error: 'At least one payment method must remain enabled.' });
        return;
      }
      store.settings.paymentMethods = cleaned;
      changes.push(`methods=${cleaned.join(', ')}`);
    }

    if (typeof req.body?.receiptFooterNote === 'string') {
      store.settings.receiptFooterNote = cleanText(req.body.receiptFooterNote, 400);
      changes.push('receiptFooterNote updated');
    }

    appendFinanceAudit(
      store,
      actor,
      'Finance Settings Updated',
      'settings',
      'global',
      'Financial Settings',
      changes.join('; ') || 'No changes.'
    );
    saveFinanceStore(store);
    res.json({ ok: true, settings: store.settings });
  });

  // --- STUDENT FEES & SUBSCRIPTIONS ---
  router.get('/fees', (req: Request, res: Response) => {
    const store = loadFinanceStore();
    const refToday = getTodayYmd();
    recalculateAllFees(store, refToday);
    const maps = buildLookupMaps();

    const search = cleanText(req.query.search, 120).toLowerCase();
    const status = cleanText(req.query.status, 40);
    const subscriptionType = cleanText(req.query.subscriptionType, 20);
    const studentId = cleanText(req.query.studentId, 80);
    const outstandingOnly = req.query.outstandingOnly === 'true';

    let items = store.fees.map((f) => enrichFee(f, maps, refToday));

    if (studentId) items = items.filter((f) => f.studentId === studentId);
    if (status) items = items.filter((f) => f.paymentStatus === status);
    if (subscriptionType) items = items.filter((f) => f.subscriptionType === subscriptionType);
    if (outstandingOnly) {
      items = items.filter(
        (f) =>
          (f.paymentStatus === 'Unpaid' ||
            f.paymentStatus === 'Partially Paid' ||
            f.paymentStatus === 'Overdue') &&
          f.outstandingBalance > 0
      );
    }
    if (search) {
      items = items.filter((f) =>
        [f.referenceCode, f.studentName, f.studentAccountId, f.courseTitle, f.billingPeriod]
          .join(' ')
          .toLowerCase()
          .includes(search)
      );
    }

    res.json({ ok: true, currency: store.settings.currency, items });
  });

  router.post('/fees', (req: Request, res: Response) => {
    const studentId = cleanText(req.body?.studentId, 80);
    const courseId = cleanText(req.body?.courseId, 80);
    const subscriptionType: SubscriptionType =
      req.body?.subscriptionType === 'Semester' ? 'Semester' : 'Monthly';
    const billingPeriod = cleanText(req.body?.billingPeriod, 120);
    const dueDate = cleanText(req.body?.dueDate, 12);
    const semesterId = cleanText(req.body?.semesterId, 80) || null;
    const notes = cleanText(req.body?.notes, 600);

    if (!studentId || !courseId || !billingPeriod || !isValidDateYmd(dueDate)) {
      res.status(400).json({
        ok: false,
        error: 'Student, course, billing period, and a valid due date (YYYY-MM-DD) are required.',
      });
      return;
    }
    if (!isValidMoneyAmount(req.body?.amountPayable)) {
      res.status(400).json({
        ok: false,
        error: 'Please enter a valid fee amount greater than zero.',
      });
      return;
    }

    const maps = buildLookupMaps();
    const student = maps.students.get(studentId);
    if (!student) {
      res.status(404).json({ ok: false, error: 'Selected student account does not exist.' });
      return;
    }
    const course = maps.courses.get(courseId);
    if (!course) {
      res.status(404).json({ ok: false, error: 'Selected course does not exist.' });
      return;
    }
    if (semesterId && !maps.semesters.has(semesterId)) {
      res.status(404).json({ ok: false, error: 'Selected semester does not exist.' });
      return;
    }

    const store = loadFinanceStore();
    const amountPayable = normalizeMoney(req.body.amountPayable);
    const currency =
      typeof req.body?.currency === 'string' && /^[A-Z]{3}$/.test(req.body.currency.trim().toUpperCase())
        ? req.body.currency.trim().toUpperCase()
        : store.settings.currency;

    const now = new Date().toISOString();
    const actor = getAdminActor(res);
    const fee: StudentFeeRecord = {
      id: `fee-${crypto.randomUUID()}`,
      referenceCode: generateFeeReference(store),
      studentId,
      courseId,
      semesterId,
      subscriptionType,
      billingPeriod,
      amountPayable,
      currency,
      dueDate,
      adjustments: [],
      totalAdjustments: 0,
      amountPaid: 0,
      outstandingBalance: amountPayable,
      paymentStatus: 'Unpaid',
      notes,
      createdBy: actor,
      createdAt: now,
      updatedAt: now,
    };
    recalculateFeeRecord(store, fee);
    store.fees.unshift(fee);

    appendFinanceAudit(
      store,
      actor,
      'Fee Record Created',
      'fee',
      fee.id,
      `${fee.referenceCode} — ${student.fullName}`,
      `${subscriptionType} fee ${currency} ${amountPayable.toFixed(2)} for ${course.title} (${billingPeriod}), due ${dueDate}.`
    );
    saveFinanceStore(store);

    res.status(201).json({ ok: true, fee: enrichFee(fee, maps) });
  });

  router.patch('/fees/:id', (req: Request, res: Response) => {
    const store = loadFinanceStore();
    const fee = store.fees.find((f) => f.id === req.params.id);
    if (!fee) {
      res.status(404).json({ ok: false, error: 'Fee record not found.' });
      return;
    }
    const actor = getAdminActor(res);
    const changes: string[] = [];

    if (req.body?.subscriptionType === 'Monthly' || req.body?.subscriptionType === 'Semester') {
      if (fee.subscriptionType !== req.body.subscriptionType) {
        changes.push(`subscription: ${fee.subscriptionType} → ${req.body.subscriptionType}`);
        fee.subscriptionType = req.body.subscriptionType;
      }
    }
    if (req.body?.billingPeriod !== undefined) {
      const bp = cleanText(req.body.billingPeriod, 120);
      if (bp && bp !== fee.billingPeriod) {
        changes.push(`billingPeriod: ${bp}`);
        fee.billingPeriod = bp;
      }
    }
    if (req.body?.dueDate !== undefined) {
      if (!isValidDateYmd(req.body.dueDate)) {
        res.status(400).json({ ok: false, error: 'Due date must be a valid YYYY-MM-DD date.' });
        return;
      }
      if (req.body.dueDate !== fee.dueDate) {
        changes.push(`dueDate: ${fee.dueDate} → ${req.body.dueDate}`);
        fee.dueDate = req.body.dueDate;
      }
    }
    if (req.body?.amountPayable !== undefined) {
      if (!isValidMoneyAmount(req.body.amountPayable)) {
        res.status(400).json({ ok: false, error: 'Fee amount must be greater than zero.' });
        return;
      }
      const nextAmt = normalizeMoney(req.body.amountPayable);
      if (nextAmt !== fee.amountPayable) {
        changes.push(`amountPayable: ${fee.amountPayable.toFixed(2)} → ${nextAmt.toFixed(2)}`);
        fee.amountPayable = nextAmt;
      }
    }
    if (req.body?.notes !== undefined) {
      fee.notes = cleanText(req.body.notes, 600);
    }
    if (req.body?.cancel === true) {
      const reason = cleanText(req.body?.reason, 400);
      if (!reason) {
        res.status(400).json({ ok: false, error: 'A reason is required to cancel a fee record.' });
        return;
      }
      const confirmedTotal = store.transactions
        .filter((t) => t.feeId === fee.id && t.status === 'Confirmed')
        .reduce((sum, t) => sum + toMinorUnits(t.amount), 0);
      if (confirmedTotal > 0) {
        res.status(409).json({
          ok: false,
          error: 'Refund or cancel confirmed payments before cancelling this fee record.',
        });
        return;
      }
      fee.paymentStatus = 'Cancelled';
      fee.cancelledReason = reason;
      changes.push(`cancelled (${reason})`);
    } else if (req.body?.restore === true && fee.paymentStatus === 'Cancelled') {
      fee.paymentStatus = 'Unpaid';
      fee.cancelledReason = undefined;
      changes.push('restored from Cancelled');
    }

    recalculateFeeRecord(store, fee);
    fee.updatedAt = new Date().toISOString();

    const maps = buildLookupMaps();
    const student = maps.students.get(fee.studentId);
    appendFinanceAudit(
      store,
      actor,
      'Fee Record Updated',
      'fee',
      fee.id,
      `${fee.referenceCode} — ${student?.fullName || fee.studentId}`,
      changes.join('; ') || 'Updated notes.'
    );
    saveFinanceStore(store);
    res.json({ ok: true, fee: enrichFee(fee, maps) });
  });

  // Record an approved discount or adjustment (mandatory reason + audit trail).
  router.post('/fees/:id/adjustments', (req: Request, res: Response) => {
    const store = loadFinanceStore();
    const fee = store.fees.find((f) => f.id === req.params.id);
    if (!fee) {
      res.status(404).json({ ok: false, error: 'Fee record not found.' });
      return;
    }
    if (fee.paymentStatus === 'Cancelled') {
      res.status(409).json({ ok: false, error: 'Cannot add adjustments to a cancelled fee record.' });
      return;
    }
    const type: AdjustmentType = isValidAdjustmentType(req.body?.type) ? req.body.type : 'Discount';
    const reason = cleanText(req.body?.reason, 400);
    if (!reason) {
      res.status(400).json({ ok: false, error: 'A reason is mandatory for every discount or adjustment.' });
      return;
    }
    if (!isValidMoneyAmount(req.body?.amount)) {
      res.status(400).json({ ok: false, error: 'Adjustment amount must be greater than zero.' });
      return;
    }

    recalculateFeeRecord(store, fee);
    const amount = normalizeMoney(req.body.amount);
    const remainingBeforeMinor = toMinorUnits(fee.outstandingBalance);
    if (toMinorUnits(amount) > remainingBeforeMinor) {
      res.status(400).json({
        ok: false,
        error: `Adjustment amount (${fee.currency} ${amount.toFixed(2)}) exceeds the remaining outstanding balance (${fee.currency} ${fee.outstandingBalance.toFixed(2)}).`,
      });
      return;
    }

    const actor = getAdminActor(res);
    const now = new Date().toISOString();
    const adjustment = {
      id: `adj-${crypto.randomUUID()}`,
      type,
      amount,
      reason,
      approvedBy: actor,
      recordedAt: now,
    };
    fee.adjustments.push(adjustment);
    recalculateFeeRecord(store, fee);
    fee.updatedAt = now;

    const maps = buildLookupMaps();
    const student = maps.students.get(fee.studentId);
    appendFinanceAudit(
      store,
      actor,
      `${type} Applied`,
      'adjustment',
      fee.id,
      `${fee.referenceCode} — ${student?.fullName || fee.studentId}`,
      `${type} of ${fee.currency} ${amount.toFixed(2)}. Reason: ${reason}. New balance: ${fee.currency} ${fee.outstandingBalance.toFixed(2)}.`
    );
    saveFinanceStore(store);
    res.status(201).json({ ok: true, fee: enrichFee(fee, maps), adjustment });
  });

  // Complete payment history for a single student.
  router.get('/students/:studentId/history', (req: Request, res: Response) => {
    const store = loadFinanceStore();
    const refToday = getTodayYmd();
    recalculateAllFees(store, refToday);
    const maps = buildLookupMaps();
    const student = maps.students.get(req.params.studentId);
    if (!student) {
      res.status(404).json({ ok: false, error: 'Student account not found.' });
      return;
    }

    const fees = store.fees
      .filter((f) => f.studentId === student.id)
      .map((f) => enrichFee(f, maps, refToday));
    const transactions = store.transactions
      .filter((t) => t.studentId === student.id)
      .map((t) => enrichTransaction(t, store, maps));

    const totalBilledMinor = fees
      .filter((f) => f.paymentStatus !== 'Cancelled')
      .reduce((sum, f) => sum + toMinorUnits(f.amountPayable), 0);
    const totalPaidMinor = transactions
      .filter((t) => t.status === 'Confirmed')
      .reduce((sum, t) => sum + toMinorUnits(t.amount), 0);
    const totalAdjustmentsMinor = fees
      .filter((f) => f.paymentStatus !== 'Cancelled')
      .reduce((sum, f) => sum + toMinorUnits(f.totalAdjustments), 0);
    const totalOutstandingMinor = fees
      .filter((f) => f.paymentStatus !== 'Cancelled' && f.paymentStatus !== 'Refunded')
      .reduce((sum, f) => sum + toMinorUnits(f.outstandingBalance), 0);

    res.json({
      ok: true,
      student: {
        id: student.id,
        accountId: student.accountId,
        fullName: student.fullName,
        email: student.email,
      },
      currency: store.settings.currency,
      totals: {
        totalBilled: fromMinorUnits(totalBilledMinor),
        totalPaid: fromMinorUnits(totalPaidMinor),
        totalAdjustments: fromMinorUnits(totalAdjustmentsMinor),
        totalOutstanding: fromMinorUnits(totalOutstandingMinor),
      },
      fees,
      transactions,
    });
  });

  // --- PAYMENT RECORDS ---
  router.get('/transactions', (req: Request, res: Response) => {
    const store = loadFinanceStore();
    const maps = buildLookupMaps();

    const search = cleanText(req.query.search, 120).toLowerCase();
    const status = cleanText(req.query.status, 40);
    const method = cleanText(req.query.method, 60);
    const dateFrom = cleanText(req.query.dateFrom, 12);
    const dateTo = cleanText(req.query.dateTo, 12);
    const studentId = cleanText(req.query.studentId, 80);

    let items = store.transactions.map((t) => enrichTransaction(t, store, maps));

    if (studentId) items = items.filter((t) => t.studentId === studentId);
    if (status) items = items.filter((t) => t.status === status);
    if (method) items = items.filter((t) => t.paymentMethod === method);
    if (dateFrom || dateTo) items = items.filter((t) => isInDateRange(t.paymentDate, dateFrom, dateTo));
    if (search) {
      items = items.filter((t) =>
        [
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
          .includes(search)
      );
    }

    res.json({ ok: true, currency: store.settings.currency, items });
  });

  // Record an offline or pending payment (with strict idempotency & duplicate external reference checks).
  router.post('/transactions', (req: Request, res: Response) => {
    const feeId = cleanText(req.body?.feeId, 80);
    const paymentDate = cleanText(req.body?.paymentDate, 12) || getTodayYmd();
    const paymentMethod = cleanText(req.body?.paymentMethod, 60);
    const externalReference = cleanText(req.body?.externalReference, 120);
    const idempotencyKey = cleanText(req.body?.idempotencyKey, 120) || null;
    const notes = cleanText(req.body?.notes, 600);
    const description = cleanText(req.body?.description, 240);
    const statusRaw = req.body?.status;

    // Never allow simulating online payments directly through this endpoint as Confirmed.
    if (paymentMethod.toLowerCase() === 'online payment' && !getOnlinePaymentProviderStatus().configured) {
      res.status(400).json({
        ok: false,
        error:
          'Online payment gateway credentials are not configured yet. To record a manually verified bank transfer or cash payment, select Bank Transfer, Cash, or another offline method.',
      });
      return;
    }

    if (!feeId || !paymentMethod || !isValidDateYmd(paymentDate)) {
      res.status(400).json({
        ok: false,
        error: 'Fee record, payment method, and a valid payment date (YYYY-MM-DD) are required.',
      });
      return;
    }
    if (!isValidMoneyAmount(req.body?.amount)) {
      res.status(400).json({ ok: false, error: 'Payment amount must be greater than zero.' });
      return;
    }

    const store = loadFinanceStore();
    if (idempotencyKey) {
      const existingByKey = store.transactions.find((t) => t.idempotencyKey === idempotencyKey);
      if (existingByKey) {
        res.status(409).json({
          ok: false,
          error: `Duplicate submission blocked. This payment was already recorded under reference ${existingByKey.transactionRef}.`,
        });
        return;
      }
    }

    const fee = store.fees.find((f) => f.id === feeId);
    if (!fee) {
      res.status(404).json({ ok: false, error: 'Associated fee record not found.' });
      return;
    }
    if (fee.paymentStatus === 'Cancelled') {
      res.status(409).json({ ok: false, error: 'Cannot record payments against a cancelled fee record.' });
      return;
    }

    if (externalReference) {
      const duplicateExt = store.transactions.find(
        (t) =>
          t.status !== 'Cancelled' &&
          t.externalReference &&
          t.externalReference.toLowerCase() === externalReference.toLowerCase()
      );
      if (duplicateExt) {
        res.status(409).json({
          ok: false,
          error: `Duplicate reference detected. External reference "${externalReference}" is already recorded on transaction ${duplicateExt.transactionRef}.`,
        });
        return;
      }
    }

    recalculateFeeRecord(store, fee);
    const amount = normalizeMoney(req.body.amount);
    if (toMinorUnits(amount) > toMinorUnits(fee.outstandingBalance)) {
      res.status(400).json({
        ok: false,
        error: `Payment amount (${fee.currency} ${amount.toFixed(2)}) exceeds the outstanding balance (${fee.currency} ${fee.outstandingBalance.toFixed(2)}).`,
      });
      return;
    }

    const initialStatus: TransactionStatus =
      statusRaw === 'Pending Verification' ? 'Pending Verification' : 'Confirmed';
    const actor = getAdminActor(res);
    const now = new Date().toISOString();
    const maps = buildLookupMaps();
    const course = maps.courses.get(fee.courseId);
    const student = maps.students.get(fee.studentId);

    const txn: PaymentTransactionRecord = {
      id: `txn-${crypto.randomUUID()}`,
      transactionRef: generateTransactionReference(store),
      receiptNumber: initialStatus === 'Confirmed' ? generateReceiptNumber(store) : null,
      feeId: fee.id,
      studentId: fee.studentId,
      amount,
      currency: fee.currency,
      paymentDate,
      paymentMethod,
      externalReference,
      idempotencyKey,
      billingPeriod: fee.billingPeriod,
      description:
        description ||
        `${course?.title || 'Tuition'} — ${fee.subscriptionType} (${fee.billingPeriod})`,
      status: initialStatus,
      recordedBy: actor,
      confirmedBy: initialStatus === 'Confirmed' ? actor : null,
      confirmedAt: initialStatus === 'Confirmed' ? now : null,
      balanceAfterPayment: null,
      notes,
      source: 'offline_admin',
      createdAt: now,
      updatedAt: now,
    };

    store.transactions.unshift(txn);
    recalculateFeeRecord(store, fee);
    if (initialStatus === 'Confirmed') {
      txn.balanceAfterPayment = fee.outstandingBalance;
    }
    fee.updatedAt = now;

    appendFinanceAudit(
      store,
      actor,
      initialStatus === 'Confirmed' ? 'Payment Recorded & Confirmed' : 'Payment Recorded (Pending Verification)',
      'payment',
      txn.id,
      `${txn.transactionRef} — ${student?.fullName || fee.studentId}`,
      `${fee.currency} ${amount.toFixed(2)} via ${paymentMethod} for ${fee.referenceCode}. Remaining balance: ${fee.currency} ${fee.outstandingBalance.toFixed(2)}.`
    );
    saveFinanceStore(store);

    res.status(201).json({
      ok: true,
      transaction: enrichTransaction(txn, store, maps),
      fee: enrichFee(fee, maps),
    });
  });

  // Update transaction status (Confirm pending payment, Refund confirmed payment, or Cancel).
  router.patch('/transactions/:id/status', (req: Request, res: Response) => {
    const store = loadFinanceStore();
    const txn = store.transactions.find((t) => t.id === req.params.id);
    if (!txn) {
      res.status(404).json({ ok: false, error: 'Payment transaction not found.' });
      return;
    }
    const fee = store.fees.find((f) => f.id === txn.feeId);
    if (!fee) {
      res.status(404).json({ ok: false, error: 'Associated fee record not found.' });
      return;
    }

    const nextStatus = req.body?.status as TransactionStatus;
    const reason = cleanText(req.body?.reason, 400);
    const actor = getAdminActor(res);
    const now = new Date().toISOString();

    if (nextStatus === 'Confirmed') {
      if (txn.status !== 'Pending Verification') {
        res.status(409).json({ ok: false, error: 'Only Pending Verification payments can be confirmed.' });
        return;
      }
      recalculateFeeRecord(store, fee);
      if (toMinorUnits(txn.amount) > toMinorUnits(fee.outstandingBalance)) {
        res.status(409).json({
          ok: false,
          error: `Confirming this payment would exceed the remaining balance (${fee.currency} ${fee.outstandingBalance.toFixed(2)}).`,
        });
        return;
      }
      txn.status = 'Confirmed';
      txn.confirmedBy = actor;
      txn.confirmedAt = now;
      if (!txn.receiptNumber) txn.receiptNumber = generateReceiptNumber(store);
      recalculateFeeRecord(store, fee);
      txn.balanceAfterPayment = fee.outstandingBalance;
    } else if (nextStatus === 'Refunded') {
      if (txn.status !== 'Confirmed') {
        res.status(409).json({ ok: false, error: 'Only confirmed payments can be marked as refunded.' });
        return;
      }
      if (!reason) {
        res.status(400).json({ ok: false, error: 'A refund reason is required.' });
        return;
      }
      txn.status = 'Refunded';
      txn.refundReason = reason;
      txn.refundedBy = actor;
      txn.refundedAt = now;
      recalculateFeeRecord(store, fee);
    } else if (nextStatus === 'Cancelled') {
      if (txn.status === 'Refunded' || txn.status === 'Cancelled') {
        res.status(409).json({ ok: false, error: `Transaction is already ${txn.status}.` });
        return;
      }
      if (!reason) {
        res.status(400).json({ ok: false, error: 'A cancellation reason is required.' });
        return;
      }
      txn.status = 'Cancelled';
      txn.cancelledReason = reason;
      txn.cancelledBy = actor;
      txn.cancelledAt = now;
      recalculateFeeRecord(store, fee);
    } else {
      res.status(400).json({ ok: false, error: 'Invalid transaction status transition.' });
      return;
    }

    txn.updatedAt = now;
    fee.updatedAt = now;

    const maps = buildLookupMaps();
    const student = maps.students.get(txn.studentId);
    appendFinanceAudit(
      store,
      actor,
      `Payment ${nextStatus}`,
      'payment',
      txn.id,
      `${txn.transactionRef} — ${student?.fullName || txn.studentId}`,
      `${txn.currency} ${txn.amount.toFixed(2)} marked ${nextStatus}${reason ? `. Reason: ${reason}` : ''}. Fee balance: ${fee.currency} ${fee.outstandingBalance.toFixed(2)}.`
    );
    saveFinanceStore(store);

    res.json({
      ok: true,
      transaction: enrichTransaction(txn, store, maps),
      fee: enrichFee(fee, maps),
    });
  });

  // Official receipt payload for a confirmed transaction.
  router.get('/receipts/:transactionId', (req: Request, res: Response) => {
    const store = loadFinanceStore();
    const txn = store.transactions.find((t) => t.id === req.params.transactionId);
    if (!txn) {
      res.status(404).json({ ok: false, error: 'Transaction not found.' });
      return;
    }
    if (txn.status !== 'Confirmed' || !txn.receiptNumber) {
      res.status(409).json({
        ok: false,
        error: 'Receipts are only generated for confirmed payments.',
      });
      return;
    }
    recalculateAllFees(store);
    const maps = buildLookupMaps();
    const fee = store.fees.find((f) => f.id === txn.feeId);
    const student = maps.students.get(txn.studentId);
    const course = fee ? maps.courses.get(fee.courseId) : null;

    res.json({
      ok: true,
      receipt: {
        receiptNumber: txn.receiptNumber,
        transactionRef: txn.transactionRef,
        externalReference: txn.externalReference,
        studentId: txn.studentId,
        studentAccountId: student?.accountId || '',
        studentName: student?.fullName || txn.studentId,
        courseTitle: course?.title || '',
        subscriptionType: fee?.subscriptionType || '',
        billingPeriod: txn.billingPeriod,
        description: txn.description,
        amountReceived: txn.amount,
        currency: txn.currency,
        paymentDate: txn.paymentDate,
        paymentMethod: txn.paymentMethod,
        remainingBalance: txn.balanceAfterPayment ?? fee?.outstandingBalance ?? 0,
        confirmedBy: txn.confirmedBy || txn.recordedBy,
        confirmedAt: txn.confirmedAt || txn.createdAt,
        footerNote: store.settings.receiptFooterNote,
      },
    });
  });

  // --- FINANCIAL REPORTS ---
  router.get('/reports', (req: Request, res: Response) => {
    const store = loadFinanceStore();
    const refToday = getTodayYmd();
    recalculateAllFees(store, refToday);
    const maps = buildLookupMaps();

    const dateFrom = cleanText(req.query.dateFrom, 12);
    const dateTo = cleanText(req.query.dateTo, 12);
    const studentId = cleanText(req.query.studentId, 80);
    const subscriptionType = cleanText(req.query.subscriptionType, 20);
    const status = cleanText(req.query.status, 40);

    const fees = store.fees
      .filter((f) => {
        if (studentId && f.studentId !== studentId) return false;
        if (subscriptionType && f.subscriptionType !== subscriptionType) return false;
        if (status && f.paymentStatus !== status) return false;
        if ((dateFrom || dateTo) && !isInDateRange(f.dueDate, dateFrom, dateTo)) return false;
        return true;
      })
      .map((f) => enrichFee(f, maps, refToday));

    const feeIds = new Set(store.fees.filter((f) => !subscriptionType || f.subscriptionType === subscriptionType).map((f) => f.id));

    const transactions = store.transactions
      .filter((t) => {
        if (studentId && t.studentId !== studentId) return false;
        if (subscriptionType && !feeIds.has(t.feeId)) return false;
        if (status && t.status !== status) return false;
        if ((dateFrom || dateTo) && !isInDateRange(t.paymentDate, dateFrom, dateTo)) return false;
        return true;
      })
      .map((t) => enrichTransaction(t, store, maps));

    const confirmedTxns = transactions.filter((t) => t.status === 'Confirmed');
    const totalRevenueMinor = confirmedTxns.reduce((s, t) => s + toMinorUnits(t.amount), 0);
    const refundedMinor = transactions
      .filter((t) => t.status === 'Refunded')
      .reduce((s, t) => s + toMinorUnits(t.amount), 0);

    const monthlyMap = new Map<string, number>();
    const methodMap = new Map<string, { count: number; totalMinor: number }>();
    const semesterMap = new Map<string, { name: string; count: number; totalMinor: number }>();

    for (const t of confirmedTxns) {
      const ym = t.paymentDate.slice(0, 7);
      monthlyMap.set(ym, (monthlyMap.get(ym) || 0) + toMinorUnits(t.amount));

      const pm = methodMap.get(t.paymentMethod) || { count: 0, totalMinor: 0 };
      pm.count += 1;
      pm.totalMinor += toMinorUnits(t.amount);
      methodMap.set(t.paymentMethod, pm);

      const fee = store.fees.find((f) => f.id === t.feeId);
      if (fee && fee.subscriptionType === 'Semester') {
        const semName = fee.semesterId ? maps.semesters.get(fee.semesterId)?.name || fee.billingPeriod : fee.billingPeriod;
        const entry = semesterMap.get(semName) || { name: semName, count: 0, totalMinor: 0 };
        entry.count += 1;
        entry.totalMinor += toMinorUnits(t.amount);
        semesterMap.set(semName, entry);
      }
    }

    const adjustmentsList: Array<{
      feeReferenceCode: string;
      studentName: string;
      studentAccountId: string;
      type: string;
      amount: number;
      reason: string;
      approvedBy: string;
      recordedAt: string;
    }> = [];
    let totalAdjustmentsMinor = 0;

    for (const f of fees) {
      for (const adj of f.adjustments) {
        totalAdjustmentsMinor += toMinorUnits(adj.amount);
        adjustmentsList.push({
          feeReferenceCode: f.referenceCode,
          studentName: f.studentName,
          studentAccountId: f.studentAccountId,
          type: adj.type,
          amount: adj.amount,
          reason: adj.reason,
          approvedBy: adj.approvedBy,
          recordedAt: adj.recordedAt,
        });
      }
    }

    const outstandingFees = fees.filter(
      (f) => f.paymentStatus !== 'Paid' && f.paymentStatus !== 'Cancelled' && f.paymentStatus !== 'Refunded' && f.outstandingBalance > 0
    );
    const overdueFees = fees.filter((f) => f.paymentStatus === 'Overdue' && f.outstandingBalance > 0);

    res.json({
      ok: true,
      currency: store.settings.currency,
      generatedAt: new Date().toISOString(),
      filters: { dateFrom, dateTo, studentId, subscriptionType, status },
      summary: {
        totalRevenue: fromMinorUnits(totalRevenueMinor),
        totalRefunded: fromMinorUnits(refundedMinor),
        totalAdjustments: fromMinorUnits(totalAdjustmentsMinor),
        totalOutstanding: fromMinorUnits(
          outstandingFees.reduce((s, f) => s + toMinorUnits(f.outstandingBalance), 0)
        ),
        totalOverdue: fromMinorUnits(
          overdueFees.reduce((s, f) => s + toMinorUnits(f.outstandingBalance), 0)
        ),
        confirmedCount: confirmedTxns.length,
        outstandingCount: outstandingFees.length,
        overdueCount: overdueFees.length,
      },
      monthlyRevenue: Array.from(monthlyMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, minor]) => ({ month, amount: fromMinorUnits(minor) })),
      semesterRevenue: Array.from(semesterMap.values()).map((entry) => ({
        name: entry.name,
        count: entry.count,
        amount: fromMinorUnits(entry.totalMinor),
      })),
      paymentMethods: Array.from(methodMap.entries()).map(([method, data]) => ({
        method,
        count: data.count,
        amount: fromMinorUnits(data.totalMinor),
      })),
      outstandingFees,
      overdueFees,
      transactions,
      refunds: transactions.filter((t) => t.status === 'Refunded'),
      adjustments: adjustmentsList,
    });
  });

  // CSV export (formula-injection safe).
  router.get('/export.csv', (req: Request, res: Response) => {
    const store = loadFinanceStore();
    const refToday = getTodayYmd();
    recalculateAllFees(store, refToday);
    const maps = buildLookupMaps();
    const reportType = cleanText(req.query.type, 30) || 'transactions';

    let header: string[] = [];
    let rows: string[][] = [];

    if (reportType === 'fees' || reportType === 'outstanding') {
      header = [
        'Fee Reference',
        'Student ID',
        'Student Name',
        'Course',
        'Subscription Type',
        'Billing Period',
        'Currency',
        'Amount Payable',
        'Adjustments',
        'Amount Paid',
        'Outstanding Balance',
        'Due Date',
        'Overdue Days',
        'Status',
      ];
      let list = store.fees.map((f) => enrichFee(f, maps, refToday));
      if (reportType === 'outstanding') {
        list = list.filter(
          (f) =>
            (f.paymentStatus === 'Unpaid' ||
              f.paymentStatus === 'Partially Paid' ||
              f.paymentStatus === 'Overdue') &&
            f.outstandingBalance > 0
        );
      }
      rows = list.map((f) => [
        f.referenceCode,
        f.studentAccountId,
        f.studentName,
        f.courseTitle,
        f.subscriptionType,
        f.billingPeriod,
        f.currency,
        f.amountPayable.toFixed(2),
        f.totalAdjustments.toFixed(2),
        f.amountPaid.toFixed(2),
        f.outstandingBalance.toFixed(2),
        f.dueDate,
        String(f.overdueDays),
        f.paymentStatus,
      ]);
    } else {
      header = [
        'Transaction Reference',
        'Receipt Number',
        'Fee Reference',
        'Student ID',
        'Student Name',
        'Course',
        'Billing Period',
        'Currency',
        'Amount',
        'Payment Date',
        'Payment Method',
        'External Reference',
        'Status',
        'Recorded By',
        'Notes',
      ];
      rows = store.transactions
        .map((t) => enrichTransaction(t, store, maps))
        .map((t) => [
          t.transactionRef,
          t.receiptNumber || '',
          t.feeReferenceCode,
          t.studentAccountId,
          t.studentName,
          t.courseTitle,
          t.billingPeriod,
          t.currency,
          t.amount.toFixed(2),
          t.paymentDate,
          t.paymentMethod,
          t.externalReference,
          t.status,
          t.recordedBy,
          t.notes,
        ]);
    }

    const csv = [header, ...rows].map((line) => line.map(sanitizeCsvCell).join(',')).join('\r\n');
    const safeFile = reportType === 'outstanding' ? 'outstanding-payments' : reportType === 'fees' ? 'student-fees' : 'payment-transactions';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="qai-${safeFile}-${refToday}.csv"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(csv);
  });

  // Read-only financial administrative audit history.
  router.get('/audit-logs', (_req: Request, res: Response) => {
    const store = loadFinanceStore();
    res.json({ ok: true, items: store.auditLogs.slice(0, 150) });
  });

  return router;
}

// --- PORTAL USER AUTHENTICATION (STRICT RBAC) ---
interface PortalUserContext {
  userId: string;
  accountId: string;
  category: AccountCategory;
  email: string;
  fullName: string;
}

function requirePortalUserAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const token = header && header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
  if (!token) {
    res.status(401).json({ ok: false, error: 'Portal authentication required. Please sign in.' });
    return;
  }

  const tokenHash = hashSecretSha256(token);
  const authStore = loadAuthStore();
  const session = authStore.userSessions.find(
    (s) => s.tokenHash === tokenHash && s.expiresAtMs > Date.now()
  );
  if (!session) {
    res.status(401).json({ ok: false, error: 'Your portal session has expired. Please sign in again.' });
    return;
  }

  const accounts = loadAccountsStore();
  const record = accounts[session.category].find((r) => r.id === session.userId);
  if (!record || record.accountStatus !== 'Active') {
    res.status(403).json({
      ok: false,
      error: 'Your account is not active. Please contact the institute administrator.',
    });
    return;
  }

  res.locals.portalUser = {
    userId: session.userId,
    accountId: session.accountId,
    category: session.category,
    email: session.email,
    fullName: session.fullName,
  } satisfies PortalUserContext;
  next();
}

export function createPortalFinanceRouter() {
  const router = express.Router();
  router.use(requirePortalUserAuth);
  router.use(express.json({ limit: '64kb' }));

  // Explicitly deny tutor access to all private financial endpoints.
  router.use((_req: Request, res: Response, next: NextFunction) => {
    const user = res.locals.portalUser as PortalUserContext;
    if (user.category === 'tutors') {
      res.status(403).json({
        ok: false,
        error: 'Tutor accounts do not have permission to access private financial records.',
      });
      return;
    }
    next();
  });

  // Student's own fees, payment history, and online payment gateway status.
  router.get('/me', (_req: Request, res: Response) => {
    const user = res.locals.portalUser as PortalUserContext;
    if (user.category !== 'students') {
      res.status(403).json({
        ok: false,
        error: 'Parent/guardian accounts must request a specific authorised linked student.',
      });
      return;
    }
    const store = loadFinanceStore();
    const refToday = getTodayYmd();
    recalculateAllFees(store, refToday);
    const maps = buildLookupMaps();

    const fees = store.fees
      .filter((f) => f.studentId === user.userId)
      .map((f) => {
        const enriched = enrichFee(f, maps, refToday);
        return {
          ...enriched,
          // Keep internal administrative notes private.
          notes: '',
        };
      });
    const transactions = store.transactions
      .filter((t) => t.studentId === user.userId)
      .map((t) => ({
        ...enrichTransaction(t, store, maps),
        notes: '',
      }));

    res.json({
      ok: true,
      currency: store.settings.currency,
      onlineProvider: getOnlinePaymentProviderStatus(),
      fees,
      transactions,
    });
  });

  // Parent accessing financial information strictly for an Authorised linked student with viewTuition permission.
  router.get('/children/:studentId', (req: Request, res: Response) => {
    const user = res.locals.portalUser as PortalUserContext;
    if (user.category !== 'parents') {
      res.status(403).json({
        ok: false,
        error: 'This endpoint is restricted to authorised parent/guardian accounts.',
      });
      return;
    }
    const studentId = req.params.studentId;
    const maps = buildLookupMaps();
    const link = maps.accounts.links.find(
      (l) => l.parentId === user.userId && l.studentId === studentId && l.status === 'Authorised'
    );
    if (!link) {
      res.status(403).json({
        ok: false,
        error: 'You are not authorised to view records for this student.',
      });
      return;
    }
    if (link.permissions?.viewTuition !== true) {
      res.status(403).json({
        ok: false,
        error: 'Financial visibility has not been authorised for this linked student.',
      });
      return;
    }

    const store = loadFinanceStore();
    const refToday = getTodayYmd();
    recalculateAllFees(store, refToday);

    const fees = store.fees
      .filter((f) => f.studentId === studentId)
      .map((f) => ({ ...enrichFee(f, maps, refToday), notes: '' }));
    const transactions = store.transactions
      .filter((t) => t.studentId === studentId)
      .map((t) => ({ ...enrichTransaction(t, store, maps), notes: '' }));

    res.json({
      ok: true,
      currency: store.settings.currency,
      onlineProvider: getOnlinePaymentProviderStatus(),
      fees,
      transactions,
    });
  });

  // Role-scoped receipt access (Student own OR Authorised Parent with viewTuition).
  router.get('/receipts/:transactionId', (req: Request, res: Response) => {
    const user = res.locals.portalUser as PortalUserContext;
    const store = loadFinanceStore();
    const txn = store.transactions.find((t) => t.id === req.params.transactionId);
    if (!txn) {
      res.status(404).json({ ok: false, error: 'Payment record not found.' });
      return;
    }
    const maps = buildLookupMaps();

    if (user.category === 'students') {
      if (txn.studentId !== user.userId) {
        res.status(403).json({ ok: false, error: 'You may only access your own payment receipts.' });
        return;
      }
    } else if (user.category === 'parents') {
      const link = maps.accounts.links.find(
        (l) => l.parentId === user.userId && l.studentId === txn.studentId && l.status === 'Authorised'
      );
      if (!link || link.permissions?.viewTuition !== true) {
        res.status(403).json({
          ok: false,
          error: 'You are not authorised to view receipts for this student.',
        });
        return;
      }
    }

    if (txn.status !== 'Confirmed' || !txn.receiptNumber) {
      res.status(409).json({ ok: false, error: 'Receipts are available only for confirmed payments.' });
      return;
    }

    recalculateAllFees(store);
    const fee = store.fees.find((f) => f.id === txn.feeId);
    const student = maps.students.get(txn.studentId);
    const course = fee ? maps.courses.get(fee.courseId) : null;

    res.json({
      ok: true,
      receipt: {
        receiptNumber: txn.receiptNumber,
        transactionRef: txn.transactionRef,
        externalReference: txn.externalReference,
        studentId: txn.studentId,
        studentAccountId: student?.accountId || '',
        studentName: student?.fullName || txn.studentId,
        courseTitle: course?.title || '',
        subscriptionType: fee?.subscriptionType || '',
        billingPeriod: txn.billingPeriod,
        description: txn.description,
        amountReceived: txn.amount,
        currency: txn.currency,
        paymentDate: txn.paymentDate,
        paymentMethod: txn.paymentMethod,
        remainingBalance: txn.balanceAfterPayment ?? fee?.outstandingBalance ?? 0,
        confirmedBy: 'QAARI Ally Institute Administration',
        confirmedAt: txn.confirmedAt || txn.createdAt,
        footerNote: store.settings.receiptFooterNote,
      },
    });
  });

  // Honest online payment checkout endpoint — never simulates successful online payments.
  router.post('/online-checkout', (_req: Request, res: Response) => {
    const provider = getOnlinePaymentProviderStatus();
    if (!provider.configured) {
      res.status(503).json({
        ok: false,
        code: 'ONLINE_PAYMENTS_NOT_CONFIGURED',
        error:
          'Online payment processing is not yet configured in this environment. Please pay via an approved offline method (such as Bank Transfer or Cash) and contact the institute administration for confirmation and an official receipt.',
      });
      return;
    }
    res.status(501).json({
      ok: false,
      code: 'GATEWAY_WEBHOOK_REQUIRED',
      error:
        'Provider credentials were detected, but live webhook verification must be connected to your merchant account before online checkout can be enabled.',
    });
  });

  return router;
}
