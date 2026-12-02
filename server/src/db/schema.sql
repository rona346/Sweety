-- Sweety - Blood Glucose Tracker PostgreSQL Schema
-- Run this script in Supabase SQL Editor or via psql.

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS glucose_readings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reading_date DATE NOT NULL,
  slot VARCHAR(20) NOT NULL CHECK (
    slot IN ('morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner')
  ),
  value INTEGER NOT NULL CHECK (value >= 40 AND value <= 600),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_user_date_slot UNIQUE (user_id, reading_date, slot)
);

-- Indexes for fast per-user date-range queries and reports
CREATE INDEX IF NOT EXISTS idx_glucose_readings_user_date
  ON glucose_readings (user_id, reading_date DESC);
