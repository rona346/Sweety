export default function Alert({ type = 'error', message, onClose }) {
  if (!message) return null;

  const styles =
    type === 'success'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
      : 'bg-rose-50 border-rose-200 text-rose-800';

  return (
    <div
      role="alert"
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${styles}`}
    >
      <span>{message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss message"
          className="font-semibold opacity-70 hover:opacity-100 leading-none"
        >
          ×
        </button>
      )}
    </div>
  );
}
