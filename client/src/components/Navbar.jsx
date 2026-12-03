import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white font-bold text-sm">
            S
          </span>
          <div>
            <span className="font-bold text-slate-900 tracking-tight">Sweety</span>
            <span className="text-slate-400 mx-1.5 hidden sm:inline">·</span>
            <span className="text-sm font-medium text-slate-600 hidden sm:inline">
              Blood Glucose Tracker
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          {user?.name && (
            <span className="text-sm text-slate-600">
              Hi, <span className="font-semibold text-slate-900">{user.name}</span>
            </span>
          )}
          <button
            type="button"
            onClick={logout}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition-colors cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
