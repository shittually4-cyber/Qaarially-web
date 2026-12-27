import { useCallback, useEffect, useState } from 'react';
import { Download, Loader2, Printer } from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import { INSTITUTE_INFO } from '../../../data/mockData';
import {
  FEE_STATUS_LIST,
  formatMoney,
  type FinanceDirectoryStudent,
  type FinanceReportData,
} from '../../../types/finance';
import { downloadFinanceCsv, fetchFinanceReport } from '../../../utils/financeApi';
import { BrandMark } from '../../common/BrandMark';
import { FeeStatusText, TransactionStatusText } from './financeHelpers';

interface FinancialReportsTabProps {
  token: string;
  students: FinanceDirectoryStudent[];
}

export function FinancialReportsTab({ token, students }: FinancialReportsTabProps) {
  const { publishedContent } = useCms();
  const { showToast } = useInstitute();

  const [filters, setFilters] = useState({
    dateFrom: '',
    dateTo: '',
    studentId: '',
    subscriptionType: '',
    status: '',
  });
  const [report, setReport] = useState<FinanceReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    const res = await fetchFinanceReport(token, filters);
    if (res.ok && res.report) {
      setReport(res.report);
    } else {
      showToast(res.error || 'Could not generate financial report.');
    }
    setLoading(false);
  }, [token, filters, showToast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportCsv = async (type: 'transactions' | 'fees' | 'outstanding') => {
    setExporting(true);
    const res = await downloadFinanceCsv(token, type);
    setExporting(false);
    if (!res.ok) showToast(res.error || 'CSV export failed.');
    else showToast(`Exported ${type} CSV report.`);
  };

  const currency = report?.currency || 'NGN';

  return (
    <div className="space-y-5">
      {/* Filters & Export Bar */}
      <div className="no-print bg-white border border-slate-200 rounded-lg p-4 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600">From Date</label>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
              className="w-full px-2.5 py-2 border border-slate-300 rounded-md"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600">To Date</label>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
              className="w-full px-2.5 py-2 border border-slate-300 rounded-md"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600">Student</label>
            <select
              value={filters.studentId}
              onChange={(e) => setFilters((f) => ({ ...f, studentId: e.target.value }))}
              className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-md"
            >
              <option value="">All Students</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.accountId})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600">Subscription</label>
            <select
              value={filters.subscriptionType}
              onChange={(e) => setFilters((f) => ({ ...f, subscriptionType: e.target.value }))}
              className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-md"
            >
              <option value="">All Plans</option>
              <option value="Monthly">Monthly</option>
              <option value="Semester">Four-Month Semester</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600">Status</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
              className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-md"
            >
              <option value="">All Statuses</option>
              {FEE_STATUS_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
              <option value="Confirmed">Confirmed (Transactions)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() =>
              setFilters({ dateFrom: '', dateTo: '', studentId: '', subscriptionType: '', status: '' })
            }
            className="text-slate-600 hover:text-royal-900 font-medium cursor-pointer"
          >
            Reset Filters
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExportCsv('transactions')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-md font-medium text-[#0F1E36] hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Transactions CSV
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExportCsv('fees')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-md font-medium text-[#0F1E36] hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Fees CSV
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExportCsv('outstanding')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-md font-medium text-[#0F1E36] hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Outstanding CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-royal-900 text-white rounded-md font-semibold hover:bg-royal-800 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
          Compiling verified financial report...
        </div>
      ) : !report ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white border border-slate-200 rounded-lg">
          Unable to load financial report data.
        </div>
      ) : (
        <div className="space-y-6 print-sheet">
          {/* Print header */}
          <div className="hidden print-only border-b-2 border-royal-900 pb-4 mb-4">
            <div className="flex items-center gap-3">
              <BrandMark logoSrc={publishedContent.global.logoUrl || undefined} size={38} />
              <div>
                <h2 className="font-serif text-xl font-bold text-royal-900">
                  {publishedContent.global.fullName || INSTITUTE_INFO.fullName}
                </h2>
                <p className="text-xs text-slate-600">
                  Financial Report · Generated {new Date(report.generatedAt).toLocaleString('en-GB')}
                </p>
              </div>
            </div>
          </div>

          {/* Summary totals */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {[
              { label: 'Total Revenue', value: formatMoney(report.summary.totalRevenue, currency), accent: 'text-emerald-800' },
              { label: 'Outstanding Balances', value: formatMoney(report.summary.totalOutstanding, currency), accent: 'text-royal-900' },
              { label: 'Overdue Payments', value: formatMoney(report.summary.totalOverdue, currency), accent: 'text-rose-800' },
              { label: 'Refunds', value: formatMoney(report.summary.totalRefunded, currency), accent: 'text-amber-800' },
              { label: 'Discounts & Adjustments', value: formatMoney(report.summary.totalAdjustments, currency), accent: 'text-gold-700' },
            ].map((item) => (
              <div key={item.label} className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
                <p className="text-[11px] font-medium text-slate-500">{item.label}</p>
                <p className={`text-lg font-bold tabular-nums ${item.accent}`}>{item.value}</p>
              </div>
            ))}
          </div>

          {/* Monthly / Semester / Methods breakdowns */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <h3 className="font-semibold text-[#0F1E36]">Monthly Revenue</h3>
              </div>
              {report.monthlyRevenue.length === 0 ? (
                <p className="p-4 text-slate-500">No confirmed payments in this period.</p>
              ) : (
                <table className="w-full text-left">
                  <tbody className="divide-y divide-slate-100">
                    {report.monthlyRevenue.map((row) => (
                      <tr key={row.month}>
                        <td className="py-2.5 px-4 font-mono text-slate-700">{row.month}</td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-800">
                          {formatMoney(row.amount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <h3 className="font-semibold text-[#0F1E36]">Semester Revenue</h3>
              </div>
              {report.semesterRevenue.length === 0 ? (
                <p className="p-4 text-slate-500">No confirmed semester payments yet.</p>
              ) : (
                <table className="w-full text-left">
                  <tbody className="divide-y divide-slate-100">
                    {report.semesterRevenue.map((row) => (
                      <tr key={row.name}>
                        <td className="py-2.5 px-4 text-slate-700">
                          {row.name} <span className="text-[11px] text-slate-400">({row.count})</span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-royal-900">
                          {formatMoney(row.amount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <h3 className="font-semibold text-[#0F1E36]">Payment Methods Breakdown</h3>
              </div>
              {report.paymentMethods.length === 0 ? (
                <p className="p-4 text-slate-500">No confirmed payment methods recorded.</p>
              ) : (
                <table className="w-full text-left">
                  <tbody className="divide-y divide-slate-100">
                    {report.paymentMethods.map((row) => (
                      <tr key={row.method}>
                        <td className="py-2.5 px-4 text-slate-700">
                          {row.method} <span className="text-[11px] text-slate-400">({row.count})</span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#0F1E36]">
                          {formatMoney(row.amount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>

          {/* Outstanding & Overdue Summary */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden text-xs">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="font-semibold text-[#0F1E36]">
                Outstanding &amp; Overdue Balances ({report.outstandingFees.length})
              </h3>
              <span className="text-[11px] text-rose-800 font-medium">
                Overdue: {report.overdueFees.length}
              </span>
            </div>
            {report.outstandingFees.length === 0 ? (
              <p className="p-5 text-slate-500 text-center">No outstanding fee balances match the selected filters.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2 px-4 font-semibold">Fee Ref</th>
                      <th className="py-2 px-4 font-semibold">Student</th>
                      <th className="py-2 px-4 font-semibold">Plan / Period</th>
                      <th className="py-2 px-4 font-semibold">Due Date</th>
                      <th className="py-2 px-4 font-semibold text-right">Balance</th>
                      <th className="py-2 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.outstandingFees.map((f) => (
                      <tr key={f.id}>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-royal-800">{f.referenceCode}</td>
                        <td className="py-2.5 px-4">
                          <span className="font-medium text-[#0F1E36]">{f.studentName}</span>{' '}
                          <span className="font-mono text-[10px] text-slate-500">({f.studentAccountId})</span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{f.subscriptionType} · {f.billingPeriod}</td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600">
                          {f.dueDate}
                          {f.overdueDays > 0 && <span className="text-rose-700"> ({f.overdueDays}d overdue)</span>}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#0F1E36]">
                          {formatMoney(f.outstandingBalance, f.currency)}
                        </td>
                        <td className="py-2.5 px-4">
                          <FeeStatusText status={f.paymentStatus} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Student Payment History (Filtered Transactions) */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden text-xs">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
              <h3 className="font-semibold text-[#0F1E36]">
                Payment Transaction History ({report.transactions.length})
              </h3>
            </div>
            {report.transactions.length === 0 ? (
              <p className="p-5 text-slate-500 text-center">No payment transactions match the selected filters.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2 px-4 font-semibold">Transaction Ref</th>
                      <th className="py-2 px-4 font-semibold">Student</th>
                      <th className="py-2 px-4 font-semibold">Date</th>
                      <th className="py-2 px-4 font-semibold">Method</th>
                      <th className="py-2 px-4 font-semibold text-right">Amount</th>
                      <th className="py-2 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-royal-800">{t.transactionRef}</td>
                        <td className="py-2.5 px-4 text-[#0F1E36]">{t.studentName}</td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600">{t.paymentDate}</td>
                        <td className="py-2.5 px-4 text-slate-600">{t.paymentMethod}</td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#0F1E36]">
                          {formatMoney(t.amount, t.currency)}
                        </td>
                        <td className="py-2.5 px-4">
                          <TransactionStatusText status={t.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Refunds & Adjustments */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <h3 className="font-semibold text-[#0F1E36]">Refunds ({report.refunds.length})</h3>
              </div>
              {report.refunds.length === 0 ? (
                <p className="p-4 text-slate-500">No refunded transactions in this report.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {report.refunds.map((r) => (
                    <li key={r.id} className="p-3.5 space-y-0.5">
                      <div className="flex justify-between gap-2">
                        <span className="font-medium text-[#0F1E36]">
                          {r.studentName} ({r.transactionRef})
                        </span>
                        <span className="font-mono font-semibold text-amber-800">
                          {formatMoney(r.amount, r.currency)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">Reason: {r.refundReason || '—'}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <h3 className="font-semibold text-[#0F1E36]">
                  Discounts &amp; Adjustments ({report.adjustments.length})
                </h3>
              </div>
              {report.adjustments.length === 0 ? (
                <p className="p-4 text-slate-500">No approved discounts or adjustments in this report.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {report.adjustments.map((adj, idx) => (
                    <li key={`${adj.feeReferenceCode}-${idx}`} className="p-3.5 space-y-0.5">
                      <div className="flex justify-between gap-2">
                        <span className="font-medium text-[#0F1E36]">
                          {adj.type} — {adj.studentName} ({adj.feeReferenceCode})
                        </span>
                        <span className="font-mono font-semibold text-gold-700">
                          {formatMoney(adj.amount, currency)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">Reason: {adj.reason}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
