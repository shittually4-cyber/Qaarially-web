import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MailCheck,
  RefreshCw,
  X,
} from 'lucide-react';
import { ManagedAccountCategory } from '../../types/accounts';
import {
  activateInvitedAccount,
  confirmPasswordReset,
  requestEmailOtp,
  verifyEmailOtp,
} from '../../utils/authLifecycleApi';

interface OtpVerificationModalProps {
  open: boolean;
  purpose: 'activation' | 'password_reset';
  category?: ManagedAccountCategory;
  initialEmail?: string;
  onClose: () => void;
  onCompleted?: (message: string) => void;
}

export function OtpVerificationModal({
  open,
  purpose,
  category,
  initialEmail = '',
  onClose,
  onCompleted,
}: OtpVerificationModalProps) {
  const [step, setStep] = useState<'email' | 'otp' | 'password' | 'done'>('email');
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [verificationToken, setVerificationToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [expiresInSec, setExpiresInSec] = useState(0);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStep('email');
      setEmail(initialEmail);
      setOtp('');
      setVerificationToken('');
      setPassword('');
      setConfirmPassword('');
      setError(null);
      setInfo(null);
    }
  }, [open, initialEmail, purpose]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      setExpiresInSec((v) => (v > 0 ? v - 1 : 0));
      setCooldownSec((v) => (v > 0 ? v - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open]);

  if (!open) return null;

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid registered email address.');
      return;
    }
    setBusy(true);
    setError(null);
    setInfo(null);
    const res = await requestEmailOtp({
      email: email.trim(),
      purpose,
      category,
    });
    setBusy(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }
    setExpiresInSec(res.data.expiresInSeconds || 300);
    setCooldownSec(res.data.resendCooldownSeconds || 60);
    setOtp('');
    setInfo(
      res.data.message ||
        'A 6-digit verification code has been sent to your registered email address.'
    );
    setStep('otp');
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = otp.replace(/\D+/g, '').slice(0, 6);
    if (cleaned.length !== 6) {
      setError('Please enter the exact 6-digit verification code.');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await verifyEmailOtp({
      email: email.trim(),
      otp: cleaned,
      purpose,
    });
    setBusy(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (!res.data.verificationToken) {
      setError('Verification completed, but password setup is unavailable for this account.');
      return;
    }
    setVerificationToken(res.data.verificationToken);
    setInfo('Email verified successfully. Please choose a secure password below.');
    setStep('password');
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);

    const res =
      purpose === 'activation'
        ? await activateInvitedAccount({ verificationToken, password })
        : await confirmPasswordReset({ verificationToken, newPassword: password });
    setBusy(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }
    const successMsg =
      res.data.message ||
      (purpose === 'activation'
        ? 'Account activated. You can now sign in with your new password.'
        : 'Password updated successfully. Please sign in.');
    setInfo(successMsg);
    setStep('done');
    onCompleted?.(successMsg);
  };

  const title =
    purpose === 'activation' ? 'Verify Email & Activate Account' : 'Reset Account Password';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-royal-900 text-white border-b-2 border-gold-500 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] tracking-[0.14em] uppercase text-gold-400 font-semibold">
              QAARI Ally Institute
            </p>
            <h2 className="font-serif text-xl font-semibold">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Close verification dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          {info && (
            <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>{info}</span>
            </div>
          )}
          {error && (
            <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === 'email' && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <p className="text-slate-600 leading-relaxed">
                {purpose === 'activation'
                  ? 'Enter the email address registered by your administrator to receive a single-use 6-digit verification code. Already received an invitation code?'
                  : 'Enter your registered email address to receive a single-use 6-digit password reset code.'}
              </p>
              <label className="block">
                <span className="font-medium text-slate-700">Registered Email Address *</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </label>
              <div className="flex flex-col gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 disabled:opacity-60 cursor-pointer"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <MailCheck className="w-4 h-4" />}
                  {busy ? 'Sending Code...' : 'Send 6-Digit Verification Code'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!email.trim()) {
                      setError('Enter your registered email address first.');
                      return;
                    }
                    setError(null);
                    setExpiresInSec(300);
                    setStep('otp');
                  }}
                  className="text-[11px] font-medium text-royal-800 hover:underline py-1 cursor-pointer"
                >
                  I already have a 6-digit code from my invitation email
                </button>
              </div>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="truncate font-medium text-[#0F1E36]">{email}</span>
                {expiresInSec > 0 ? (
                  <span className="font-mono text-royal-800 shrink-0">
                    Expires in {formatCountdown(expiresInSec)}
                  </span>
                ) : (
                  <span className="text-rose-700 font-semibold shrink-0">Code expired</span>
                )}
              </div>
              <label className="block">
                <span className="font-medium text-slate-700">6-Digit Verification Code *</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D+/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="mt-1.5 w-full px-4 py-3 text-center text-2xl font-mono tracking-[0.45em] border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                />
              </label>

              <button
                type="submit"
                disabled={busy || otp.length !== 6}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 disabled:opacity-50 cursor-pointer"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Verify Code
              </button>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                <button
                  type="button"
                  disabled={cooldownSec > 0 || busy}
                  onClick={() => handleRequestOtp()}
                  className="inline-flex items-center gap-1 font-medium text-royal-800 hover:underline disabled:text-slate-400 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  {cooldownSec > 0 ? `Resend in ${cooldownSec}s` : 'Resend 6-digit code'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setError(null);
                  }}
                  className="text-slate-500 hover:underline cursor-pointer"
                >
                  Change email
                </button>
              </div>
            </form>
          )}

          {step === 'password' && (
            <form onSubmit={handleSetPassword} className="space-y-4">
              <label className="block">
                <span className="font-medium text-slate-700">
                  {purpose === 'activation' ? 'Create Initial Password *' : 'New Password *'}
                </span>
                <div className="relative mt-1.5">
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-300 rounded-md"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 cursor-pointer"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="font-medium text-slate-700">Confirm Password *</span>
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 disabled:opacity-60 cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                {purpose === 'activation' ? 'Set Password & Activate Account' : 'Save New Password'}
              </button>
            </form>
          )}

          {step === 'done' && (
            <div className="space-y-4 text-center py-2">
              <p className="text-slate-600 leading-relaxed">
                You may now close this window and sign in to your portal using your email address or Account ID.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 cursor-pointer"
              >
                Return to Sign In
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
