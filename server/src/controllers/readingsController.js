const pool = require('../config/db');
const {
  MAX_READINGS_PER_DAY,
  isValidDateString,
  validateReadingInput,
} = require('../utils/readingValidation');

const READING_COLUMNS = `
  id,
  user_id,
  to_char(reading_date, 'YYYY-MM-DD') AS reading_date,
  slot,
  value,
  created_at,
  updated_at
`;

const SLOT_ORDER_SQL = `
  CASE slot
    WHEN 'morning_fasting' THEN 1
    WHEN 'after_breakfast' THEN 2
    WHEN 'after_lunch' THEN 3
    WHEN 'after_dinner' THEN 4
    ELSE 5
  END
`;

function parsePositiveId(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * POST /api/readings
 */
async function createReading(req, res, next) {
  try {
    const validated = validateReadingInput(req.body || {});
    if (validated.error) {
      return res.status(400).json({ message: validated.error });
    }

    const { reading_date, slot, value } = validated;

    // Enforce max 4 readings/day and no duplicate slot for the same user + date
    const existingResult = await pool.query(
      `SELECT slot FROM glucose_readings WHERE user_id = $1 AND reading_date = $2`,
      [req.userId, reading_date]
    );

    if (existingResult.rows.length >= MAX_READINGS_PER_DAY) {
      return res.status(409).json({
        message: `Maximum of ${MAX_READINGS_PER_DAY} readings per day allowed for ${reading_date}.`,
      });
    }

    if (existingResult.rows.some((row) => row.slot === slot)) {
      return res.status(409).json({
        message: 'A reading for this slot on this date already exists.',
      });
    }

    const insertResult = await pool.query(
      `INSERT INTO glucose_readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       RETURNING ${READING_COLUMNS}`,
      [req.userId, reading_date, slot, value]
    );

    return res.status(201).json({ reading: insertResult.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        message: 'A reading for this slot on this date already exists.',
      });
    }
    return next(err);
  }
}

/**
 * GET /api/readings?date=YYYY-MM-DD
 */
async function getReadings(req, res, next) {
  try {
    const { date } = req.query;

    if (date !== undefined) {
      if (!isValidDateString(date)) {
        return res.status(400).json({ message: 'Date filter must be in YYYY-MM-DD format.' });
      }

      const result = await pool.query(
        `SELECT ${READING_COLUMNS}
         FROM glucose_readings
         WHERE user_id = $1 AND reading_date = $2
         ORDER BY ${SLOT_ORDER_SQL}`,
        [req.userId, date]
      );
      return res.status(200).json({ readings: result.rows });
    }

    const result = await pool.query(
      `SELECT ${READING_COLUMNS}
       FROM glucose_readings
       WHERE user_id = $1
       ORDER BY reading_date DESC, ${SLOT_ORDER_SQL}`,
      [req.userId]
    );

    return res.status(200).json({ readings: result.rows });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/readings/:id (also mounted on PATCH)
 */
async function updateReading(req, res, next) {
  try {
    const readingId = parsePositiveId(req.params.id);
    if (!readingId) {
      return res.status(400).json({ message: 'Invalid reading ID.' });
    }

    const existingResult = await pool.query(
      `SELECT ${READING_COLUMNS} FROM glucose_readings WHERE id = $1 AND user_id = $2`,
      [readingId, req.userId]
    );

    if (existingResult.rows.length === 0) {
      return res.status(404).json({ message: 'Reading not found.' });
    }

    const current = existingResult.rows[0];
    const body = req.body || {};

    const validated = validateReadingInput({
      reading_date: body.reading_date !== undefined ? body.reading_date : current.reading_date,
      slot: body.slot !== undefined ? body.slot : current.slot,
      value: body.value !== undefined ? body.value : current.value,
    });

    if (validated.error) {
      return res.status(400).json({ message: validated.error });
    }

    const updateResult = await pool.query(
      `UPDATE glucose_readings
       SET reading_date = $1, slot = $2, value = $3, updated_at = NOW()
       WHERE id = $4 AND user_id = $5
       RETURNING ${READING_COLUMNS}`,
      [validated.reading_date, validated.slot, validated.value, readingId, req.userId]
    );

    return res.status(200).json({ reading: updateResult.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        message: 'A reading for this slot on this date already exists.',
      });
    }
    return next(err);
  }
}

/**
 * DELETE /api/readings/:id
 */
async function deleteReading(req, res, next) {
  try {
    const readingId = parsePositiveId(req.params.id);
    if (!readingId) {
      return res.status(400).json({ message: 'Invalid reading ID.' });
    }

    const result = await pool.query(
      `DELETE FROM glucose_readings
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [readingId, req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Reading not found.' });
    }

    return res.status(200).json({
      message: 'Reading deleted successfully.',
      id: result.rows[0].id,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createReading,
  getReadings,
  updateReading,
  deleteReading,
};
