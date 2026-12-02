const { describe, it, before, after, beforeEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-only-jwt-secret-key';
process.env.JWT_EXPIRES_IN = '1h';

const pool = require('../src/config/db');
const app = require('../src/app');

describe('Auth API (/api/auth)', () => {
  let server;
  let baseUrl;
  let queryMock;

  before(async () => {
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

  describe('POST /api/auth/register', () => {
    it('returns 400 when required fields are missing or invalid', async () => {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '', email: 'not-an-email', password: '123' }),
      });

      assert.equal(res.status, 400);
      const data = await res.json();
      assert.ok(data.message);
    });

    it('hashes password with bcrypt, returns 201 + JWT, and omits password_hash', async () => {
      let storedHash = null;

      queryMock = mock.method(pool, 'query', async (sql, params) => {
        storedHash = params[2];
        return {
          rows: [
            {
              id: 1,
              name: params[0],
              email: params[1],
              created_at: '2026-12-02T00:00:00.000Z',
            },
          ],
        };
      });

      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Asha Patel',
          email: 'Asha@Example.com',
          password: 'securePassword123',
        }),
      });

      assert.equal(res.status, 201);
      const data = await res.json();

      assert.ok(data.token);
      assert.equal(data.user.email, 'asha@example.com');
      assert.equal(data.user.name, 'Asha Patel');
      assert.equal('password_hash' in data.user, false);

      assert.ok(storedHash);
      assert.notEqual(storedHash, 'securePassword123');
      const isBcryptMatch = await bcrypt.compare('securePassword123', storedHash);
      assert.equal(isBcryptMatch, true);
    });

    it('returns 409 when email already exists', async () => {
      queryMock = mock.method(pool, 'query', async () => {
        const err = new Error('duplicate key value');
        err.code = '23505';
        throw err;
      });

      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Asha Patel',
          email: 'asha@example.com',
          password: 'securePassword123',
        }),
      });

      assert.equal(res.status, 409);
      const data = await res.json();
      assert.match(data.message, /already exists/i);
    });
  });

  describe('POST /api/auth/login', () => {
    it('returns 400 when email or password is missing', async () => {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'asha@example.com' }),
      });

      assert.equal(res.status, 400);
    });

    it('returns 401 for non-existent user or wrong password', async () => {
      const hash = await bcrypt.hash('correctPassword', 10);
      queryMock = mock.method(pool, 'query', async () => ({
        rows: [
          {
            id: 1,
            name: 'Asha Patel',
            email: 'asha@example.com',
            password_hash: hash,
            created_at: '2026-12-02T00:00:00.000Z',
          },
        ],
      }));

      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'asha@example.com',
          password: 'wrongPassword',
        }),
      });

      assert.equal(res.status, 401);
      const data = await res.json();
      assert.equal(data.message, 'Invalid email or password.');
    });

    it('returns 200 with valid JWT and sanitized user on valid login', async () => {
      const hash = await bcrypt.hash('correctPassword', 10);
      queryMock = mock.method(pool, 'query', async () => ({
        rows: [
          {
            id: 7,
            name: 'Asha Patel',
            email: 'asha@example.com',
            password_hash: hash,
            created_at: '2026-12-02T00:00:00.000Z',
          },
        ],
      }));

      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'asha@example.com',
          password: 'correctPassword',
        }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.ok(data.token);
      assert.equal(data.user.id, 7);
      assert.equal('password_hash' in data.user, false);

      const decoded = jwt.verify(data.token, process.env.JWT_SECRET);
      assert.equal(decoded.userId, 7);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns 401 when Authorization header is missing', async () => {
      const res = await fetch(`${baseUrl}/api/auth/me`);
      assert.equal(res.status, 401);
    });

    it('returns 401 when JWT is invalid', async () => {
      const res = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: 'Bearer invalid.jwt.token' },
      });
      assert.equal(res.status, 401);
    });

    it('returns 200 with user profile when JWT is valid', async () => {
      queryMock = mock.method(pool, 'query', async (sql, params) => {
        assert.equal(params[0], 7);
        return {
          rows: [
            {
              id: 7,
              name: 'Asha Patel',
              email: 'asha@example.com',
              created_at: '2026-12-02T00:00:00.000Z',
            },
          ],
        };
      });

      const token = jwt.sign({ userId: 7 }, process.env.JWT_SECRET, { expiresIn: '1h' });
      const res = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.user.id, 7);
      assert.equal(data.user.email, 'asha@example.com');
      assert.equal('password_hash' in data.user, false);
    });
  });
});
