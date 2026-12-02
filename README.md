# Sweety – Blood Glucose Tracker

A full-stack blood glucose tracking web application built with React, Vite, Tailwind CSS, Node.js, Express, and PostgreSQL (Supabase hosted PostgreSQL).

## Project Structure

```text
GlucoTrack/
├── client/          # React + Vite + Tailwind CSS frontend
├── server/          # Node.js + Express backend & PostgreSQL schema
├── .env.example     # Environment variable template
├── .gitignore
└── README.md
```

## Setup Instructions

> Setup and feature documentation will be expanded as each module is completed.

### 1. Database Configuration (Supabase PostgreSQL)
1. Create a Supabase project and obtain the PostgreSQL connection string (`DATABASE_URL`).
2. Run `server/src/db/schema.sql` in the Supabase SQL Editor (or via `psql`) to create the `users` and `glucose_readings` tables.
3. Copy `.env.example` values into `server/.env` and `client/.env` and fill in your local configuration.
