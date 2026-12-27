import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { requestAdminPasswordReset } from '../../utils/adminAuth';
import { BrandMark } from '../common/BrandMark';

interface AdminLoginViewProps {
  onBackToWebsite: () => void;
  onAuthenticated: () => void;
  redirectNotice?: string | null;
}

type AuthScreenMode = 'login' | 'forgot' | 'setup';

export function AdminLoginView({
  onBackToWebsite,
  onAuthenticated,
  redirectNotice,
}: AdminLoginViewProps) {
  const { publishedContent, adminAuthStatus, loginAdmin, setupFirstRunAdmin } = useCms();
  const global = publishedContent.global;

  const needsInitialSetup = adminAuthStatus?.configured === false;
  const [mode, setMode] = useState<AuthScreenMode>('login');
  const activeMode: AuthScreenMode = needsInitialSetup && mode === 'login' ? 'setup' : mode;

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run setup form state (shown only when ADMIN_PASSCODE env var is unset and unclaimed)
  const [setupName, setSetupName] = useState(global.founder || 'Institute Administrator');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);

  // Forgot password state
  const [resetEmail, setResetEmail] = useState('');
  const [resetResult, setResetResult] = useState<{
    deliveryMode: 'not_configured' | 'queued';
    message: string;
  } | null>(null);

  // Shared UI states
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetMessages = () => {
    setError(null);
    setResetResult(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const cleanId = identifier.trim();
    if (!cleanId) {
      setError('Please enter your administrator email address or username.');
      return;
    }
    if (!password) {
      setError('Please enter your administrator password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginAdmin(cleanId, password);
      if (!res.ok) {
        setError(res.error || 'Invalid administrator credentials. Please try again.');
        return;
      }
      setPassword('');
      onAuthenticated();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const cleanEmail = setupEmail.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid administrator email address.');
      return;
    }
    if (setupPassword.length < 6) {
      setError('Please choose a password with at least 6 characters.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setError('Passwords do not match. Please re-enter the same password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await setupFirstRunAdmin(setupName.trim(), cleanEmail, setupPassword);
      if (!res.ok) {
        setError(res.error || 'Could not complete administrator setup.');
        return;
      }
      setSetupPassword('');
      setSetupConfirm('');
      onAuthenticated();
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const cleanEmail = resetEmail.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid registered email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestAdminPasswordReset(cleanEmail);
      if (!res.ok) {
        setError(res.error || 'Unable to process your password reset request.');
        return;
      }
      setResetResult({
        deliveryMode: res.deliveryMode || 'not_configured',
        message:
          res.message ||
          'If this email is registered for an administrator account, a reset link will be sent.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A1B38] text-white flex flex-col islamic-lattice">
      {/* Minimal Top Bar */}
      <header className="w-full max-w-5xl mx-auto px-6 py-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <BrandMark logoSrc={global.logoUrl || undefined} size={34} variant="light" />
          <div className="min-w-0">
            <p className="font-serif text-lg font-semibold tracking-tight text-white truncate">
              {global.name}
            </p>
            <p className="text-[11px] text-gold-400 tracking-wide truncate">
              Administrative Entry Point
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToWebsite}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-gold-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Return to website
        </button>
      </header>

      {/* Centered Single-Column Institutional Card (distinct from public portal split layouts) */}
      <main className="flex-1 flex items-center justify-center px-6 pb-16 pt-4">
        <div className="w-full max-w-md bg-white text-[#0F1E36] rounded-xl border border-gold-400/30 shadow-2xl overflow-hidden">
          <div className="h-1 w-full bg-gradient-to-r from-royal-900 via-gold-500 to-royal-900" />

          <div className="p-8 sm:p-9 space-y-6">
            {/* Heading */}
            <div className="text-center space-y-2.5">
              <div className="w-12 h-12 mx-auto rounded-full bg-royal-950 flex items-center justify-center border border-gold-400/40">
                {activeMode === 'forgot' ? (
                  <KeyRound className="w-5 h-5 text-gold-400" />
                ) : activeMode === 'setup' ? (
                  <ShieldCheck className="w-5 h-5 text-gold-400" />
                ) : (
                  <Lock className="w-5 h-5 text-gold-400" />
                )}
              </div>
              <h1 className="font-serif text-3xl font-semibold text-[#0F1E36] tracking-tight">
                {activeMode === 'forgot'
                  ? 'Reset Administrator Password'
                  : activeMode === 'setup'
                  ? 'First-Run Administrator Setup'
                  : 'Administrator Login'}
              </h1>
              <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                {activeMode === 'forgot'
                  ? 'Enter your registered administrator email to initiate a secure reset request.'
                  : activeMode === 'setup'
                  ? 'No server administrator passcode is configured yet. Claim this workspace by setting your initial administrator account.'
                  : `Restricted access for authorised ${global.name} administrators only.`}
              </p>
            </div>

            {redirectNotice && activeMode === 'login' && (
              <div className="flex items-start gap-2.5 p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>{redirectNotice}</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* MODE 1: STANDARD ADMINISTRATOR LOGIN */}
            {activeMode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
                <label className="block text-xs">
                  <span className="font-medium text-slate-700">Email Address or Username</span>
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Enter administrator email or username"
                    autoComplete="username"
                    disabled={submitting}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20 focus:border-royal-800 disabled:bg-slate-50"
                  />
                </label>

                <label className="block text-xs">
                  <span className="font-medium text-slate-700">Password</span>
                  <div className="relative mt-1.5">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      disabled={submitting}
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20 focus:border-royal-800 disabled:bg-slate-50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-royal-900 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setResetEmail(identifier.includes('@') ? identifier : '');
                      setMode('forgot');
                    }}
                    className="text-xs font-medium text-royal-800 hover:text-royal-950 hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 text-gold-400" />
                      Login
                    </>
                  )}
                </button>
              </form>
            )}

            {/* MODE 2: FIRST-RUN ADMIN SETUP (only when ADMIN_PASSCODE env var is unset and unclaimed) */}
            {activeMode === 'setup' && (
              <form onSubmit={handleSetupSubmit} className="space-y-4" noValidate>
                <div className="p-3 rounded-md bg-royal-50 border border-royal-100 text-[11px] text-royal-900 leading-relaxed">
                  Your password is hashed on the server before storage and this setup form locks automatically once claimed. Configuring <span className="font-mono font-semibold">ADMIN_PASSCODE</span> in server Secrets always takes precedence.
                </div>

                <label className="block text-xs">
                  <span className="font-medium text-slate-700">Administrator Name</span>
                  <input
                    type="text"
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    disabled={submitting}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                  />
                </label>

                <label className="block text-xs">
                  <span className="font-medium text-slate-700">Administrator Email Address</span>
                  <input
                    type="email"
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    placeholder="owner@example.com"
                    autoComplete="username"
                    disabled={submitting}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                  />
                </label>

                <label className="block text-xs">
                  <span className="font-medium text-slate-700">Choose Password</span>
                  <div className="relative mt-1.5">
                    <input
                      type={showSetupPassword ? 'text' : 'password'}
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      autoComplete="new-password"
                      disabled={submitting}
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSetupPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-royal-900 cursor-pointer"
                      aria-label={showSetupPassword ? 'Hide password' : 'Show password'}
                    >
                      {showSetupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>

                <label className="block text-xs">
                  <span className="font-medium text-slate-700">Confirm Password</span>
                  <input
                    type={showSetupPassword ? 'text' : 'password'}
                    value={setupConfirm}
                    onChange={(e) => setSetupConfirm(e.target.value)}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    disabled={submitting}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Setting up...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4 text-gold-400" />
                      Create Admin Access
                    </>
                  )}
                </button>
              </form>
            )}

            {/* MODE 3: FORGOT PASSWORD */}
            {activeMode === 'forgot' && (
              <div className="space-y-4">
                {resetResult ? (
                  <div
                    className={`p-4 rounded-md border text-xs leading-relaxed space-y-2 ${
                      resetResult.deliveryMode === 'queued'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {resetResult.deliveryMode === 'queued' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      )}
                      <p>{resetResult.message}</p>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleForgotSubmit} className="space-y-4" noValidate>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Registered Email Address</span>
                      <input
                        type="email"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="admin@example.com"
                        autoComplete="email"
                        disabled={submitting}
                        className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        <>
                          <Mail className="w-4 h-4 text-gold-400" />
                          Request Reset Link
                        </>
                      )}
                    </button>
                  </form>
                )}

                <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                  For security, existing passwords are never displayed or disclosed to any user.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setMode('login');
                  }}
                  className="w-full py-2 text-xs font-medium text-royal-800 hover:underline cursor-pointer"
                >
                  Back to Administrator Login
                </button>
              </div>
            )}

            {/* Discreet footer return & session note */}
            <div className="pt-4 border-t border-slate-100 text-center space-y-2">
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Sessions are verified on the server and cleared immediately upon logout.
              </p>
              <button
                type="button"
                onClick={onBackToWebsite}
                className="text-xs text-slate-500 hover:text-royal-900 transition-colors cursor-pointer"
              >
                ← Return to {global.name}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
