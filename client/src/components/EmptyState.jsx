export default function EmptyState({
  title = 'No glucose readings yet',
  description = 'Log your first blood glucose reading using the form to start tracking your daily levels.',
}) {
  return (
    <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 sm:p-12 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="h-6 w-6"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 3.75c-2.8 3.6-5.25 6.8-5.25 10.05a5.25 5.25 0 1 0 10.5 0c0-3.25-2.45-6.45-5.25-10.05Z"
          />
        </svg>
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 max-w-sm mx-auto text-sm text-slate-600">{description}</p>
    </div>
  );
}
