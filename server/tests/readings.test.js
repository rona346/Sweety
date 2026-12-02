const { describe, it, before, after, beforeEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-only-jwt-secret-key';
process.env.JWT_EXPIRES_IN = '1h';

const pool = require('../src/config/db');
const app = require('../src/app');
const { getTodayDateString, validateReadingInput } = require('../src/utils/readingValidation');

describe('Readings API (/api/readings)', () => {
  let server;
  let baseUrl;
  let queryMock;
  let userToken;

  before(async () => {
    userToken = jwt.sign({ userId: 42 }, process.env.JWT_SECRET, { expiresIn: '1h' });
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

  describe('Authentication & Authorization', () => {
    it('returns 401 when accessing readings without a JWT', async () => {
      const res = await fetch(`${baseUrl}/api/readings`);
      assert.equal(res.status, 401);
    });

    it('returns 404 when updating a reading owned by another user', async () => {
      queryMock = mock.method(pool, 'query', async (sql, params) => {
        assert.equal(params[0], 99);
        assert.equal(params[1], 42);
        return { rows: [] };
      });

      const res = await fetch(`${baseUrl}/api/readings/99`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({ value: 120 }),
      });

      assert.equal(res.status, 404);
    });

    it('returns 404 when deleting a reading owned by another user', async () => {
      queryMock = mock.method(pool, 'query', async (sql, params) => {
        assert.equal(params[0], 99);
        assert.equal(params[1], 42);
        return { rows: [] };
      });

      const res = await fetch(`${baseUrl}/api/readings/99`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${userToken}` },
      });

      assert.equal(res.status, 404);
    });
  });

  describe('POST /api/readings', () => {
    it('creates a valid reading for the authenticated user', async () => {
      const today = getTodayDateString();
      let callCount = 0;

      queryMock = mock.method(pool, 'query', async (sql, params) => {
        callCount += 1;
        if (callCount === 1) {
          assert.equal(params[0], 42);
          assert.equal(params[1], today);
          return { rows: [] };
        }
        return {
          rows: [
            {
              id: 10,
              user_id: params[0],
              reading_date: params[1],
              slot: params[2],
              value: params[3],
              created_at: '2026-12-02T08:00:00.000Z',
              updated_at: '2026-12-02T08:00:00.000Z',
            },
          ],
        };
      });

      const res = await fetch(`${baseUrl}/api/readings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({
          reading_date: today,
          slot: 'morning_fasting',
          value: 95,
        }),
      });

      assert.equal(res.status, 201);
      const data = await res.json();
      assert.equal(data.reading.user_id, 42);
      assert.equal(data.reading.slot, 'morning_fasting');
      assert.equal(data.reading.value, 95);
    });

    it('rejects non-integer, out-of-range, invalid slot, and future date values', async () => {
      const today = getTodayDateString();
      const tomorrowDate = new Date();
      tomorrowDate.setDate(tomorrowDate.getDate() + 1);
      const tomorrow = `${tomorrowDate.getFullYear()}-${String(tomorrowDate.getMonth() + 1).padStart(2, '0')}-${String(tomorrowDate.getDate()).padStart(2, '0')}`;

      const invalidPayloads = [
        { reading_date: today, slot: 'morning_fasting' },
        { reading_date: today, slot: 'morning_fasting', value: 110.5 },
        { reading_date: today, slot: 'morning_fasting', value: '120.0' },
        { reading_date: today, slot: 'morning_fasting', value: '120.5' },
        { reading_date: today, slot: 'morning_fasting', value: 'abc' },
        { reading_date: today, slot: 'morning_fasting', value: '' },
        { reading_date: today, slot: 'morning_fasting', value: '   ' },
        { reading_date: today, slot: 'morning_fasting', value: 39 },
        { reading_date: today, slot: 'morning_fasting', value: 601 },
        { reading_date: today, slot: 'bedtime', value: 120 },
        { reading_date: '2026-02-30', slot: 'morning_fasting', value: 120 },
        { reading_date: tomorrow, slot: 'morning_fasting', value: 120 },
      ];

      for (const payload of invalidPayloads) {
        const res = await fetch(`${baseUrl}/api/readings`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userToken}`,
          },
          body: JSON.stringify(payload),
        });
        assert.equal(res.status, 400, `Expected 400 for payload ${JSON.stringify(payload)}`);
      }
    });

    it('accepts whole-number digit strings and formats today using Asia/Kolkata', () => {
      assert.equal(getTodayDateString(new Date('2026-12-02T18:00:00Z')), '2026-12-02');
      assert.equal(getTodayDateString(new Date('2026-12-02T19:00:00Z')), '2026-12-03');

      const today = getTodayDateString();
      const valid = validateReadingInput({
        reading_date: today,
        slot: 'morning_fasting',
        value: '120',
      });
      assert.equal(valid.error, undefined);
      assert.equal(valid.value, 120);
    });

    it('rejects duplicate slot on the same date with 409', async () => {
      const today = getTodayDateString();
      queryMock = mock.method(pool, 'query', async () => ({
        rows: [{ slot: 'morning_fasting' }],
      }));

      const res = await fetch(`${baseUrl}/api/readings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({
          reading_date: today,
          slot: 'morning_fasting',
          value: 102,
        }),
      });

      assert.equal(res.status, 409);
      const data = await res.json();
      assert.match(data.message, /already exists/i);
    });

    it('enforces maximum 4 readings per day with 409', async () => {
      const today = getTodayDateString();
      queryMock = mock.method(pool, 'query', async () => ({
        rows: [
          { slot: 'morning_fasting' },
          { slot: 'after_breakfast' },
          { slot: 'after_lunch' },
          { slot: 'after_dinner' },
        ],
      }));

      const res = await fetch(`${baseUrl}/api/readings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({
          reading_date: today,
          slot: 'morning_fasting',
          value: 110,
        }),
      });

      assert.equal(res.status, 409);
      const data = await res.json();
      assert.match(data.message, /Maximum of 4/i);
    });
  });

  describe('GET /api/readings', () => {
    it('returns readings scoped to the authenticated user', async () => {
      const today = getTodayDateString();
      queryMock = mock.method(pool, 'query', async (sql, params) => {
        assert.equal(params[0], 42);
        return {
          rows: [
            { id: 1, user_id: 42, reading_date: today, slot: 'morning_fasting', value: 92 },
          ],
        };
      });

      const res = await fetch(`${baseUrl}/api/readings`, {
        headers: { Authorization: `Bearer ${userToken}` },
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.readings.length, 1);
      assert.equal(data.readings[0].value, 92);
    });

    it('returns 400 when date query filter is invalid', async () => {
      const res = await fetch(`${baseUrl}/api/readings?date=2026-99-99`, {
        headers: { Authorization: `Bearer ${userToken}` },
      });
      assert.equal(res.status, 400);
    });
  });

  describe('PUT & DELETE /api/readings/:id', () => {
    it('updates a reading owned by the authenticated user', async () => {
      const today = getTodayDateString();
      let callCount = 0;

      queryMock = mock.method(pool, 'query', async () => {
        callCount += 1;
        if (callCount === 1) {
          return {
            rows: [
              { id: 5, user_id: 42, reading_date: today, slot: 'after_lunch', value: 140 },
            ],
          };
        }
        return {
          rows: [
            { id: 5, user_id: 42, reading_date: today, slot: 'after_lunch', value: 135 },
          ],
        };
      });

      const res = await fetch(`${baseUrl}/api/readings/5`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({ value: 135 }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.reading.value, 135);
    });

    it('deletes a reading owned by the authenticated user', async () => {
      queryMock = mock.method(pool, 'query', async () => ({
        rows: [{ id: 5 }],
      }));

      const res = await fetch(`${baseUrl}/api/readings/5`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${userToken}` },
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.id, 5);
    });
  });
});
