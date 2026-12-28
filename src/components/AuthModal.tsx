import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { AlertCircle, CheckCircle2, Eye, EyeOff, X } from 'lucide-react';
import { auth, facebookProvider, googleProvider } from '../firebase';
import authStudentsPanel from '../assets/images/auth_students_orange_panel.jpg';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const formatAuthError = (err: unknown, providerLabel: string): string => {
    const msg = err instanceof Error ? err.message : `${providerLabel} sign-in failed.`;
    const hostname = typeof window !== 'undefined' ? window.location.hostname : '';

    if (msg.includes('unauthorized-domain') || msg.includes('domain')) {
      return `Preview domain (${hostname}) is not yet authorized in Firebase (reuse-16f2d). Add it under Authentication → Settings → Authorized domains.`;
    }
    if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
      return `${providerLabel} sign-in window was closed before completing. Please try again or use email below.`;
    }
    if (msg.includes('popup-blocked')) {
      return `Browser blocked the ${providerLabel} pop-up. Allow pop-ups for this site or use email below.`;
    }
    if (msg.includes('operation-not-allowed')) {
      return `${providerLabel} sign-in is not yet enabled in Firebase Console → Authentication → Sign-in method for reuse-16f2d.`;
    }
    if (msg.includes('invalid-credential') || msg.includes('wrong-password')) {
      return 'Incorrect email or password. Please check your details and try again.';
    }
    if (msg.includes('email-already-in-use')) {
      return 'An account with this email already exists. Try logging in instead.';
    }
    if (msg.includes('weak-password')) {
      return 'Please choose a password with at least 6 characters.';
    }
    if (msg.includes('invalid-email')) {
      return 'Please enter a valid email address.';
    }
    return msg.replace(/^Firebase:\s*/i, '');
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');
    setInfoMessage('');
    try {
      await signInWithPopup(auth, googleProvider);
      onSuccess();
      onClose();
    } catch (err) {
      setError(formatAuthError(err, 'Google'));
    } finally {
      setLoading(false);
    }
  };

  const handleFacebookSignIn = async () => {
    setLoading(true);
    setError('');
    setInfoMessage('');
    try {
      await signInWithPopup(auth, facebookProvider);
      onSuccess();
      onClose();
    } catch (err) {
      setError(formatAuthError(err, 'Facebook'));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    setInfoMessage('');
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Enter your email address above first, then click Forgot password.');
      return;
    }
    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, trimmed);
      setInfoMessage(`Password reset link sent to ${trimmed}. Check your inbox.`);
    } catch (err) {
      setError(formatAuthError(err, 'Password reset'));
    } finally {
      setResetLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfoMessage('');
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        await sendEmailVerification(cred.user).catch(() => {});
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(formatAuthError(err, 'Email/Password'));
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (nextMode: 'signin' | 'signup') => {
    setMode(nextMode);
    setError('');
    setInfoMessage('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#EEF1F5]/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'signin' ? 'Login to ReUse' : 'Sign up for ReUse'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[940px] my-auto bg-white rounded-[28px] sm:rounded-[34px] p-4 sm:p-6 md:p-7 shadow-[0_30px_80px_-20px_rgba(15,23,42,0.16)]">
        {/* Subtle close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute top-3.5 right-3.5 sm:top-5 sm:right-5 z-20 w-9 h-9 rounded-full flex items-center justify-center text-[#9CA3AF] hover:bg-[#F3F4F6] hover:text-[#111827] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-stretch">
          {/* Left Vibrant Orange Promotional Panel */}
          <div className="md:col-span-6 relative overflow-hidden rounded-[24px] sm:rounded-[28px] bg-gradient-to-b from-[#FF6E1A] via-[#FF8840] to-[#FFCBA0] min-h-[250px] sm:min-h-[300px] md:min-h-[550px] flex flex-col justify-start">
            {!heroImgFailed && (
              <img
                src={authStudentsPanel}
                alt="ReUse students trading on campus"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover object-bottom select-none pointer-events-none"
              />
            )}

            {/* Upper copy matching reference rhythm */}
            <div className="relative z-10 p-6 sm:p-8 lg:p-10 max-w-[380px]">
              {mode === 'signin' ? (
                <>
                  <h1 className="font-display text-[28px] sm:text-[34px] lg:text-[40px] leading-[1.12] font-bold tracking-[-0.02em] text-white">
                    Simplify
                    <br />
                    trading on
                    <br />
                    your{' '}
                    <span className="relative inline-block">
                      campus.
                      <svg
                        className="absolute left-0 -bottom-2 w-full h-[10px] text-white/95"
                        viewBox="0 0 180 12"
                        fill="none"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M2 9.5C50 2.5 128 1.5 178 7.5"
                          stroke="currentColor"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  </h1>
                  <p className="mt-5 text-[12.5px] sm:text-[13.5px] leading-[1.55] text-white/90 max-w-[270px]">
                    Buy, sell, and swap student essentials easily on our friendly campus marketplace.
                  </p>
                </>
              ) : (
                <>
                  <h1 className="font-display text-[28px] sm:text-[34px] lg:text-[40px] leading-[1.12] font-bold tracking-[-0.02em] text-white">
                    Join your
                    <br />
                    trusted student
                    <br />
                    <span className="relative inline-block">
                      community.
                      <svg
                        className="absolute left-0 -bottom-2 w-full h-[10px] text-white/95"
                        viewBox="0 0 210 12"
                        fill="none"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M2 9.5C58 2.5 150 1.5 208 7.5"
                          stroke="currentColor"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  </h1>
                  <p className="mt-5 text-[12.5px] sm:text-[13.5px] leading-[1.55] text-white/90 max-w-[270px]">
                    Create your ReUse account to list unused items, post wanted requests, and meet safely.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Right Clean White Authentication Panel */}
          <div className="md:col-span-6 flex flex-col justify-center px-2 sm:px-6 lg:px-10 py-3 md:py-8">
            <div className="w-full max-w-[350px] mx-auto">
              {/* Brand Mark & Wordmark */}
              <div className="flex items-center justify-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-[#FF7321] flex items-center justify-center shrink-0 shadow-[0_6px_16px_-4px_rgba(255,115,33,0.45)]">
                  <svg
                    viewBox="0 0 28 28"
                    className="w-6 h-6 text-white"
                    fill="none"
                    aria-hidden="true"
                  >
                    <text
                      x="3.5"
                      y="19.5"
                      fill="currentColor"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                      fontWeight="800"
                      fontSize="14"
                    >
                      R
                    </text>
                    <path
                      d="M15.5 10h2l1.1 5.5h5l1-3.8h-6.4"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle cx="19.1" cy="18.2" r="1.15" fill="currentColor" />
                    <circle cx="22.8" cy="18.2" r="1.15" fill="currentColor" />
                  </svg>
                </div>
                <span className="font-display text-[21px] font-extrabold tracking-tight text-[#111827] whitespace-nowrap">
                  ReUse
                </span>
              </div>

              {/* Heading */}
              <h2 className="mt-6 font-display text-[28px] sm:text-[31px] font-extrabold tracking-[-0.02em] text-[#111827] text-center leading-tight">
                {mode === 'signin' ? 'Welcome Back' : 'Create Account'}
              </h2>
              <p className="mt-1.5 text-[13px] text-[#8E95A0] text-center">
                {mode === 'signin'
                  ? 'Please login to your account'
                  : 'Please sign up to create your account'}
              </p>

              {/* Inline Feedback */}
              {error && (
                <div className="mt-5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2 leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              {infoMessage && (
                <div className="mt-5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{infoMessage}</span>
                </div>
              )}

              {/* Credentials Form */}
              <form onSubmit={handleEmailAuth} className="mt-7 space-y-3.5">
                {mode === 'signup' && (
                  <div>
                    <label htmlFor="auth-display-name" className="sr-only">
                      Full name
                    </label>
                    <input
                      id="auth-display-name"
                      type="text"
                      required
                      autoComplete="name"
                      placeholder="Full name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full h-[50px] bg-[#F4F5F7] border border-transparent rounded-[12px] px-4 text-[14px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#FF7321] focus:ring-2 focus:ring-[#FF7321]/15 transition-colors"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="sr-only">
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-[50px] bg-[#F4F5F7] border border-transparent rounded-[12px] px-4 text-[14px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#FF7321] focus:ring-2 focus:ring-[#FF7321]/15 transition-colors"
                  />
                </div>

                <div className="relative">
                  <label htmlFor="auth-password" className="sr-only">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    placeholder={mode === 'signin' ? 'Password' : 'Password (min. 6 characters)'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-[50px] bg-[#F4F5F7] border border-transparent rounded-[12px] pl-4 pr-11 text-[14px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#FF7321] focus:ring-2 focus:ring-[#FF7321]/15 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-[#4B5563] transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <Eye className="w-[18px] h-[18px]" />
                    ) : (
                      <EyeOff className="w-[18px] h-[18px]" />
                    )}
                  </button>
                </div>

                {mode === 'signin' && (
                  <div className="flex justify-end -mt-1">
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={resetLoading || loading}
                      className="text-[12px] text-[#8E95A0] hover:text-[#FF7321] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {resetLoading ? 'Sending reset link...' : 'Forgot password?'}
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-[50px] mt-1 rounded-[14px] bg-[#FF7321] hover:bg-[#F06514] active:scale-[0.99] text-white font-semibold text-[14px] shadow-[0_12px_24px_-10px_rgba(255,115,33,0.55)] transition-all disabled:opacity-60 cursor-pointer"
                >
                  {loading
                    ? mode === 'signin'
                      ? 'Logging in...'
                      : 'Creating account...'
                    : mode === 'signin'
                    ? 'Login'
                    : 'Signup'}
                </button>
              </form>

              {/* Divider */}
              <div className="my-6 flex items-center gap-3">
                <div className="h-px bg-[#ECEEF2] flex-1" />
                <span className="text-[12px] font-medium text-[#6B7280] whitespace-nowrap">
                  {mode === 'signin' ? 'Or Login with' : 'Or Signup with'}
                </span>
                <div className="h-px bg-[#ECEEF2] flex-1" />
              </div>

              {/* Social Provider Buttons */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  className="h-[46px] rounded-[12px] border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] active:scale-[0.99] flex items-center justify-center gap-2.5 text-[13px] font-semibold text-[#111827] transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span>Google</span>
                </button>

                <button
                  type="button"
                  onClick={handleFacebookSignIn}
                  disabled={loading}
                  className="h-[46px] rounded-[12px] border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] active:scale-[0.99] flex items-center justify-center gap-2.5 text-[13px] font-semibold text-[#111827] transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <svg viewBox="0 0 24 24" className="w-[19px] h-[19px] shrink-0" aria-hidden="true">
                    <circle cx="12" cy="12" r="11" fill="#1877F2" />
                    <path
                      fill="#FFFFFF"
                      d="M15.4 12.6l.4-2.6h-2.5V8.3c0-.7.35-1.4 1.48-1.4H16V4.7s-1.05-.18-2.05-.18c-2.1 0-3.47 1.27-3.47 3.58V10H8.1v2.6h2.38v6.3h2.82v-6.3h2.1z"
                    />
                  </svg>
                  <span>Facebook</span>
                </button>
              </div>

              {/* Switch Mode Footer Link */}
              <p className="mt-6 text-center text-[12.5px] text-[#8E95A0]">
                {mode === 'signin' ? (
                  <>
                    Don&apos;t have an account?
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="ml-1 font-semibold text-[#FF7321] underline underline-offset-2 hover:text-[#E55B0E] cursor-pointer"
                    >
                      Signup
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="ml-1 font-semibold text-[#FF7321] underline underline-offset-2 hover:text-[#E55B0E] cursor-pointer"
                    >
                      Login
                    </button>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
