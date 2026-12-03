const pool = require('../config/db');
const { getTodayDateString, isValidDateString } = require('../utils/readingValidation');

const SLOT_ORDER_SQL = `
  CASE slot
    WHEN 'morning_fasting' THEN 1
    WHEN 'after_breakfast' THEN 2
    WHEN 'after_lunch' THEN 3
    WHEN 'after_dinner' THEN 4
    ELSE 5
  END
`;

/**
 * Computes exact YYYY-MM-DD boundaries for daily, month-to-date, and previous complete month.
 * Uses pure UTC calendar arithmetic so results never depend on the server's local timezone.
 */
function getReportDateRanges(selectedDate) {
  const [year, month] = selectedDate.split('-').map(Number);

  const monthStr = String(month).padStart(2, '0');
  const mtdStart = `${year}-${monthStr}-01`;

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevMonthStr = String(prevMonth).padStart(2, '0');
  const prevLastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();

  const prevStart = `${prevYear}-${prevMonthStr}-01`;
  const prevEnd = `${prevYear}-${prevMonthStr}-${String(prevLastDay).padStart(2, '0')}`;

  return {
    dailyDate: selectedDate,
    mtdStart,
    mtdEnd: selectedDate,
    prevStart,
    prevEnd,
  };
}

async function fetchAggregateStats(userId, startDate, endDate) {
  const result = await pool.query(
    `SELECT
       COUNT(*)::int AS count,
       MIN(value)::int AS lowest,
       MAX(value)::int AS highest,
       ROUND(AVG(value), 1)::float AS average
     FROM glucose_readings
     WHERE user_id = $1
       AND reading_date >= $2
       AND reading_date <= $3`,
    [userId, startDate, endDate]
  );

  const row = result.rows[0] || {};
  return {
    count: Number(row.count) || 0,
    lowest: row.lowest !== null && row.lowest !== undefined ? Number(row.lowest) : null,
    highest: row.highest !== null && row.highest !== undefined ? Number(row.highest) : null,
    average: row.average !== null && row.average !== undefined ? Number(row.average) : null,
  };
}

async function fetchDailyReadings(userId, date) {
  const result = await pool.query(
    `SELECT
       id,
       to_char(reading_date, 'YYYY-MM-DD') AS reading_date,
       slot,
       value
     FROM glucose_readings
     WHERE user_id = $1 AND reading_date = $2
     ORDER BY ${SLOT_ORDER_SQL}`,
    [userId, date]
  );
  return result.rows;
}

/**
 * GET /api/reports/summary?date=YYYY-MM-DD
 */
async function getSummaryReport(req, res, next) {
  try {
    const todayIST = getTodayDateString();
    const rawDate = req.query.date;
    const selectedDate = rawDate !== undefined ? rawDate : todayIST;

    if (!isValidDateString(selectedDate)) {
      return res.status(400).json({ message: 'Date must be a valid YYYY-MM-DD calendar date.' });
    }

    if (selectedDate > todayIST) {
      return res.status(400).json({ message: 'Future dates are not allowed.' });
    }

    const ranges = getReportDateRanges(selectedDate);

    const [dailyReadings, dailyStats, mtdStats, prevStats] = await Promise.all([
      fetchDailyReadings(req.userId, ranges.dailyDate),
      fetchAggregateStats(req.userId, ranges.dailyDate, ranges.dailyDate),
      fetchAggregateStats(req.userId, ranges.mtdStart, ranges.mtdEnd),
      fetchAggregateStats(req.userId, ranges.prevStart, ranges.prevEnd),
    ]);

    return res.status(200).json({
      selectedDate,
      daily: {
        date: ranges.dailyDate,
        ...dailyStats,
        readings: dailyReadings,
      },
      monthToDate: {
        startDate: ranges.mtdStart,
        endDate: ranges.mtdEnd,
        ...mtdStats,
      },
      previousMonth: {
        startDate: ranges.prevStart,
        endDate: ranges.prevEnd,
        ...prevStats,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getSummaryReport,
  getReportDateRanges,
};
