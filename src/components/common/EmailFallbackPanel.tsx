import { useState } from 'react';
import { Check, Copy, Info, Mail, MessageCircle } from 'lucide-react';
import { INSTITUTE_INFO } from '../../data/mockData';
import { PreparedEmail, openMailtoLink } from '../../utils/emailDraft';

interface EmailFallbackPanelProps {
  prepared: PreparedEmail;
  title: string;
  description: string;
  onStartAnother: () => void;
  startAnotherLabel: string;
}

/**
 * Honest email-submission handoff panel for frontend-only applications.
 * Never claims an email was already delivered; guides the applicant to send it in their email app
 * or copy the full details manually if no default email client is configured.
 */
export function EmailFallbackPanel({
  prepared,
  title,
  description,
  onStartAnother,
  startAnotherLabel,
}: EmailFallbackPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const fullText = [
      `To: ${prepared.recipient}`,
      `Subject: ${prepared.subject}`,
      ``,
      prepared.body,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      // Fallback for restricted clipboard environments
      const textarea = document.createElement('textarea');
      textarea.value = fullText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 space-y-6">
      <div className="flex items-start gap-4">
        <div className="w-11 h-11 rounded-full bg-royal-50 border border-royal-100 text-royal-800 flex items-center justify-center shrink-0">
          <Mail className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-medium text-gold-700">Action Required to Complete Submission</p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-[#0F1E36]">{title}</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">{description}</p>
        </div>
      </div>

      <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-md flex items-start gap-3 text-xs text-amber-950 leading-relaxed">
        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Your application has not been sent automatically.</p>
          <p className="mt-0.5">
            Please review the prepared draft in your email application and press <strong>Send</strong> to deliver it to{' '}
            <span className="font-mono font-semibold">{prepared.recipient}</span>. If your email app did not open, copy the complete details below and send them manually.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => openMailtoLink(prepared.mailtoUrl)}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 transition-colors cursor-pointer"
        >
          <Mail className="w-4 h-4" />
          Open Email App Again
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium border border-slate-300 bg-white text-slate-700 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Application Details Copied' : 'Copy Complete Application'}
        </button>
        <a
          href={`https://wa.me/${INSTITUTE_INFO.whatsappPrimary}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50"
        >
          <MessageCircle className="w-4 h-4" />
          WhatsApp Office
        </a>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            <strong className="text-[#0F1E36]">To:</strong>{' '}
            <span className="font-mono">{prepared.recipient}</span>
          </span>
          <span>
            <strong className="text-[#0F1E36]">Subject:</strong> {prepared.subject}
          </span>
        </div>
        <textarea
          readOnly
          rows={14}
          value={prepared.body}
          aria-label="Prepared email body"
          className="w-full px-4 py-3 text-xs font-mono leading-relaxed bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none"
        />
      </div>

      <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Official Email: <span className="font-mono text-[#0F1E36]">{INSTITUTE_INFO.email}</span> · {INSTITUTE_INFO.phones.join(' · ')}
        </p>
        <button
          type="button"
          onClick={onStartAnother}
          className="text-xs font-semibold text-royal-800 hover:underline cursor-pointer"
        >
          {startAnotherLabel}
        </button>
      </div>
    </div>
  );
}
