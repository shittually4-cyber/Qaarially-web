import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  LogOut,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { BrandMark } from '../common/BrandMark';

interface AdminLandingViewProps {
  onBackToWebsite: () => void;
  onLoggedOut: () => void;
}

const formatTimestamp = (iso?: string): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const PLANNED_MODULES = [
  {
    title: 'Website Content Management',
    description: 'Dedicated editors for public pages, programmes, FAQs, media assets, and navigation.',
  },
  {
    title: 'Admissions Review Queue',
    description: 'Structured review of incoming applications and enrolment status updates.',
  },
  {
    title: 'Student, Parent & Tutor Accounts',
    description: 'Authorised account provisioning, parent-link oversight, and tutor assignments.',
  },
  {
    title: 'Institutional Settings & Audit Log',
    description: 'Email reset delivery, persistent database integration, and activity tracking.',
  },
];

export function AdminLandingView({ onBackToWebsite, onLoggedOut }: AdminLandingViewProps) {
  const { publishedContent, adminSession, logoutAdmin } = useCms();
  const [signingOut, setSigningOut] = useState(false);

  const global = publishedContent.global;

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logoutAdmin();
    } finally {
      setSigningOut(false);
      onLoggedOut();
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F1E36] flex flex-col">
      {/* Protected Header */}
      <header className="bg-royal-950 text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark logoSrc={global.logoUrl || undefined} size={32} variant="light" />
            <div className="min-w-0">
              <p className="font-serif text-lg font-semibold leading-tight truncate">
                {global.name}
              </p>
              <p className="text-[11px] text-gold-400 leading-tight truncate">
                Admin Dashboard · Protected Area
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onBackToWebsite}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-gold-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Public Website
            </button>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white/10 hover:bg-rose-600/90 text-white border border-white/15 rounded-md transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {signingOut ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              {signingOut ? 'Signing out...' : 'Log Out'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Protected Landing Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 space-y-10">
        {/* Welcome Banner */}
        <section className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4" />
              Authenticated Administrator Session Active
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F1E36]">
              Welcome, {adminSession?.displayName || 'Administrator'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              This is the protected landing page for the {global.fullName} Admin Dashboard. The secure entry point, server-verified session check, and logout invalidation are now active. Full administrative modules will be connected here in subsequent stages.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 min-w-[260px] space-y-3 text-xs">
            <div className="flex items-center gap-2 text-royal-900 font-semibold">
              <UserCheck className="w-4 h-4 text-gold-600" />
              <span>Current Session Details</span>
            </div>
            <div className="space-y-2 border-t border-slate-200 pt-3">
              <div>
                <p className="text-slate-500">Account</p>
                <p className="font-medium text-[#0F1E36] break-all">
                  {adminSession?.email || '—'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Role</p>
                <p className="font-medium text-[#0F1E36]">
                  {adminSession?.role || 'Administrator'}
                </p>
              </div>
              <div className="flex items-start gap-1.5 text-slate-600 pt-1">
                <Clock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
                <div>
                  <p className="text-[11px] font-mono">
                    Signed in: {formatTimestamp(adminSession?.signedInAt)}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500">
                    Expires: {formatTimestamp(adminSession?.expiresAt)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stage Roadmap (Informational Only — No Unfinished Modules) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">
                Upcoming Administrative Modules
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Scheduled for subsequent stages after this Stage 1 access foundation.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500 shrink-0">Stage 1 Complete</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PLANNED_MODULES.map((item, idx) => (
              <div
                key={item.title}
                className="bg-white border border-slate-200 rounded-lg p-5 space-y-1.5"
              >
                <p className="text-[11px] font-mono text-gold-700">
                  Planned Stage {idx + 2}
                </p>
                <h3 className="text-sm font-semibold text-[#0F1E36]">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Honest Security Boundary Note */}
        <section className="bg-royal-50/70 border border-royal-100 rounded-lg p-5 flex items-start gap-3 text-xs text-royal-900">
          <ShieldCheck className="w-4 h-4 text-royal-800 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Session Safeguards:</strong> Your session token is verified server-side on entry to this route, kept only in active page memory (never saved to browser localStorage), and immediately invalidated on the server when you click Log Out or refresh the page.
          </p>
        </section>

        <div className="sm:hidden pt-2 text-center">
          <button
            type="button"
            onClick={onBackToWebsite}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-royal-800 hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Public Website
          </button>
        </div>
      </main>
    </div>
  );
}
