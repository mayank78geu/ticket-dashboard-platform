# TBI-GEU Intern Query Resolution Portal

Zero-budget Intern Query Resolution & Ticketing Dashboard built with **Next.js (App Router, TypeScript, Tailwind CSS)**, **Google Sheets** (via `googleapis` Service Account), and **Vercel**.

## Features

- **Google Sheets as Single Source of Truth**: Reads `Form Responses 1!A1:P`, auto-creates `J1:P1` ticket headers, and auto-assigns sequential Ticket IDs (`TBI-Q-0001`, `TBI-Q-0002`, ...) and `Open` status to newly submitted rows.
- **DB-Free Teammate Auth**: HTTP-only HMAC-SHA256 signed session cookie (`/api/auth/login`, `/api/auth/logout`, `/api/auth/me`) backed by `TEAM_USERS_JSON` and `AUTH_SECRET`.
- **Triage & Resolution**: Assign tickets, update status (`Open`, `In Progress`, `Resolved`), and send branded HTML resolution emails via `https://www.tbigeu.tech/api/email/external-send` while logging `Resolution Message`, `Resolved By`, `Resolved At`, and `Email Status` in the Sheet.
- **Live Overview & Leaderboard**: KPI cards, per-teammate resolution leaderboard, multi-facet filtering (`Status`, `Category`, `Domain`, `Assigned To`, `Search`), and optional 30-second auto-refresh.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your credentials:
   ```bash
   cp .env.example .env.local
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).

## Vercel Environment Variables

In your Vercel project (**Settings → Environment Variables**), add the following keys for Production (and Preview/Development as needed):

| Variable | Description | Notes |
| --- | --- | --- |
| `GOOGLE_SPREADSHEET_ID` | Spreadsheet ID from `/d/<ID>/edit` | Required |
| `GOOGLE_SHEET_TAB` | Sheet tab name | Defaults to `Form Responses 1` |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Service Account `client_email` | Must be shared as **Editor** on the Sheet |
| `GOOGLE_PRIVATE_KEY` | Service Account `private_key` | Keep `\n` escapes or paste full PEM; app normalizes `\\n` to `\n` |
| `AUTH_SECRET` | Random secret (>= 16 chars) for signing cookies | Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `TEAM_USERS_JSON` | Single-line JSON array of teammates | Example: `[{"name":"Mayank","email":"mayank@geu.ac.in","pin":"1234"}]` |
| `EMAIL_API_TOKEN` | Bearer token for `https://www.tbigeu.tech/api/email/external-send` | Required for sending resolution emails |

## Google Sheet Schema (`Form Responses 1`)

- **A–I (Google Form):** `Timestamp`, `Email Address`, `Full Name`, `Intern ID (if allotted)`, `Phone Number (WhatsApp)`, `Domain`, `Query Category`, `Describe your query or open question`, `Supporting screenshot or document link (optional)`
- **J–P (Managed by Portal):** `Ticket ID`, `Assigned To`, `Status`, `Resolution Message`, `Resolved By`, `Resolved At`, `Email Status`
