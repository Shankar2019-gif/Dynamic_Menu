import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import AlertMessage from './AlertMessage.jsx';
import PasswordInput from './PasswordInput.jsx';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REMEMBER_EMAIL_PREFIX = 'shiwansh_remember_email_';

const PORTAL_VARIANTS = {
  employee: {
    key: 'employee',
    headline: 'EMPLOYEE PORTAL',
    tagline:
      'Access your assigned workspace, production schedules, and daily operations.',
    signInTitle: 'Sign in',
    signInSubtitle: 'Enter your work email and password to continue.',
    registerTitle: 'Sign up',
    registerSubtitle: 'Create your employee account to get started.',
    allowRegister: true,
  },
  admin: {
    key: 'admin',
    headline: 'ADMIN PORTAL',
    tagline:
      'Manage daily UPVC operations, approvals, inventory, and team access.',
    signInTitle: 'Sign in',
    signInSubtitle: 'Enter your administrator credentials to continue.',
    allowRegister: false,
  },
  superadmin: {
    key: 'superadmin',
    headline: 'SUPER ADMIN PORTAL',
    tagline:
      'Full system governance, roles, permission matrices, and audit history.',
    signInTitle: 'Sign in',
    signInSubtitle: 'Enter your governance credentials to continue.',
    allowRegister: false,
  },
};

function UserFieldIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
    </svg>
  );
}

function LockFieldIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
    </svg>
  );
}

function getRememberedEmail(variantKey) {
  try {
    return window.localStorage.getItem(`${REMEMBER_EMAIL_PREFIX}${variantKey}`) || '';
  } catch {
    return '';
  }
}

function saveRememberedEmail(variantKey, email, remember) {
  try {
    const key = `${REMEMBER_EMAIL_PREFIX}${variantKey}`;
    if (remember && email) {
      window.localStorage.setItem(key, email);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

function validateField(field, values, isRegister) {
  const value = values[field] ?? '';

  if (field === 'name' && isRegister) {
    const trimmed = value.trim();
    if (!trimmed) return 'Full name is required.';
    if (trimmed.length < 2) return 'Full name must be at least 2 characters.';
    if (!/[a-zA-Z]{2,}/.test(trimmed)) return 'Please enter a valid full name.';
    return '';
  }

  if (field === 'email') {
    const trimmed = value.trim();
    if (!trimmed) return 'Email address is required.';
    if (!EMAIL_REGEX.test(trimmed)) return 'Please enter a valid email address.';
    return '';
  }

  if (field === 'password') {
    if (!value) return 'Password is required.';
    if (value.length < 6) return 'Password must be at least 6 characters.';
    return '';
  }

  if (field === 'confirmPassword' && isRegister) {
    if (!value) return 'Please confirm your password.';
    if (value !== values.password) return 'Passwords do not match.';
    return '';
  }

  return '';
}

function validateAllFields(values, isRegister) {
  const fields = isRegister
    ? ['name', 'email', 'password', 'confirmPassword']
    : ['email', 'password'];
  const errors = {};
  for (const field of fields) {
    const msg = validateField(field, values, isRegister);
    if (msg) errors[field] = msg;
  }
  return errors;
}

export default function PortalLoginScreen({
  loading = false,
  defaultRoleHint = 'employee',
  redirectTo = null,
}) {
  const { login, registerEmployee } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const variantKey =
    PORTAL_VARIANTS[searchParams.get('role')]?.key ||
    PORTAL_VARIANTS[defaultRoleHint]?.key ||
    'employee';
  const variant = PORTAL_VARIANTS[variantKey];

  const [mode, setMode] = useState('login');
  const [rememberMe, setRememberMe] = useState(() =>
    Boolean(getRememberedEmail(variantKey))
  );
  const [values, setValues] = useState(() => ({
    name: '',
    email: getRememberedEmail(variantKey),
    password: '',
    confirmPassword: '',
  }));
  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [needsRegister, setNeedsRegister] = useState(false);

  const isRegister = variant.allowRegister && mode === 'register';

  useEffect(() => {
    const savedEmail = getRememberedEmail(variantKey);
    setMode('login');
    setRememberMe(Boolean(savedEmail));
    setValues({
      name: '',
      email: savedEmail,
      password: '',
      confirmPassword: '',
    });
    setTouched({});
    setFieldErrors({});
    setError(null);
    setNeedsRegister(false);
  }, [variantKey]);

  useEffect(() => {
    setTouched({});
    setFieldErrors({});
    setError(null);
    setNeedsRegister(false);
  }, [mode]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-medium text-slate-600">
          Verifying session...
        </p>
      </div>
    );
  }

  function handleChange(field, nextValue) {
    const nextValues = { ...values, [field]: nextValue };
    setValues(nextValues);
    if (error) setError(null);
    if (needsRegister) setNeedsRegister(false);

    if (touched[field]) {
      const nextErrors = {
        ...fieldErrors,
        [field]: validateField(field, nextValues, isRegister),
      };
      if (field === 'password' && isRegister && touched.confirmPassword) {
        nextErrors.confirmPassword = validateField(
          'confirmPassword',
          nextValues,
          true
        );
      }
      setFieldErrors(nextErrors);
    }
  }

  function handleBlur(field) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setFieldErrors((prev) => ({
      ...prev,
      [field]: validateField(field, values, isRegister),
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errors = validateAllFields(values, isRegister);
    const activeFields = isRegister
      ? ['name', 'email', 'password', 'confirmPassword']
      : ['email', 'password'];

    setTouched(
      Object.fromEntries(activeFields.map((field) => [field, true]))
    );
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      const firstInvalid = activeFields.find((f) => errors[f]);
      document.getElementById(`portal-${firstInvalid}`)?.focus();
      return;
    }

    setSubmitting(true);
    setError(null);
    setNeedsRegister(false);

    try {
      const cleanEmail = values.email.trim();
      if (isRegister) {
        await registerEmployee({
          name: values.name.trim(),
          email: cleanEmail,
          password: values.password,
        });
      } else {
        await login({
          email: cleanEmail,
          password: values.password,
        });
      }
      saveRememberedEmail(variantKey, cleanEmail, rememberMe);
      if (redirectTo) {
        navigate(redirectTo, { replace: true });
      }
    } catch (err) {
      setError(err.message);
      if (err.code === 'USER_NOT_REGISTERED' && variant.allowRegister) {
        setNeedsRegister(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function inputClass(hasError) {
    return `w-full rounded-xl border bg-[#F1F3F6] py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:bg-white focus:ring-2 ${
      hasError
        ? 'border-rose-500 bg-rose-50/40 focus:border-rose-600 focus:ring-rose-500/20'
        : 'border-transparent focus:border-[#312E81] focus:ring-[#312E81]/20'
    }`;
  }

  return (
    <div className="mx-auto w-full max-w-[840px]">
      <div className="epfo-surface relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_20px_50px_rgba(47,47,133,0.14)]">
        {/* Bottom-right corner sphere matching portal indigo palette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 -right-10 h-28 w-28 rounded-full"
          style={{
            background:
              'radial-gradient(circle at 30% 30%, #6366F1 0%, #312E81 65%, #1E1B4B 100%)',
            boxShadow: '0 10px 24px rgba(49, 46, 129, 0.35)',
          }}
        />

        <div className="grid md:min-h-[480px] md:grid-cols-12">
          {/* Left Curved Indigo Gradient Panel */}
          <div className="relative hidden overflow-hidden md:col-span-6 md:flex md:items-center md:justify-center md:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-24 -top-24 h-[112%] w-[112%] rounded-full"
              style={{
                background:
                  'linear-gradient(140deg, #4F46E5 0%, #312E81 55%, #4A1E6D 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 -left-14 h-44 w-44 rounded-full"
              style={{
                background:
                  'radial-gradient(circle at 35% 30%, #6366F1 0%, #312E81 62%, #1E1B4B 100%)',
                boxShadow: '10px -8px 28px rgba(30, 27, 75, 0.28)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-4 right-5 h-32 w-32 rounded-full"
              style={{
                background:
                  'radial-gradient(circle at 32% 28%, #818CF8 0%, #312E81 62%, #1E1B4B 100%)',
                boxShadow: '0 14px 28px rgba(30, 27, 75, 0.32)',
              }}
            />

            <div className="relative z-10 -mt-6 flex max-w-[260px] flex-col items-center px-4 text-center">
              <h2 className="text-3xl font-extrabold tracking-wide text-white">
                WELCOME
              </h2>
              <p className="mt-1.5 text-xs font-bold tracking-[0.18em] text-indigo-100">
                {variant.headline}
              </p>
              <p className="mt-3 text-xs leading-relaxed text-indigo-100/90">
                {variant.tagline}
              </p>
            </div>
          </div>

          {/* Right Centered Sign In / Sign Up Form */}
          <div className="relative z-10 flex flex-col justify-center px-7 py-10 sm:px-10 md:col-span-6">
            <div className="mx-auto w-full max-w-[320px]">
              <div className="mb-6">
                <span className="mb-2 inline-block rounded-full bg-[#EEF0FA] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#312E81] md:hidden">
                  {variant.headline}
                </span>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                  {isRegister ? variant.registerTitle : variant.signInTitle}
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  {isRegister ? variant.registerSubtitle : variant.signInSubtitle}
                </p>
              </div>

              {error && (
                <div className="mb-4 space-y-1.5">
                  <AlertMessage type="error" message={error} />
                  {needsRegister && !isRegister && (
                    <button
                      type="button"
                      onClick={() => setMode('register')}
                      className="block w-full text-left text-xs font-semibold text-[#312E81] underline"
                    >
                      Create an employee account instead &rarr;
                    </button>
                  )}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                {isRegister && (
                  <div>
                    <label htmlFor="portal-name" className="sr-only">
                      Full Name
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
                        <UserFieldIcon />
                      </span>
                      <input
                        id="portal-name"
                        type="text"
                        autoComplete="name"
                        placeholder="Full Name"
                        value={values.name}
                        onChange={(e) => handleChange('name', e.target.value)}
                        onBlur={() => handleBlur('name')}
                        aria-invalid={Boolean(fieldErrors.name)}
                        aria-describedby={
                          fieldErrors.name ? 'portal-name-error' : undefined
                        }
                        className={`pl-10 pr-3.5 ${inputClass(Boolean(fieldErrors.name))}`}
                      />
                    </div>
                    {fieldErrors.name && (
                      <p
                        id="portal-name-error"
                        role="alert"
                        className="mt-1 text-xs font-medium text-rose-600"
                      >
                        {fieldErrors.name}
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label htmlFor="portal-email" className="sr-only">
                    Email Address
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
                      <UserFieldIcon />
                    </span>
                    <input
                      id="portal-email"
                      type="email"
                      autoComplete="email"
                      placeholder="Email Address"
                      value={values.email}
                      onChange={(e) => handleChange('email', e.target.value)}
                      onBlur={() => handleBlur('email')}
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={
                        fieldErrors.email ? 'portal-email-error' : undefined
                      }
                      className={`pl-10 pr-3.5 ${inputClass(Boolean(fieldErrors.email))}`}
                    />
                  </div>
                  {fieldErrors.email && (
                    <p
                      id="portal-email-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-rose-600"
                    >
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="portal-password" className="sr-only">
                    Password
                  </label>
                  <PasswordInput
                    id="portal-password"
                    toggleVariant="text"
                    leftIcon={<LockFieldIcon />}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    placeholder={isRegister ? 'Password (min 6 chars)' : 'Password'}
                    value={values.password}
                    onChange={(e) => handleChange('password', e.target.value)}
                    onBlur={() => handleBlur('password')}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={
                      fieldErrors.password ? 'portal-password-error' : undefined
                    }
                    className={inputClass(Boolean(fieldErrors.password))}
                  />
                  {fieldErrors.password && (
                    <p
                      id="portal-password-error"
                      role="alert"
                      className="mt-1 text-xs font-medium text-rose-600"
                    >
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                {isRegister && (
                  <div>
                    <label htmlFor="portal-confirmPassword" className="sr-only">
                      Confirm Password
                    </label>
                    <PasswordInput
                      id="portal-confirmPassword"
                      toggleVariant="text"
                      leftIcon={<LockFieldIcon />}
                      autoComplete="new-password"
                      placeholder="Confirm Password"
                      value={values.confirmPassword}
                      onChange={(e) =>
                        handleChange('confirmPassword', e.target.value)
                      }
                      onBlur={() => handleBlur('confirmPassword')}
                      aria-invalid={Boolean(fieldErrors.confirmPassword)}
                      aria-describedby={
                        fieldErrors.confirmPassword
                          ? 'portal-confirm-error'
                          : undefined
                      }
                      className={inputClass(Boolean(fieldErrors.confirmPassword))}
                    />
                    {fieldErrors.confirmPassword && (
                      <p
                        id="portal-confirm-error"
                        role="alert"
                        className="mt-1 text-xs font-medium text-rose-600"
                      >
                        {fieldErrors.confirmPassword}
                      </p>
                    )}
                  </div>
                )}

                {!isRegister && (
                  <div className="flex items-center justify-between pt-0.5 text-xs">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setRememberMe(checked);
                          if (!checked) {
                            saveRememberedEmail(variantKey, '', false);
                          }
                        }}
                        className="h-3.5 w-3.5 rounded border-slate-300 accent-[#312E81]"
                      />
                      <span>Remember me</span>
                    </label>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="epfo-keep-color mt-1 w-full rounded-xl bg-[#312E81] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#252269] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting
                    ? isRegister
                      ? 'Creating account...'
                      : 'Signing in...'
                    : isRegister
                      ? 'Sign up'
                      : 'Sign in'}
                </button>
              </form>

              {variant.allowRegister && (
                <p className="mt-5 text-center text-xs text-slate-500">
                  {isRegister ? (
                    <>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => setMode('login')}
                        className="font-semibold text-[#312E81] hover:underline"
                      >
                        Sign in
                      </button>
                    </>
                  ) : (
                    <>
                      Don&apos;t have an account?{' '}
                      <button
                        type="button"
                        onClick={() => setMode('register')}
                        className="font-semibold text-[#312E81] hover:underline"
                      >
                        Sign Up
                      </button>
                    </>
                  )}
                </p>
              )}

              <div className="mt-4 text-center">
                <Link
                  to="/"
                  className="text-xs font-medium text-slate-400 transition hover:text-[#312E81]"
                >
                  &larr; Back to Portal Home
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
