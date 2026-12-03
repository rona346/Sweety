export const READING_SLOTS = [
  { value: 'morning_fasting', label: 'Morning (fasting)' },
  { value: 'after_breakfast', label: 'After breakfast' },
  { value: 'after_lunch', label: 'After lunch' },
  { value: 'after_dinner', label: 'After dinner' },
];

export const SLOT_ORDER = READING_SLOTS.reduce((acc, slot, index) => {
  acc[slot.value] = index;
  return acc;
}, {});

export const MIN_GLUCOSE_VALUE = 40;
export const MAX_GLUCOSE_VALUE = 600;

/**
 * Returns today's calendar date in Asia/Kolkata (IST) as YYYY-MM-DD.
 */
export function getTodayISTDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year').value;
  const month = parts.find((p) => p.type === 'month').value;
  const day = parts.find((p) => p.type === 'day').value;
  return `${year}-${month}-${day}`;
}

export function getSlotLabel(slotValue) {
  const found = READING_SLOTS.find((s) => s.value === slotValue);
  return found ? found.label : slotValue;
}

export function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Validates reading form inputs before submitting to the API.
 * Returns `{ error }` on failure or `{ reading_date, slot, value }` on success.
 */
export function validateReadingForm({ reading_date, slot, value }) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return { error: 'Glucose value is required.' };
  }

  const trimmed = String(value).trim();
  if (!/^\d+$/.test(trimmed)) {
    return {
      error: `Glucose value must be a whole number between ${MIN_GLUCOSE_VALUE} and ${MAX_GLUCOSE_VALUE} mg/dL.`,
    };
  }

  const numericValue = Number(trimmed);
  if (numericValue < MIN_GLUCOSE_VALUE || numericValue > MAX_GLUCOSE_VALUE) {
    return {
      error: `Glucose value must be a whole number between ${MIN_GLUCOSE_VALUE} and ${MAX_GLUCOSE_VALUE} mg/dL.`,
    };
  }

  if (!READING_SLOTS.some((s) => s.value === slot)) {
    return { error: 'Please select a valid reading slot.' };
  }

  if (!isValidDateString(reading_date)) {
    return { error: 'Please select a valid date.' };
  }

  if (reading_date > getTodayISTDate()) {
    return { error: 'Future dates are not allowed.' };
  }

  return {
    reading_date,
    slot,
    value: numericValue,
  };
}

/**
 * Formats a YYYY-MM-DD date string for display without local timezone shifts.
 */
export function formatReadingDate(dateStr) {
  if (!isValidDateString(dateStr)) return dateStr;
  const [year, month, day] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(utcDate);
}

export function formatGlucoseValue(value) {
  return `${value} mg/dL`;
}
