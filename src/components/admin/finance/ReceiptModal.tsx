import { Printer, X } from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { INSTITUTE_INFO } from '../../../data/mockData';
import { formatMoney, type FinanceReceipt } from '../../../types/finance';
import { BrandMark } from '../../common/BrandMark';

interface ReceiptModalProps {
  receipt: FinanceReceipt | null;
  onClose: () => void;
}

export function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
  const { publishedContent } = useCms();

  if (!receipt) return null;

  const officialName = publishedContent.global.fullName || INSTITUTE_INFO.fullName;
  const officialEmail = publishedContent.global.email || INSTITUTE_INFO.email;
  const officialPhone = publishedContent.global.phones?.[0] || INSTITUTE_INFO.phones[0];
  const logoSrc = publishedContent.global.logoUrl || undefined;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A1B38]/60 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden print-sheet">
        {/* Controls (hidden when printing / saving as PDF) */}
        <div className="no-print px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <p id="receipt-modal-title" className="text-xs font-semibold text-[#0F1E36]">
            Official Payment Receipt · <span className="font-mono text-royal-800">{receipt.receiptNumber}</span>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-royal-900 text-white text-xs font-semibold rounded-md hover:bg-royal-800 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable official receipt sheet */}
        <div className="p-6 sm:p-8 space-y-6 bg-white">
          <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-royal-900 pb-5">
            <div className="flex items-start gap-3">
              <BrandMark logoSrc={logoSrc} size={46} variant="dark" />
              <div className="space-y-0.5">
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-royal-900 leading-tight">
                  {officialName}
                </h2>
                <p className="text-[11px] text-slate-600">{publishedContent.global.motto || INSTITUTE_INFO.motto}</p>
                <p className="text-[11px] text-slate-500">
                  {officialEmail} · {officialPhone}
                </p>
              </div>
            </div>
            <div className="sm:text-right shrink-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold-700">
                Official Receipt
              </p>
              <p className="font-mono text-sm font-bold text-[#0F1E36] mt-0.5">
                {receipt.receiptNumber}
              </p>
              <p className="text-[11px] text-emerald-800 font-semibold mt-0.5">Confirmed Payment</p>
            </div>
          </header>

          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Received From
              </p>
              <p className="text-sm font-semibold text-[#0F1E36]">{receipt.studentName}</p>
              <p className="font-mono text-[11px] text-royal-800">
                Student ID: {receipt.studentAccountId || receipt.studentId}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Transaction Details
              </p>
              <p className="font-mono text-[11px] text-[#0F1E36]">
                Ref: {receipt.transactionRef}
              </p>
              <p className="text-[11px] text-slate-600">
                Payment Date: <span className="font-medium text-[#0F1E36]">{receipt.paymentDate}</span>
              </p>
              <p className="text-[11px] text-slate-600">
                Method: <span className="font-medium text-[#0F1E36]">{receipt.paymentMethod}</span>
              </p>
              {receipt.externalReference && (
                <p className="text-[11px] text-slate-600">
                  Ext. Ref: <span className="font-mono">{receipt.externalReference}</span>
                </p>
              )}
            </div>
          </section>

          <section className="border border-slate-200 rounded-lg overflow-hidden text-xs">
            <table className="w-full text-left">
              <thead className="bg-royal-900 text-white">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Description</th>
                  <th className="py-2.5 px-4 font-semibold">Billing Period</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Amount Received</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-slate-200">
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-[#0F1E36]">{receipt.description}</p>
                    {receipt.courseTitle && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {receipt.courseTitle}
                        {receipt.subscriptionType ? ` · ${receipt.subscriptionType} Subscription` : ''}
                      </p>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                    {receipt.billingPeriod}
                  </td>
                  <td className="py-3.5 px-4 text-right font-semibold font-mono text-[#0F1E36] whitespace-nowrap">
                    {formatMoney(receipt.amountReceived, receipt.currency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-slate-200 pt-4 text-xs">
            <div className="space-y-1 text-[11px] text-slate-500">
              <p>
                Confirmed by: <span className="text-[#0F1E36] font-medium">{receipt.confirmedBy}</span>
              </p>
              <p>
                Issued on:{' '}
                <span className="font-mono">
                  {new Date(receipt.confirmedAt).toLocaleString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </p>
            </div>
            <div className="sm:text-right space-y-1 min-w-[200px]">
              <div className="flex items-center justify-between sm:justify-end gap-4">
                <span className="text-slate-600">Total Received</span>
                <span className="font-mono text-base font-bold text-emerald-800">
                  {formatMoney(receipt.amountReceived, receipt.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-4">
                <span className="text-slate-600">Remaining Balance</span>
                <span className="font-mono font-semibold text-[#0F1E36]">
                  {formatMoney(receipt.remainingBalance, receipt.currency)}
                </span>
              </div>
            </div>
          </section>

          <footer className="border-t border-gold-200 bg-gold-50/50 rounded-md p-3.5 text-[11px] text-slate-600 leading-relaxed">
            {receipt.footerNote}
          </footer>
        </div>
      </div>
    </div>
  );
}
