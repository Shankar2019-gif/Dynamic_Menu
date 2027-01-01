import { useState } from 'react';

export default function PasswordInput({
  id,
  value,
  onChange,
  onBlur,
  placeholder,
  required = false,
  minLength,
  autoComplete,
  leftIcon = null,
  toggleVariant = 'icon',
  className = '',
  ...rest
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isTextToggle = toggleVariant === 'text';

  return (
    <div className="relative">
      {leftIcon && (
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
          {leftIcon}
        </span>
      )}
      <input
        id={id}
        type={showPassword ? 'text' : 'password'}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        className={`${leftIcon ? 'pl-10 ' : ''}${isTextToggle ? 'pr-16 ' : 'pr-10 '}${className}`}
        {...rest}
      />
      <button
        type="button"
        onClick={() => setShowPassword((prev) => !prev)}
        aria-label={showPassword ? 'Hide password' : 'Show password'}
        title={showPassword ? 'Hide password' : 'Show password'}
        aria-pressed={showPassword}
        className={
          isTextToggle
            ? 'absolute inset-y-0 right-0 flex items-center px-3.5 text-[11px] font-bold tracking-wider text-[#312E81] transition hover:text-[#252269]'
            : 'absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition hover:text-slate-700'
        }
      >
        {isTextToggle ? (
          showPassword ? 'HIDE' : 'SHOW'
        ) : showPassword ? (
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-5.94" />
            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19" />
            <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        ) : (
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}
