import { useEffect, useMemo, useState } from 'react';
import Alert from './Alert';
import {
  MAX_GLUCOSE_VALUE,
  MIN_GLUCOSE_VALUE,
  READING_SLOTS,
  getTodayISTDate,
  validateReadingForm,
} from '../utils/readingHelpers';

export default function ReadingForm({
  readings = [],
  editingReading = null,
  isSubmitting = false,
  apiError = '',
  onSubmit,
  onCancelEdit,
}) {
  const isEditing = Boolean(editingReading);
  const todayIST = getTodayISTDate();

  const [readingDate, setReadingDate] = useState(todayIST);
  const [slot, setSlot] = useState(READING_SLOTS[0].value);
  const [value, setValue] = useState('');
  const [validationError, setValidationError] = useState('');

  const filledSlotsForDate = useMemo(() => {
    return new Set(
      readings
        .filter((r) => r.reading_date === readingDate && r.id !== editingReading?.id)
        .map((r) => r.slot)
    );
  }, [readings, readingDate, editingReading]);

  const allSlotsFilled = !isEditing && filledSlotsForDate.size >= READING_SLOTS.length;

  useEffect(() => {
    setValidationError('');
    if (editingReading) {
      setReadingDate(editingReading.reading_date);
      setSlot(editingReading.slot);
      setValue(String(editingReading.value));
    } else {
      setReadingDate(todayIST);
      setValue('');
      const filledToday = new Set(
        readings.filter((r) => r.reading_date === todayIST).map((r) => r.slot)
      );
      const firstOpen = READING_SLOTS.find((s) => !filledToday.has(s.value));
      setSlot(firstOpen ? firstOpen.value : READING_SLOTS[0].value);
    }
  }, [editingReading, todayIST]);

  function handleDateChange(newDate) {
    setReadingDate(newDate);
    setValidationError('');
    if (!isEditing) {
      const filledOnNewDate = new Set(
        readings.filter((r) => r.reading_date === newDate).map((r) => r.slot)
      );
      if (filledOnNewDate.has(slot)) {
        const firstOpen = READING_SLOTS.find((s) => !filledOnNewDate.has(s.value));
        if (firstOpen) {
          setSlot(firstOpen.value);
        }
      }
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setValidationError('');

    const validated = validateReadingForm({
      reading_date: readingDate,
      slot,
      value,
    });

    if (validated.error) {
      setValidationError(validated.error);
      return;
    }

    const succeeded = await onSubmit(validated);
    if (!isEditing && succeeded !== false) {
      setValue('');
      const updatedFilled = new Set(filledSlotsForDate);
      updatedFilled.add(validated.slot);
      const nextOpen = READING_SLOTS.find((s) => !updatedFilled.has(s.value));
      if (nextOpen) {
        setSlot(nextOpen.value);
      }
    }
  }

  const displayedError = validationError || apiError;

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {isEditing ? 'Edit reading' : 'Log glucose reading'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isEditing
              ? 'Update the date, slot, or glucose value below'
              : 'Whole number between 40 and 600 mg/dL'}
          </p>
        </div>
        {isEditing && (
          <span className="inline-flex items-center rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-xs font-medium">
            Editing
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Alert
          type="error"
          message={displayedError}
          onClose={() => setValidationError('')}
        />

        <div>
          <label htmlFor="reading-date" className="block text-sm font-medium text-slate-700 mb-1">
            Date
          </label>
          <input
            id="reading-date"
            type="date"
            max={todayIST}
            value={readingDate}
            onChange={(e) => handleDateChange(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            required
          />
        </div>

        <div>
          <span className="block text-sm font-medium text-slate-700 mb-1.5">
            Reading slot
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {READING_SLOTS.map((item) => {
              const isFilled = !isEditing && filledSlotsForDate.has(item.value);
              const isSelected = slot === item.value;

              return (
                <button
                  key={item.value}
                  type="button"
                  disabled={isFilled || isSubmitting}
                  onClick={() => {
                    setSlot(item.value);
                    setValidationError('');
                  }}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    isFilled
                      ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                      : isSelected
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600 cursor-pointer'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer'
                  }`}
                >
                  <span>{item.label}</span>
                  {isFilled && (
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Logged
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {allSlotsFilled && (
            <p className="mt-2 text-xs text-amber-700">
              All 4 reading slots are already logged for this date.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="glucose-value" className="block text-sm font-medium text-slate-700 mb-1">
            Glucose level (mg/dL)
          </label>
          <input
            id="glucose-value"
            type="number"
            inputMode="numeric"
            min={MIN_GLUCOSE_VALUE}
            max={MAX_GLUCOSE_VALUE}
            step="1"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (validationError) setValidationError('');
            }}
            placeholder="e.g. 115"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            required
          />
        </div>

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="submit"
            disabled={isSubmitting || allSlotsFilled}
            className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {isSubmitting
              ? isEditing
                ? 'Updating...'
                : 'Saving...'
              : isEditing
                ? 'Update reading'
                : 'Save reading'}
          </button>

          {isEditing && (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onCancelEdit}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
