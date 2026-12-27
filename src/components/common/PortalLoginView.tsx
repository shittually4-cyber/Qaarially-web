import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Info, Lock, Mail, MailCheck } from 'lucide-react';
import { INSTITUTE_INFO } from '../../data/mockData';
import { ManagedAccountCategory } from '../../types/accounts';
import type { PortalAuthenticatedUser } from '../../types/academic';
import { portalSignIn } from '../../utils/authLifecycleApi';
import { BrandMark } from './BrandMark';
import { OtpVerificationModal } from './OtpVerificationModal';

interface PortalLoginViewProps {
  roleLabel: string;
  heading: string;
  subtitle: string;
  identifierLabel: string;
  identifierPlaceholder: string;
  identifierHint: string;
  instructions: string[];
  primaryLinkLabel: string;
  onPrimaryLink: () => void;
  onBackHome: () => void;
  onSwitchRole?: { label: string; onClick: () => void }[];
  previewActionLabel?: string;
  previewActionNote?: string;
  onPreviewAction?: () => void;
  accountCategory?: ManagedAccountCategory;
  onAuthenticated?: (payload: { token: string; user: PortalAuthenticatedUser }) => void;
}

/**
 * Clean frontend login interface for Student and Parent/Guardian portals.
 * Never fabricates accounts or simulates successful login without backend authentication.
 */
export function PortalLoginView({
  roleLabel,
  heading,
  subtitle,
  identifierLabel,
  identifierPlaceholder,
  identifierHint,
  instructions,
  primaryLinkLabel,
  onPrimaryLink,
  onBackHome,
  onSwitchRole,
  previewActionLabel,
  previewActionNote,
  onPreviewAction,
  accountCategory,
  onAuthenticated,
}: PortalLoginViewProps) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [resetEmail, setResetEmail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [otpModalPurpose, setOtpModalPurpose] = useState<'activation' | 'password_reset' | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthNotice(null);
    if (!identifier.trim() || !password.trim()) {
      setFormError(`Please enter your ${identifierLabel.toLowerCase()} and password.`);
      return;
    }
    setFormError(null);
    setSubmitting(true);
    const res = await portalSignIn({
      identifier: identifier.trim(),
      password,
      category: accountCategory,
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    setAuthNotice(
      `Welcome, ${res.data.user.fullName} (${res.data.user.accountId}). Your verified ${roleLabel} credentials were accepted and your account is Active.`
    );
    setPassword('');
    if (res.data.token && res.data.user) {
      onAuthenticated?.({
        token: res.data.token,
        user: {
          id: res.data.user.userId,
          accountId: res.data.user.accountId,
          category: res.data.user.category,
          fullName: res.data.user.fullName,
          email: res.data.user.email,
        },
      });
    }
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthNotice(null);
    if (!resetEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    setFormError(null);
    setOtpModalPurpose('password_reset');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Compact top navigation bar matching existing brand style */}
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackHome}
          className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <BrandMark size={30} />
          <span className="font-serif text-lg font-semibold text-royal-900">
            {INSTITUTE_INFO.name}
          </span>
        </button>

        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-royal-900 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Website
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12 lg:py-16">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 rounded-xl overflow-hidden border border-slate-200 bg-white shadow-sm">
          {/* Left Institutional Panel */}
          <div className="lg:col-span-5 bg-royal-900 text-white p-8 lg:p-10 flex flex-col justify-between islamic-lattice">
            <div className="space-y-4">
              <p className="text-xs font-medium text-gold-400">{roleLabel}</p>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold leading-tight">
                {heading}
              </h1>
              <p className="text-sm text-slate-200 leading-relaxed">{subtitle}</p>
            </div>

            <div className="mt-8 pt-6 border-t border-white/15 space-y-3">
              <p className="text-xs font-semibold text-gold-400">Access Instructions</p>
              <ul className="space-y-2 text-xs text-slate-200 leading-relaxed list-disc pl-4">
                {instructions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-center">
            {mode === 'login' ? (
              <div className="space-y-6">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">Sign In</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Frontend login interface — access is restricted to recognised accounts once backend authentication is enabled.
                  </p>
                </div>

                {authNotice && (
                  <div className="p-4 bg-royal-50 border border-royal-100 rounded-md flex items-start gap-2.5 text-xs text-royal-900 leading-relaxed">
                    <Info className="w-4 h-4 text-royal-800 shrink-0 mt-0.5" />
                    <span>{authNotice}</span>
                  </div>
                )}

                <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
                  <label className="block text-xs">
                    <span className="font-medium text-slate-700">{identifierLabel} *</span>
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={identifierPlaceholder}
                      autoComplete="username"
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                    />
                    <span className="mt-1 block text-[11px] text-slate-500">{identifierHint}</span>
                  </label>

                  <label className="block text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-700">Password *</span>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setFormError(null);
                          setAuthNotice(null);
                        }}
                        className="text-xs font-medium text-royal-800 hover:underline cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative mt-1.5">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-royal-800 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </label>

                  {formError && <p className="text-xs font-medium text-rose-700">{formError}</p>}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Lock className="w-4 h-4" />
                    {submitting ? 'Verifying...' : 'Sign In'}
                  </button>
                </form>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => setOtpModalPurpose('activation')}
                    className="inline-flex items-center gap-1.5 font-medium text-royal-800 hover:underline cursor-pointer"
                  >
                    <MailCheck className="w-3.5 h-3.5" />
                    Verify Email / Activate Invited Account
                  </button>
                </div>

                {onPreviewAction && previewActionLabel && (
                  <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="text-xs leading-relaxed">
                        <p className="font-semibold text-[#0F1E36]">Interactive Frontend Demonstration</p>
                        {previewActionNote && (
                          <p className="text-slate-600 mt-0.5">{previewActionNote}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={onPreviewAction}
                        className="px-3.5 py-2 text-xs font-semibold bg-white border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {previewActionLabel}
                      </button>
                    </div>
                  </div>
                )}

                <div className="pt-5 border-t border-slate-200 space-y-3 text-xs text-slate-600">
                  <p>
                    New to {INSTITUTE_INFO.name}?{' '}
                    <button
                      type="button"
                      onClick={onPrimaryLink}
                      className="font-semibold text-royal-800 hover:underline cursor-pointer"
                    >
                      {primaryLinkLabel}
                    </button>
                  </p>
                  {onSwitchRole && onSwitchRole.length > 0 && (
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span>Other sections:</span>
                      {onSwitchRole.map((s) => (
                        <button
                          key={s.label}
                          type="button"
                          onClick={s.onClick}
                          className="text-royal-800 hover:underline font-medium cursor-pointer"
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">Reset Password</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Enter the email address associated with your institute account.
                  </p>
                </div>

                {authNotice && (
                  <div className="p-4 bg-royal-50 border border-royal-100 rounded-md flex items-start gap-2.5 text-xs text-royal-900 leading-relaxed">
                    <Info className="w-4 h-4 text-royal-800 shrink-0 mt-0.5" />
                    <span>{authNotice}</span>
                  </div>
                )}

                <form onSubmit={handleForgotSubmit} className="space-y-4" noValidate>
                  <label className="block text-xs">
                    <span className="font-medium text-slate-700">Registered Email Address *</span>
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                    />
                  </label>

                  {formError && <p className="text-xs font-medium text-rose-700">{formError}</p>}

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 transition-colors cursor-pointer"
                  >
                    <Mail className="w-4 h-4" />
                    Request Password Help
                  </button>
                </form>

                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setFormError(null);
                      setAuthNotice(null);
                    }}
                    className="inline-flex items-center gap-1 font-medium text-royal-800 hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Sign In
                  </button>
                  <a href={`mailto:${INSTITUTE_INFO.email}`} className="text-slate-600 hover:text-royal-800 font-mono text-[11px]">
                    {INSTITUTE_INFO.email}
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <OtpVerificationModal
        open={Boolean(otpModalPurpose)}
        purpose={otpModalPurpose || 'activation'}
        category={accountCategory}
        initialEmail={otpModalPurpose === 'password_reset' ? resetEmail : identifier.includes('@') ? identifier : ''}
        onClose={() => setOtpModalPurpose(null)}
        onCompleted={(msg) => {
          setAuthNotice(msg);
          setMode('login');
        }}
      />
    </div>
  );
}
