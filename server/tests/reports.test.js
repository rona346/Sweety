const { describe, it, before, after, beforeEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-only-jwt-secret-key';
process.env.JWT_EXPIRES_IN = '1h';

const pool = require('../src/config/db');
const app = require('../src/app');
const { getReportDateRanges } = require('../src/controllers/reportsController');
const { getTodayDateString } = require('../src/utils/readingValidation');

describe('Reports API (/api/reports)', () => {
  let server;
  let baseUrl;
  let queryMock;
  let userToken;

  before(async () => {
    userToken = jwt.sign({ userId: 77 }, process.env.JWT_SECRET, { expiresIn: '1h' });
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(() => {
    if (queryMock) {
      queryMock.mock.restore();
    }
  });

  describe('Authentication', () => {
    it('returns 401 when JWT is missing', async () => {
      const res = await fetch(`${baseUrl}/api/reports/summary`);
      assert.equal(res.status, 401);
    });

    it('returns 401 when JWT is invalid', async () => {
      const res = await fetch(`${baseUrl}/api/reports/summary`, {
        headers: { Authorization: 'Bearer invalid.token.here' },
      });
      assert.equal(res.status, 401);
    });
  });

  describe('Date validation & calendar boundaries', () => {
    it('returns 400 for malformed or non-existent dates', async () => {
      const invalidDates = ['not-a-date', '2026-02-30', '2026-13-01', ''];

      for (const date of invalidDates) {
        const res = await fetch(`${baseUrl}/api/reports/summary?date=${encodeURIComponent(date)}`, {
          headers: { Authorization: `Bearer ${userToken}` },
        });
        assert.equal(res.status, 400, `Expected 400 for date=${JSON.stringify(date)}`);
      }
    });

    it('returns 400 for future dates', async () => {
      const res = await fetch(`${baseUrl}/api/reports/summary?date=2099-01-01`, {
        headers: { Authorization: `Bearer ${userToken}` },
      });
      assert.equal(res.status, 400);
      const data = await res.json();
      assert.match(data.message, /future/i);
    });

    it('computes exact daily, MTD, and previous-month ranges including January rollover and leap years', () => {
      const janRange = getReportDateRanges('2026-01-15');
      assert.deepEqual(janRange, {
        dailyDate: '2026-01-15',
        mtdStart: '2026-01-01',
        mtdEnd: '2026-01-15',
        prevStart: '2025-12-01',
        prevEnd: '2025-12-31',
      });

      const leapMarchRange = getReportDateRanges('2024-03-10');
      assert.deepEqual(leapMarchRange, {
        dailyDate: '2024-03-10',
        mtdStart: '2024-03-01',
        mtdEnd: '2024-03-10',
        prevStart: '2024-02-01',
        prevEnd: '2024-02-29',
      });
    });
  });

  describe('GET /api/reports/summary', () => {
    it('defaults to today IST date when date query is omitted and scopes all queries to req.userId', async () => {
      const todayIST = getTodayDateString();
      const expectedRanges = getReportDateRanges(todayIST);
      const recordedCalls = [];

      queryMock = mock.method(pool, 'query', async (sql, params) => {
        recordedCalls.push({ sql, params });
        if (sql.includes('to_char(reading_date')) {
          return { rows: [] };
        }
        return { rows: [{ count: 0, lowest: null, highest: null, average: null }] };
      });

      const res = await fetch(`${baseUrl}/api/reports/summary`, {
        headers: { Authorization: `Bearer ${userToken}` },
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.selectedDate, todayIST);
      assert.equal(data.monthToDate.startDate, expectedRanges.mtdStart);
      assert.equal(data.monthToDate.endDate, expectedRanges.mtdEnd);
      assert.equal(data.previousMonth.startDate, expectedRanges.prevStart);
      assert.equal(data.previousMonth.endDate, expectedRanges.prevEnd);

      assert.equal(recordedCalls.length, 4);
      for (const call of recordedCalls) {
        assert.match(call.sql, /WHERE user_id = \$1/i);
        assert.equal(call.params[0], 77);
      }
    });

    it('returns accurate daily readings by slot and aggregated stats for daily, MTD, and previous month', async () => {
      const sampleDailyReadings = [
        { id: 1, reading_date: '2026-01-15', slot: 'morning_fasting', value: 94 },
        { id: 2, reading_date: '2026-01-15', slot: 'after_breakfast', value: 132 },
        { id: 3, reading_date: '2026-01-15', slot: 'after_lunch', value: 145 },
        { id: 4, reading_date: '2026-01-15', slot: 'after_dinner', value: 118 },
      ];

      queryMock = mock.method(pool, 'query', async (sql, params) => {
        assert.equal(params[0], 77);

        if (sql.includes('to_char(reading_date')) {
          assert.equal(params[1], '2026-01-15');
          return { rows: sampleDailyReadings };
        }
        if (params[1] === '2026-01-15' && params[2] === '2026-01-15') {
          return { rows: [{ count: 4, lowest: 94, highest: 145, average: 122.3 }] };
        }
        if (params[1] === '2026-01-01' && params[2] === '2026-01-15') {
          return { rows: [{ count: 12, lowest: 88, highest: 162, average: 124.8 }] };
        }
        if (params[1] === '2025-12-01' && params[2] === '2025-12-31') {
          return { rows: [{ count: 20, lowest: 85, highest: 170, average: 121.5 }] };
        }
        throw new Error(`Unexpected query params: ${JSON.stringify(params)}`);
      });

      const res = await fetch(`${baseUrl}/api/reports/summary?date=2026-01-15`, {
        headers: { Authorization: `Bearer ${userToken}` },
      });

      assert.equal(res.status, 200);
      const data = await res.json();

      assert.equal(data.selectedDate, '2026-01-15');
      assert.deepEqual(data.daily, {
        date: '2026-01-15',
        count: 4,
        lowest: 94,
        highest: 145,
        average: 122.3,
        readings: sampleDailyReadings,
      });
      assert.deepEqual(data.monthToDate, {
        startDate: '2026-01-01',
        endDate: '2026-01-15',
        count: 12,
        lowest: 88,
        highest: 162,
        average: 124.8,
      });
      assert.deepEqual(data.previousMonth, {
        startDate: '2025-12-01',
        endDate: '2025-12-31',
        count: 20,
        lowest: 85,
        highest: 170,
        average: 121.5,
      });
    });

    it('returns safe empty report values when no readings exist', async () => {
      queryMock = mock.method(pool, 'query', async (sql) => {
        if (sql.includes('to_char(reading_date')) {
          return { rows: [] };
        }
        return { rows: [{ count: 0, lowest: null, highest: null, average: null }] };
      });

      const res = await fetch(`${baseUrl}/api/reports/summary?date=2026-11-10`, {
        headers: { Authorization: `Bearer ${userToken}` },
      });

      assert.equal(res.status, 200);
      const data = await res.json();

      assert.deepEqual(data.daily, {
        date: '2026-11-10',
        count: 0,
        lowest: null,
        highest: null,
        average: null,
        readings: [],
      });
      assert.deepEqual(data.monthToDate, {
        startDate: '2026-11-01',
        endDate: '2026-11-10',
        count: 0,
        lowest: null,
        highest: null,
        average: null,
      });
      assert.deepEqual(data.previousMonth, {
        startDate: '2026-10-01',
        endDate: '2026-10-31',
        count: 0,
        lowest: null,
        highest: null,
        average: null,
      });
    });

    it('isolates report queries by the authenticated user ID', async () => {
      const otherUserToken = jwt.sign({ userId: 999 }, process.env.JWT_SECRET, { expiresIn: '1h' });
      const seenUserIds = new Set();

      queryMock = mock.method(pool, 'query', async (sql, params) => {
        seenUserIds.add(params[0]);
        if (sql.includes('to_char(reading_date')) {
          return { rows: [] };
        }
        return { rows: [{ count: 0, lowest: null, highest: null, average: null }] };
      });

      const res = await fetch(`${baseUrl}/api/reports/summary?date=2026-11-10`, {
        headers: { Authorization: `Bearer ${otherUserToken}` },
      });

      assert.equal(res.status, 200);
      assert.deepEqual(Array.from(seenUserIds), [999]);
    });
  });
});
