import React, { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../core/auth/AuthContext';
import { BcasLogo } from '../components/shared/BcasLogo';

export const LoginPage: React.FC = () => {
  const {
    signInWithEmailPassword,
    registerWithEmailPassword,
    signInWithGoogle,
    authError,
    emailProviderNotEnabled,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'activate'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signInWithEmailPassword(email, password);
      } else {
        await registerWithEmailPassword(email, password, displayName);
      }
    } catch {
      // Error surfaced via authError
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle();
    } catch {
      // Error surfaced via authError
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          {/* Left Institutional Summary */}
          <div className="lg:col-span-7 bg-[#0F2D52] text-white p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3.5">
                <BcasLogo size="lg" className="border-white/20" />
                <div>
                  <h1 className="font-display text-xl font-bold tracking-tight text-white">
                    BCAS ScheduleHub
                  </h1>
                  <p className="text-xs text-slate-300">
                    British College of Applied Studies · Colombo City Campus
                  </p>
                </div>
              </div>

              <div className="mt-10">
                <p className="text-xs font-semibold tracking-wider text-amber-300">
                  Academic Schedule Governance
                </p>
                <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold leading-tight text-balance">
                  BCAS City Campus – Schedule Management System
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-200 max-w-lg">
                  Centralized administration platform starting with Lecturer Late Arrival
                  Management—delivering live punctuality analytics, department comparisons,
                  and audit-ready Excel and PDF reporting.
                </p>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-8 border-t border-white/15">
              <div className="flex items-start gap-3">
                <Clock className="h-4 w-4 text-amber-300 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-white">Asia/Colombo Precision</p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Automatic late-minute calculation & duplicate safeguards
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Users className="h-4 w-4 text-amber-300 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-white">Smart Faculty Lookup</p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    83 master lecturers across 11 campus department groups
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="h-4 w-4 text-amber-300 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-white">Executive Reporting</p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Monthly, comparison, annual & cumulative Excel/PDF exports
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-4 w-4 text-amber-300 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-white">Role-Based Security</p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Server-enforced RBAC, audit logs & backup restoration
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Sign-In Panel */}
          <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-center bg-white">
            <div className="flex items-center gap-3 lg:hidden mb-6">
              <BcasLogo size="md" />
              <span className="font-display text-lg font-bold text-[#0F2D52]">
                BCAS ScheduleHub
              </span>
            </div>

            <h2 className="font-display text-xl font-bold text-slate-900">
              {mode === 'signin' ? 'Staff Portal Sign In' : 'Activate Staff Account'}
            </h2>
            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
              {mode === 'signin'
                ? 'Sign in with your BCAS staff email (e.g. admin@bcas.lk or user@bcas.lk) and password.'
                : 'Set a password for an email pre-authorized by the BCAS System Administrator.'}
            </p>

            {/* Mode Switcher */}
            <div className="mt-4 grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMode('signin')}
                className={`rounded-md py-1.5 transition-colors ${
                  mode === 'signin'
                    ? 'bg-white text-[#0F2D52] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Staff Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('activate')}
                className={`rounded-md py-1.5 transition-colors ${
                  mode === 'activate'
                    ? 'bg-white text-[#0F2D52] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Activate Account
              </button>
            </div>

            {authError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {authError}
              </div>
            )}

            {emailProviderNotEnabled && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900 space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                  <span>One-Time Firebase Setup Required</span>
                </div>
                <p>
                  Email/Password sign-in must be switched on in your Firebase project (
                  <code>gen-lang-client-0961011473</code>): open{' '}
                  <a
                    href="https://console.firebase.google.com/project/gen-lang-client-0961011473/authentication/providers"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold underline text-[#0F2D52]"
                  >
                    Firebase Authentication Providers
                  </a>
                  , click <strong>Email/Password → Enable → Save</strong>.
                </p>
                <p>
                  Once enabled, signing in with <code>admin@bcas.lk</code> or{' '}
                  <code>user@bcas.lk</code> will activate automatically—or you can sign in
                  immediately below via Google Workspace (<code>sof23b215@uovt.ac.lk</code>).
                </p>
              </div>
            )}

            <form onSubmit={(e) => void handleEmailSubmit(e)} className="mt-4 space-y-3.5">
              {mode === 'activate' && (
                <div>
                  <label
                    htmlFor="login-display-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Full Name
                  </label>
                  <input
                    id="login-display-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Academic Coordinator"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Campus Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@bcas.lk or user@bcas.lk"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Password
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-9 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || googleSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F2D52] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163d6e] transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {mode === 'signin' ? (
                  <LogIn className="h-4 w-4" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                {submitting
                  ? mode === 'signin'
                    ? 'Signing in...'
                    : 'Activating...'
                  : mode === 'signin'
                  ? 'Sign In'
                  : 'Create & Sign In'}
              </button>
            </form>

            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-[11px] font-medium text-slate-400">or</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <button
              type="button"
              disabled={submitting || googleSubmitting}
              onClick={() => void handleGoogleLogin()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {googleSubmitting ? 'Connecting to Google...' : 'Sign in with Google Workspace'}
            </button>

            <div className="mt-5 border-t border-slate-100 pt-4 text-[11px] text-slate-500 space-y-1">
              <p>Portal access governed by BCAS role-based permissions.</p>
              <p>Active Module: Lecturer Late Arrival Management</p>
            </div>
          </div>
        </div>
      </div>

      <footer className="py-4 px-6 text-center text-xs text-slate-500">
        BCAS City Campus · Schedule Management System
      </footer>
    </div>
  );
};
