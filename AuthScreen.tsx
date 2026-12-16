import { useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  RecaptchaVerifier,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  updateProfile,
  type ConfirmationResult,
} from 'firebase/auth';
import { ArrowRight, CheckCircle2, Lock, Mail, Phone, ShieldCheck } from 'lucide-react';
import { auth } from '../firebase';
import { BRAND_ASSETS, sanitizeHandle } from '../utils/media';

interface AuthScreenProps {
  onPendingProfileMeta: (meta: { displayName?: string; handle?: string; referredBy?: string }) => void;
}

type AuthTab = 'email' | 'phone';
type AuthMode = 'signin' | 'register';

export function AuthScreen({ onPendingProfileMeta }: AuthScreenProps) {
  const [tab, setTab] = useState<AuthTab>('email');
  const [mode, setMode] = useState<AuthMode>('signin');

  // Email & Password fields
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');

  // Phone OTP fields
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [providerConsoleHint, setProviderConsoleHint] = useState<'email' | 'phone' | null>(null);

  useEffect(() => {
    return () => {
      if (recaptchaVerifierRef.current) {
        recaptchaVerifierRef.current.clear();
        recaptchaVerifierRef.current = null;
      }
    };
  }, []);

  function mapAuthError(err: unknown, context: 'email' | 'phone' | 'google'): string {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      if (context === 'email' || context === 'phone') {
        setProviderConsoleHint(context);
      }
      return context === 'phone'
        ? 'Phone authentication is not enabled yet in Firebase Console.'
        : 'Email/Password sign-in is not enabled yet in Firebase Console.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Invalid email or password. Please check your credentials and try again.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists. Switch to Sign In instead.';
    }
    if (code === 'auth/weak-password') {
      return 'Please choose a password with at least 6 characters.';
    }
    if (code === 'auth/invalid-phone-number') {
      return 'Enter your phone number in international E.164 format, e.g. +14155550123.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Sign-in window was closed before completing.';
    }
    return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }

  async function handleGoogleSignIn() {
    setErrorMsg('');
    setInfoMsg('');
    setProviderConsoleHint(null);
    setLoading(true);
    try {
      if (referralCode.trim()) {
        onPendingProfileMeta({ referredBy: referralCode.trim().toUpperCase() });
      }
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      setErrorMsg(mapAuthError(err, 'google'));
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setProviderConsoleHint(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        const trimmedName = displayName.trim();
        if (!trimmedName) {
          throw new Error('Please enter your full name.');
        }
        const cleanHandle = sanitizeHandle(handle || trimmedName);
        onPendingProfileMeta({
          displayName: trimmedName,
          handle: cleanHandle,
          referredBy: referralCode.trim().toUpperCase(),
        });
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: trimmedName });
        await sendEmailVerification(cred.user);
        setInfoMsg('Account created. Check your inbox to verify your email before continuing.');
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err, 'email'));
    } finally {
      setLoading(false);
    }
  }

  async function handleSendPhoneOtp(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setProviderConsoleHint(null);
    const cleaned = phoneNumber.trim();
    if (!cleaned.startsWith('+')) {
      setErrorMsg('Please include your country code (for example: +15551234567).');
      return;
    }
    setLoading(true);
    try {
      if (!recaptchaVerifierRef.current && recaptchaContainerRef.current) {
        recaptchaVerifierRef.current = new RecaptchaVerifier(auth, recaptchaContainerRef.current, {
          size: 'invisible',
        });
      }
      if (!recaptchaVerifierRef.current) {
        throw new Error('Security check container is unavailable. Reload and try again.');
      }
      if (displayName.trim() || referralCode.trim()) {
        onPendingProfileMeta({
          displayName: displayName.trim() || undefined,
          handle: handle.trim() ? sanitizeHandle(handle) : undefined,
          referredBy: referralCode.trim().toUpperCase(),
        });
      }
      const confirmation = await signInWithPhoneNumber(auth, cleaned, recaptchaVerifierRef.current);
      setConfirmationResult(confirmation);
      setInfoMsg(`Verification code sent to ${cleaned}.`);
    } catch (err) {
      setErrorMsg(mapAuthError(err, 'phone'));
      if (recaptchaVerifierRef.current) {
        recaptchaVerifierRef.current.clear();
        recaptchaVerifierRef.current = null;
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmationResult) return;
    setErrorMsg('');
    setLoading(true);
    try {
      await confirmationResult.confirm(otpCode.trim());
    } catch (err) {
      setErrorMsg(mapAuthError(err, 'phone'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-10">
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm items-stretch">
        {/* Left Brand Showcase */}
        <div className="lg:col-span-6 bg-gradient-to-br from-purple-950 via-purple-900 to-teal-800 text-white p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <img
                src={BRAND_ASSETS.emblem}
                alt="PeopleHub emblem"
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-xl object-cover bg-white p-1"
              />
              <span className="font-display text-2xl font-bold tracking-tight">PeopleHub</span>
            </div>

            <h1 className="mt-8 font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-balance">
              Real connections, creator spaces, and local commerce in one place.
            </h1>
            <p className="mt-4 text-sm sm:text-base text-purple-100 leading-relaxed max-w-lg">
              Share moments in your feed, message friends privately, watch community videos, join groups and public pages, and trade in the marketplace.
            </p>
          </div>

          <div className="mt-8 space-y-5">
            <div className="rounded-2xl overflow-hidden border border-white/15">
              <img
                src={BRAND_ASSETS.heroCover}
                alt="PeopleHub members collaborating in a sunlit creative studio"
                referrerPolicy="no-referrer"
                className="w-full h-52 sm:h-60 object-cover"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-white/15 text-xs text-purple-100">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-teal-300 shrink-0 mt-0.5" />
                <span>Verified email, phone, and Google authentication with isolated privacy controls.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-teal-300 shrink-0 mt-0.5" />
                <span>Role-protected moderation and transparent audit logs for community safety.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth Panel */}
        <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  {mode === 'signin' ? 'Sign in to PeopleHub' : 'Create your account'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Use your email address, phone number, or Google account.
                </p>
              </div>
            </div>

            {/* Google Quick Sign-In */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="mt-6 w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-semibold flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-slate-200" />
              <span>or continue with</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {/* Method Switcher: Email / Phone */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setTab('email');
                  setErrorMsg('');
                  setProviderConsoleHint(null);
                }}
                className={`min-h-[40px] rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  tab === 'email'
                    ? 'bg-white text-purple-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Mail className="w-4 h-4" />
                Email
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('phone');
                  setErrorMsg('');
                  setProviderConsoleHint(null);
                }}
                className={`min-h-[40px] rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  tab === 'phone'
                    ? 'bg-white text-purple-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Phone className="w-4 h-4" />
                Phone Number
              </button>
            </div>

            {errorMsg && (
              <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
                <p>{errorMsg}</p>
                {providerConsoleHint && (
                  <p className="mt-2 text-xs text-rose-700 leading-relaxed">
                    To activate {providerConsoleHint === 'email' ? 'Email/Password' : 'Phone'} sign-in: open your Firebase Console → Authentication → Sign-in method, enable{' '}
                    <strong>{providerConsoleHint === 'email' ? 'Email/Password' : 'Phone'}</strong>, and save. You can sign in immediately with Google above in the meantime.
                  </p>
                )}
              </div>
            )}

            {infoMsg && (
              <div className="mt-4 p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-900 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            {tab === 'email' ? (
              <form onSubmit={handleEmailSubmit} className="mt-5 space-y-3.5">
                {mode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
                      <input
                        type="text"
                        maxLength={40}
                        value={handle}
                        onChange={(e) => setHandle(e.target.value)}
                        placeholder="alex.rivera"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                  />
                </div>

                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Referral Code (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={32}
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value)}
                      placeholder="PH_FRIEND"
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-purple-900 hover:bg-purple-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {loading
                    ? 'Please wait...'
                    : mode === 'signin'
                      ? 'Sign In'
                      : 'Create Account'}
                  <ArrowRight className="w-4 h-4" />
                </button>

                <p className="text-center text-sm text-slate-600 pt-1">
                  {mode === 'signin' ? "Don't have an account?" : 'Already registered?'}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode(mode === 'signin' ? 'register' : 'signin');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className="font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                  >
                    {mode === 'signin' ? 'Create one' : 'Sign in'}
                  </button>
                </p>
              </form>
            ) : (
              <div className="mt-5 space-y-4">
                {!confirmationResult ? (
                  <form onSubmit={handleSendPhoneOtp} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Display Name (New Accounts)
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Optional if already registered"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Phone Number (International Format)
                      </label>
                      <input
                        type="tel"
                        required
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="+14155550199"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-purple-900 hover:bg-purple-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {loading ? 'Sending SMS...' : 'Send Verification Code'}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        6-Digit SMS Code
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={8}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="123456"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmationResult(null);
                          setOtpCode('');
                        }}
                        className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Change Number
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="flex-1 min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {loading ? 'Verifying...' : 'Verify & Continue'}
                      </button>
                    </div>
                  </form>
                )}
                <div ref={recaptchaContainerRef} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
