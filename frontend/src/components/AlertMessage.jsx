/** Shared status banner for admin and workspace feedback/error messages. */
export default function AlertMessage({ type = 'error', message }) {
  if (!message) return null;

  const isError = type === 'error';
  return (
    <div
      className={`rounded-xl border px-4 py-3 text-sm ${
        isError
          ? 'border-rose-200 bg-rose-50 text-rose-700'
          : 'border-emerald-200 bg-emerald-50 text-emerald-800'
      }`}
    >
      {message}
    </div>
  );
}
