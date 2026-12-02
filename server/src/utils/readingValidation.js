const VALID_SLOTS = [
  'morning_fasting',
  'after_breakfast',
  'after_lunch',
  'after_dinner',
];

const MIN_GLUCOSE_VALUE = 40;
const MAX_GLUCOSE_VALUE = 600;
const MAX_READINGS_PER_DAY = 4;

/**
 * Returns today's calendar date in Asia/Kolkata (IST) as YYYY-MM-DD.
 */
function getTodayDateString(now = new Date()) {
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

/**
 * Validates YYYY-MM-DD format and ensures it represents a real calendar date.
 */
function isValidDateString(dateStr) {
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
 * Validates and normalizes a glucose reading payload.
 * Returns `{ error }` on failure or `{ reading_date, slot, value }` on success.
 */
function validateReadingInput({ reading_date, slot, value }) {
  if (value === undefined || value === null || value === '' || typeof value === 'boolean') {
    return { error: 'Glucose value is required.' };
  }

  let numericValue;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) {
      return {
        error: `Glucose value must be a whole number between ${MIN_GLUCOSE_VALUE} and ${MAX_GLUCOSE_VALUE} mg/dL.`,
      };
    }
    numericValue = Number(trimmed);
  } else if (typeof value === 'number') {
    numericValue = value;
  } else {
    return {
      error: `Glucose value must be a whole number between ${MIN_GLUCOSE_VALUE} and ${MAX_GLUCOSE_VALUE} mg/dL.`,
    };
  }

  if (!Number.isInteger(numericValue) || numericValue < MIN_GLUCOSE_VALUE || numericValue > MAX_GLUCOSE_VALUE) {
    return {
      error: `Glucose value must be a whole number between ${MIN_GLUCOSE_VALUE} and ${MAX_GLUCOSE_VALUE} mg/dL.`,
    };
  }

  if (typeof slot !== 'string' || !VALID_SLOTS.includes(slot)) {
    return {
      error: `Slot must be one of: ${VALID_SLOTS.join(', ')}.`,
    };
  }

  if (!isValidDateString(reading_date)) {
    return { error: 'A valid date in YYYY-MM-DD format is required.' };
  }

  if (reading_date > getTodayDateString()) {
    return { error: 'Future dates are not allowed.' };
  }

  return {
    reading_date,
    slot,
    value: numericValue,
  };
}

module.exports = {
  VALID_SLOTS,
  MIN_GLUCOSE_VALUE,
  MAX_GLUCOSE_VALUE,
  MAX_READINGS_PER_DAY,
  getTodayDateString,
  isValidDateString,
  validateReadingInput,
};
