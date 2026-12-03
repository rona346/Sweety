require('dotenv').config();
const bcrypt = require('bcrypt');
const pool = require('../config/db');
const { getTodayDateString } = require('../utils/readingValidation');
const { getReportDateRanges } = require('../controllers/reportsController');

const DEMO_USER = {
  name: 'GlucoTrack Demo User',
  email: 'demo@glucotrack.app',
  password: process.env.DEMO_USER_PASSWORD || 'DemoPass123!',
};

const SALT_ROUNDS = 10;

/**
 * Generates non-future sample readings across all four slots for:
 * - Today (IST)
 * - Earlier in the current month (when today is not the 1st)
 * - Previous complete calendar month
 */
function buildSampleReadings(todayIST = getTodayDateString()) {
  const { mtdStart, prevStart } = getReportDateRanges(todayIST);
  const prevMonthPrefix = prevStart.slice(0, 7);

  const samples = [
    // Today (all 4 slots)
    { reading_date: todayIST, slot: 'morning_fasting', value: 96 },
    { reading_date: todayIST, slot: 'after_breakfast', value: 132 },
    { reading_date: todayIST, slot: 'after_lunch', value: 141 },
    { reading_date: todayIST, slot: 'after_dinner', value: 118 },
  ];

  // Earlier in current month (only if today is after the 1st)
  if (mtdStart < todayIST) {
    samples.push(
      { reading_date: mtdStart, slot: 'morning_fasting', value: 94 },
      { reading_date: mtdStart, slot: 'after_lunch', value: 136 }
    );
  }

  // Previous complete month (all 4 slots across two dates)
  samples.push(
    { reading_date: `${prevMonthPrefix}-10`, slot: 'morning_fasting', value: 92 },
    { reading_date: `${prevMonthPrefix}-10`, slot: 'after_breakfast', value: 128 },
    { reading_date: `${prevMonthPrefix}-20`, slot: 'after_lunch', value: 145 },
    { reading_date: `${prevMonthPrefix}-20`, slot: 'after_dinner', value: 116 }
  );

  return samples;
}

async function runSeed() {
  try {
    const passwordHash = await bcrypt.hash(DEMO_USER.password, SALT_ROUNDS);

    const insertUserRes = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [DEMO_USER.name, DEMO_USER.email, passwordHash]
    );

    let userId;
    let userStatus;

    if (insertUserRes.rows.length > 0) {
      userId = insertUserRes.rows[0].id;
      userStatus = 'created';
    } else {
      const existingUserRes = await pool.query(
        'SELECT id FROM users WHERE email = $1',
        [DEMO_USER.email]
      );
      userId = existingUserRes.rows[0].id;
      userStatus = 'reused (existing)';
    }

    const samples = buildSampleReadings();
    let insertedCount = 0;
    let skippedCount = 0;

    for (const item of samples) {
      const res = await pool.query(
        `INSERT INTO glucose_readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, reading_date, slot) DO NOTHING`,
        [userId, item.reading_date, item.slot, item.value]
      );

      if (res.rowCount > 0) {
        insertedCount += 1;
      } else {
        skippedCount += 1;
      }
    }

    console.log('GlucoTrack seed completed:');
    console.log(`- Demo user (${DEMO_USER.email}): ${userStatus}`);
    console.log(`- Readings processed: ${samples.length}`);
    console.log(`- Readings inserted: ${insertedCount}`);
    console.log(`- Readings skipped (already existed): ${skippedCount}`);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  runSeed().catch((err) => {
    console.error('Seed failed:', err.message);
    process.exit(1);
  });
}

module.exports = {
  DEMO_USER,
  buildSampleReadings,
  runSeed,
};
