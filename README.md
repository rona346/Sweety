# Sweety – Blood Glucose Tracker

A clean, responsive full-stack blood glucose tracking web application built with **React**, **Vite**, **Tailwind CSS**, **Node.js**, **Express**, and **PostgreSQL (Supabase hosted PostgreSQL)** using custom **JWT + bcrypt** authentication.

Repository: [https://github.com/rona346/Sweety](https://github.com/rona346/Sweety)

---

## Features

- **User Authentication**: Registration and login with `bcrypt` password hashing and stateless `JWT` Bearer tokens (no Supabase Auth or Firebase Auth).
- **Protected Routes**: Frontend route guards (`ProtectedRoute`, `PublicOnlyRoute`) and backend `authMiddleware` ensure users only access their own data.
- **Glucose Readings CRUD**: Add, view, edit, and delete blood glucose readings grouped by date.
- **Four Daily Reading Slots**:
  - `morning_fasting` — Morning (fasting)
  - `after_breakfast` — After breakfast
  - `after_lunch` — After lunch
  - `after_dinner` — After dinner
- **Strict Validation**:
  - Whole-number glucose values between `40` and `600` mg/dL.
  - One reading per slot per date (maximum 4 readings per day).
  - Non-future dates validated against `Asia/Kolkata` (IST).
- **Reports**:
  - **Daily Report**: Lowest, highest, average (1 decimal), reading count, and individual readings ordered by slot.
  - **Month-to-Date (MTD) Report**: Aggregated stats from the 1st of the selected month through the selected date.
  - **Previous Complete Month Report**: Aggregated stats for the full prior calendar month (including January-to-December year rollover).
- **Friendly Empty & UX States**: Clear empty states when no readings exist, inline delete confirmation, loading indicators, and accessible password visibility toggles on Login and Register forms.

---

## Tech Stack & Architecture

- **Frontend**: React 19, Vite, React Router, Tailwind CSS v4
- **Backend**: Node.js, Express
- **Database**: PostgreSQL (Supabase hosted PostgreSQL via `pg` connection pool)
- **Authentication**: `bcrypt` + `jsonwebtoken`
- **Testing**: Node.js built-in test runner (`node --test`) + Postman

```text
Sweety/
├── client/                         # React + Vite + Tailwind CSS frontend
│   ├── public/favicon.svg
│   └── src/
│       ├── api/                    # Fetch wrapper, authApi, readingsApi, reportsApi
│       ├── components/             # Alert, EmptyState, Navbar, PasswordInput, ProtectedRoute, ReadingForm, ReadingList, ReportsSection
│       ├── context/                # AuthContext (session verification & JWT state)
│       ├── pages/                  # LoginPage, RegisterPage, DashboardPage
│       └── utils/                  # readingHelpers (IST date, slot labels, validation)
├── server/                         # Node.js + Express backend
│   ├── src/
│   │   ├── config/db.js            # PostgreSQL pool (supports Supabase direct & pooler SSL)
│   │   ├── controllers/            # authController, readingsController, reportsController
│   │   ├── db/
│   │   │   ├── schema.sql          # Tables, CHECK constraints, UNIQUE slot constraint, index
│   │   │   └── seed.js             # Idempotent demo user & sample readings script
│   │   ├── middleware/             # authMiddleware, errorHandler
│   │   ├── routes/                 # authRoutes, readingsRoutes, reportsRoutes
│   │   ├── utils/                  # readingValidation (IST date & strict integer checks)
│   │   ├── app.js                  # Express app configuration
│   │   └── server.js               # HTTP server entry point
│   └── tests/                      # auth.test.js, readings.test.js, reports.test.js
├── .env.example                    # Environment variable template
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** (v20+ recommended; verified locally on Node.js `v26.13.0`)
- **npm**
- A **Supabase** project (used strictly as a hosted PostgreSQL database)

---

## Setup & Installation

### 1. Clone the Repository

```bash
git clone https://github.com/rona346/Sweety.git
cd Sweety
```

### 2. Install Dependencies

```bash
cd server
npm install

cd ../client
npm install
```

### 3. Configure Supabase PostgreSQL Schema

1. Open your **Supabase** project dashboard → **SQL Editor**.
2. Paste and run the contents of `server/src/db/schema.sql` to create the `users` and `glucose_readings` tables, constraints, and indexes.
3. Copy your PostgreSQL connection URI from **Supabase → Connect → Connection String** (direct `.supabase.co` or pooler `.pooler.supabase.com`).

### 4. Configure Environment Variables

Use `.env.example` as a reference and create `server/.env` and `client/.env`:

**`server/.env`** (with optional `DEMO_USER_PASSWORD` for seeding):
```env
PORT=5000
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT_REF.supabase.co:5432/postgres
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
# Optional: overrides the default seed password ("DemoPass123!")
# DEMO_USER_PASSWORD=DemoPass123!
```

**`client/.env`**:
```env
VITE_API_URL=http://localhost:5000/api
```

> **Note**: `.env` files are excluded from Git by `.gitignore`. Never commit real credentials or secrets.

---

## Running the Application

### Backend (`server/`)

```bash
cd server
npm run dev      # Development server with nodemon (port 5000)
# or
npm start        # Production start
```

### Frontend (`client/`)

```bash
cd client
npm run dev      # Vite dev server (http://localhost:5173)
# or
npm run build    # Production build to client/dist/
npm run preview  # Preview production build
```

### Automated Backend Tests (`server/`)

```bash
cd server
npm test         # Runs node --test tests/*.test.js (30 tests across auth, readings, reports)
```

---

## Seed Script & Demo Credentials

An idempotent seed script (`server/src/db/seed.js`) is provided to populate a demo user and sample readings across all four daily slots for today, earlier in the current month, and the previous complete month.

> **Manual execution**: `npm run seed` writes sample records to the PostgreSQL database configured in `server/.env` (`DATABASE_URL`), so run it manually only when you want to populate demo data.

```bash
cd server
npm run seed
```

- **Demo Email**: `demo@glucotrack.app`
- **Demo Password**: `DemoPass123!` *(default fallback when `DEMO_USER_PASSWORD` is not set in `server/.env`)*

The script uses `ON CONFLICT DO NOTHING` for both `users` and `glucose_readings`, so running it multiple times will never create duplicates, overwrite existing user profiles/passwords, or modify/delete existing readings.

---

## API Endpoint Overview

All endpoints except `/api/health`, `/api/auth/register`, and `/api/auth/login` require `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check (`{ status: "ok", service: "Sweety API" }`) |
| `POST` | `/api/auth/register` | Public | Register user (`name`, `email`, `password`) → `201` `{ token, user }` |
| `POST` | `/api/auth/login` | Public | Login (`email`, `password`) → `200` `{ token, user }` |
| `GET` | `/api/auth/me` | JWT | Get authenticated user profile |
| `GET` | `/api/readings` | JWT | List user readings (optional `?date=YYYY-MM-DD`) |
| `POST` | `/api/readings` | JWT | Create reading (`reading_date`, `slot`, `value`) → `201` |
| `PUT` / `PATCH` | `/api/readings/:id` | JWT | Update a reading owned by the user |
| `DELETE` | `/api/readings/:id` | JWT | Delete a reading owned by the user |
| `GET` | `/api/reports/summary` | JWT | Daily, MTD, and previous-month reports (optional `?date=YYYY-MM-DD`) |

---

## Validation Rules & Assumptions

- **Glucose Value**: Required whole number between `40` and `600` mg/dL (both client-side and server-side reject decimals such as `"120.0"` or `"120.5"`, and PostgreSQL enforces `CHECK (value >= 40 AND value <= 600)`).
- **Slots**: Strictly `morning_fasting`, `after_breakfast`, `after_lunch`, or `after_dinner`.
- **Daily Limits**: Enforced at both the API layer and database layer via `UNIQUE (user_id, reading_date, slot)`, guaranteeing at most 1 reading per slot per date and at most 4 readings per day.
- **Timezone**: Current-date ("today") validation defaults to **`Asia/Kolkata` (IST)** so Indian users are never blocked by UTC midnight differences.

---

## Possible Future Improvements

- Interactive trend charts for visualizing glucose levels over time.
- CSV or PDF export of monthly reports.
- Target glucose range customization and meal/medication notes per reading.

---

## Screenshots & Demo

- `[Screenshot Placeholder: Login & Registration Pages]`
- `[Screenshot Placeholder: Dashboard – Reading Form & Grouped History]`
- `[Screenshot Placeholder: Reports View – Daily, Month-to-Date, Previous Month]`
- `[Demo Video Placeholder: 2–3 Minute End-to-End Walkthrough]`
