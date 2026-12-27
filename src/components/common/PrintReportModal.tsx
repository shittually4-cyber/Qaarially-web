import { Download, Printer, X } from 'lucide-react';
import { INSTITUTE_INFO } from '../../data/mockData';
import { PaymentRecord, ReportRecord, StudentProfile } from '../../types';
import { BrandMark } from './BrandMark';
import { formatCurrency } from '../../data/mockData';

interface PrintReportModalProps {
  report: ReportRecord | null;
  student: StudentProfile | undefined;
  onClose: () => void;
}

export function PrintReportModal({ report, student, onClose }: PrintReportModalProps) {
  if (!report || !student) return null;

  const handleDownload = () => {
    const content = [
      `${INSTITUTE_INFO.fullName}`,
      `Motto: ${INSTITUTE_INFO.motto}`,
      `--------------------------------------------------`,
      `ACADEMIC PROGRESS REPORT (${report.periodType})`,
      `Period: ${report.periodLabel}`,
      `Generated: ${report.generatedDate}`,
      `Student: ${student.fullName} (${student.studentCode})`,
      `Assigned Tutor: ${report.tutorName}`,
      `--------------------------------------------------`,
      `Attendance Rate: ${report.attendanceRate}%`,
      `New Memorization (Hifz) in Period: ${report.hifzPagesInPeriod} pages (tracked separately)`,
      `Revision (Muraja'ah) in Period: ${report.murajaahPagesInPeriod} pages (tracked separately)`,
      `Average Assessment Score: ${report.averageAssessment}%`,
      `--------------------------------------------------`,
      `Summary:\n${report.summary}`,
      `\nStrengths:\n${report.strengths}`,
      `\nRecommendations:\n${report.recommendations}`,
      `\n--------------------------------------------------`,
      `Official Email: ${INSTITUTE_INFO.email}`,
      `Contact: ${INSTITUTE_INFO.phones.join(' | ')}`,
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `QAARI_Ally_${student.studentCode}_${report.periodLabel.replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/55 p-4 overflow-y-auto" role="dialog" aria-modal="true">
      <div className="bg-white rounded-lg border border-slate-200 max-w-2xl w-full shadow-2xl my-auto print-sheet">
        {/* Action bar (hidden on print) */}
        <div className="no-print px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50 rounded-t-lg">
          <span className="text-xs font-medium text-slate-600">Print-Friendly Academic Report Preview</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-royal-800 text-white rounded-md hover:bg-royal-900 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Report
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-800 rounded-md cursor-pointer"
              aria-label="Close report preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Sheet */}
        <div className="p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="flex items-center gap-3.5">
              <BrandMark size={44} />
              <div>
                <h2 className="font-serif text-xl font-semibold text-royal-900 leading-tight">
                  {INSTITUTE_INFO.fullName}
                </h2>
                <p className="text-xs text-gold-700 mt-0.5">{INSTITUTE_INFO.motto}</p>
              </div>
            </div>
            <div className="text-right text-xs text-slate-500">
              <p className="font-semibold text-[#0F1E36]">{report.periodType} Progress Report</p>
              <p className="mt-0.5 font-mono">{report.generatedDate}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-100 text-xs">
            <div>
              <p className="text-slate-500">Student Name</p>
              <p className="font-semibold text-[#0F1E36] mt-0.5">{student.fullName}</p>
            </div>
            <div>
              <p className="text-slate-500">Student ID</p>
              <p className="font-mono font-medium text-royal-800 mt-0.5">{student.studentCode}</p>
            </div>
            <div>
              <p className="text-slate-500">Reporting Period</p>
              <p className="font-semibold text-[#0F1E36] mt-0.5">{report.periodLabel}</p>
            </div>
            <div>
              <p className="text-slate-500">Tutor</p>
              <p className="font-medium text-[#0F1E36] mt-0.5">{report.tutorName}</p>
            </div>
          </div>

          {/* Strictly separated Hifz vs Muraja'ah metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-3.5 border border-slate-200 rounded-md">
              <p className="text-[11px] text-slate-500">Attendance Rate</p>
              <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F1E36]">
                {report.attendanceRate}%
              </p>
            </div>
            <div className="p-3.5 border border-royal-100 bg-royal-50/50 rounded-md">
              <p className="text-[11px] text-royal-800">Hifz (New Pages)</p>
              <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-royal-900">
                {report.hifzPagesInPeriod} pg
              </p>
            </div>
            <div className="p-3.5 border border-gold-200 bg-gold-50/50 rounded-md">
              <p className="text-[11px] text-gold-700">Muraja&apos;ah (Revised)</p>
              <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-gold-700">
                {report.murajaahPagesInPeriod} pg
              </p>
            </div>
            <div className="p-3.5 border border-slate-200 rounded-md">
              <p className="text-[11px] text-slate-500">Assessment Avg</p>
              <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F1E36]">
                {report.averageAssessment}%
              </p>
            </div>
          </div>

          <div className="space-y-4 text-sm leading-relaxed text-slate-700">
            <div>
              <h4 className="text-xs font-semibold text-[#0F1E36] mb-1">Academic Summary</h4>
              <p>{report.summary}</p>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-[#0F1E36] mb-1">Key Strengths</h4>
              <p>{report.strengths}</p>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-[#0F1E36] mb-1">Tutor Recommendations</h4>
              <p>{report.recommendations}</p>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>{INSTITUTE_INFO.email} · {INSTITUTE_INFO.phones.join(' · ')}</span>
            <span>{INSTITUTE_INFO.name} Academic Record</span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PrintReceiptModalProps {
  payment: PaymentRecord | null;
  onClose: () => void;
}

export function PrintReceiptModal({ payment, onClose }: PrintReceiptModalProps) {
  if (!payment) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/55 p-4" role="dialog" aria-modal="true">
      <div className="bg-white rounded-lg border border-slate-200 max-w-lg w-full shadow-2xl print-sheet">
        <div className="no-print px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50 rounded-t-lg">
          <span className="text-xs font-medium text-slate-600">Tuition Record Preview</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-royal-800 text-white rounded-md hover:bg-royal-900 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button type="button" onClick={onClose} className="p-1.5 text-slate-500 hover:text-slate-800 cursor-pointer" aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="p-8 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
            <BrandMark size={38} />
            <div>
              <h3 className="font-serif text-lg font-semibold text-royal-900">{INSTITUTE_INFO.name}</h3>
              <p className="text-xs text-slate-500">Payment Summary · {payment.reference}</p>
            </div>
          </div>
          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Student</dt>
              <dd className="font-semibold text-[#0F1E36]">{payment.studentName}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Description</dt>
              <dd className="font-medium text-[#0F1E36] text-right">{payment.description}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Billing Period</dt>
              <dd className="font-medium text-[#0F1E36]">{payment.billingPeriod}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Due Date</dt>
              <dd className="font-mono text-[#0F1E36]">{payment.dueDate}</dd>
            </div>
            {payment.paidDate && (
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Date Paid</dt>
                <dd className="font-mono text-[#0F1E36]">{payment.paidDate}</dd>
              </div>
            )}
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Status</dt>
              <dd className="font-semibold text-[#0F1E36]">{payment.status}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4 text-sm">
              <dt className="font-semibold text-[#0F1E36]">Total Amount</dt>
              <dd className="font-mono font-semibold text-royal-900 tabular-nums">
                {formatCurrency(payment.amount, payment.currency)}
              </dd>
            </div>
          </dl>
          <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
            No online payment gateway is connected in this frontend-only phase.
          </p>
        </div>
      </div>
    </div>
  );
}
