import { useMemo, useState } from 'react';
import {
  SLOT_ORDER,
  formatGlucoseValue,
  formatReadingDate,
  getSlotLabel,
} from '../utils/readingHelpers';

export default function ReadingList({
  readings = [],
  editingId = null,
  deletingId = null,
  onEdit,
  onDelete,
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const groupedReadings = useMemo(() => {
    const groups = new Map();

    for (const reading of readings) {
      const dateKey = reading.reading_date;
      if (!groups.has(dateKey)) {
        groups.set(dateKey, []);
      }
      groups.get(dateKey).push(reading);
    }

    return Array.from(groups.entries())
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .map(([date, items]) => ({
        date,
        items: [...items].sort(
          (a, b) => (SLOT_ORDER[a.slot] ?? 99) - (SLOT_ORDER[b.slot] ?? 99)
        ),
      }));
  }, [readings]);

  return (
    <div className="space-y-4">
      {groupedReadings.map((group) => (
        <section
          key={group.date}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
        >
          <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-5 py-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800">
              {formatReadingDate(group.date)}
            </h3>
            <span className="text-xs font-medium text-slate-500">
              {group.items.length} / 4 slots
            </span>
          </div>

          <ul className="divide-y divide-slate-100">
            {group.items.map((reading) => {
              const isBeingEdited = editingId === reading.id;
              const isConfirmingDelete = confirmDeleteId === reading.id;
              const isDeleting = deletingId === reading.id;

              return (
                <li
                  key={reading.id}
                  className={`px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition-colors ${
                    isBeingEdited ? 'bg-amber-50/60' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between sm:justify-start gap-4">
                    <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 min-w-[130px]">
                      {getSlotLabel(reading.slot)}
                    </span>
                    <span className="text-base font-bold text-slate-900">
                      {formatGlucoseValue(reading.value)}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    {isConfirmingDelete ? (
                      <>
                        <span className="text-xs text-rose-700 font-medium mr-1">
                          Delete?
                        </span>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={async () => {
                            await onDelete(reading.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          {isDeleting ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onEdit(reading);
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(reading.id)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
