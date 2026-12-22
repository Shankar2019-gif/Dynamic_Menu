import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import PasswordInput from './PasswordInput.jsx';

export default function AuthModal() {
  const {
    modalMode,
    authNotice,
    closeModal,
    openLogin,
    openRegister,
    login,
    register,
  } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [needsRegister, setNeedsRegister] = useState(false);
  const mouseDownOnBackdropRef = useRef(false);

  const isOpen = modalMode === 'login' || modalMode === 'register';
  const isRegister = modalMode === 'register';

  useEffect(() => {
    setError(null);
    setNeedsRegister(false);
    setPassword('');
    if (!isOpen) {
      setName('');
      setEmail('');
    }
  }, [modalMode, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        closeModal();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeModal]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNeedsRegister(false);

    try {
      if (isRegister) {
        await register({ name, email, password });
      } else {
        await login({ email, password });
      }
    } catch (err) {
      setError(err.message);
      if (err.code === 'USER_NOT_REGISTERED') {
        setNeedsRegister(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onMouseDown={(e) => {
        mouseDownOnBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        const startedOnBackdrop = mouseDownOnBackdropRef.current;
        mouseDownOnBackdropRef.current = false;
        if (startedOnBackdrop && e.target === e.currentTarget) {
          closeModal();
        }
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-stone-200 bg-[#F9F0E0] px-6 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-600">
              Shiwansh Solution
            </p>
            <h2
              id="auth-modal-title"
              className="mt-0.5 text-xl font-bold text-stone-900"
            >
              {isRegister ? 'Create Account' : 'Sign In'}
            </h2>
            <p className="mt-1 text-xs text-stone-600">
              {isRegister
                ? 'Fill in your details to create an account.'
                : 'Enter your email and password to continue.'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
          >
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 rounded-xl bg-[#F9F0E0] p-1">
            <button
              type="button"
              onClick={() => openLogin(authNotice)}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                !isRegister
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => openRegister(authNotice)}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                isRegister
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Register
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {authNotice && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-800">
              {authNotice}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              <p>{error}</p>
              {needsRegister && !isRegister && (
                <button
                  type="button"
                  onClick={() => openRegister(authNotice)}
                  className="mt-1.5 font-semibold text-blue-700 underline hover:text-blue-800"
                >
                  Register as a User &rarr;
                </button>
              )}
            </div>
          )}

          {isRegister && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                placeholder="e.g. Shiwansh Kumar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700"
            >
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              placeholder="you@shiwanshsolution.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700"
            >
              Password
            </label>
            <PasswordInput
              key={modalMode}
              id="auth-password"
              required
              minLength={isRegister ? 6 : 1}
              placeholder={isRegister ? 'Minimum 6 characters' : 'Enter password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          {isRegister ? (
            <p className="text-center text-xs text-slate-500">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => openLogin(authNotice)}
                className="font-semibold text-blue-600 hover:underline"
              >
                Login
              </button>
            </p>
          ) : (
            <p className="text-center text-xs text-slate-500">
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => openRegister(authNotice)}
                className="font-semibold text-blue-600 hover:underline"
              >
                Register first
              </button>
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl border border-[#8e9760] bg-[#A2AB73] px-4 py-2.5 text-sm font-semibold text-stone-950 shadow-xs transition hover:bg-[#919a63] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? isRegister
                ? 'Creating Account...'
                : 'Signing In...'
              : isRegister
                ? 'Create Account'
                : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}
