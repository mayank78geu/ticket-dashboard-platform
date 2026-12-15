# Prompt & Specification: TBI-GEU Intern Query Resolution Portal (Next.js + Google Sheets + Vercel)

Copy or attach this file to your next Antigravity agent to build and deploy the dedicated ticket dashboard.

---

## Prompt to Give the Next Agent

> Build a zero-budget **Intern Query Resolution & Ticketing Dashboard** using **Next.js (App Router, TypeScript, Tailwind CSS)** with Next.js API routes, ready to deploy on **Vercel**.
>
> **Backend & Database:** Use the linked **Google Sheet** from the TBI-GEU Winter Internship Program 2026 Intern Queries Google Form as the single source of truth via the `googleapis` Node.js package (authenticated with a Google Service Account). Do NOT use a paid external database.
>
> ### 1. Google Form & Sheet Schema
> - **Google Form ID:** `1NCHDKnPZCfbQYTATWtnO2y2srMr1ZTBZRD-VRed2nNQ`
> - **Sheet Tab Name:** `Form Responses 1`
> - **Form-generated columns (A–I):**
>   - `A`: `Timestamp`
>   - `B`: `Email Address` (Verified email from Google Form)
>   - `C`: `Full Name`
>   - `D`: `Intern ID (if allotted)`
>   - `E`: `Phone Number (WhatsApp)`
>   - `F`: `Domain`
>   - `G`: `Query Category`
>   - `H`: `Describe your query or open question`
>   - `I`: `Supporting screenshot or document link (optional)`
> - **Ticket / Resolution columns to manage (J–P):**
>   - `J`: `Ticket ID` (e.g. `TBI-Q-0001`, auto-generated for any row missing one)
>   - `K`: `Assigned To` (teammate name/email)
>   - `L`: `Status` (`Open` | `In Progress` | `Resolved`)
>   - `M`: `Resolution Message` (reply text written by teammate)
>   - `N`: `Resolved By` (logged-in teammate's name & email)
>   - `O`: `Resolved At` (ISO/IST timestamp)
>   - `P`: `Email Status` (`Sent` | `Failed: <reason>`)
>
> ### 2. Teammate Authentication (Simple, DB-Free)
> - Protect the dashboard and all `/api/tickets/*` routes with a lightweight **HTTP-only signed cookie session** (`/api/auth/login`, `/api/auth/logout`, `/api/auth/me`).
> - Read the 4–5 teammates from an env var `TEAM_USERS_JSON` (e.g., `[{"name":"Mayank","email":"...","pin":"1234"}]`) plus `AUTH_SECRET` for signing session cookies.
> - Every action (`Assign`, `Status` change, `Resolve & Send Email`) must attribute the logged-in teammate automatically.
>
> ### 3. Next.js API Routes
> 1. **`GET /api/tickets`**:
>    - Reads `Form Responses 1!A1:P` from Google Sheets.
>    - Ensures headers `J1:P1` exist; if any submitted form row has a `Timestamp` but no `Ticket ID` / `Status`, automatically assigns a sequential `Ticket ID` (`TBI-Q-0001`, etc.) and sets `Status = Open` in the Sheet.
>    - Supports query filters (`status`, `category`, `domain`, `assignedTo`, `search`) and returns tickets + summary counts (`total`, `open`, `inProgress`, `resolved`, plus per-teammate resolution counts).
> 2. **`PATCH /api/tickets/[rowNumber]`**:
>    - Updates `Assigned To` and/or `Status` for that row in Google Sheets.
> 3. **`POST /api/tickets/[rowNumber]/resolve`**:
>    - Accepts `{ resolutionMessage, markResolved }`.
>    - Sends a branded HTML email to the intern's `Email Address` (Col `B`) via:
>      - **URL:** `https://www.tbigeu.tech/api/email/external-send` (use `www.` directly to avoid `308` redirect turning `POST` into `GET`)
>      - **Method:** `POST`
>      - **Headers:** `Authorization: Bearer ${process.env.EMAIL_API_TOKEN}`, `Content-Type: application/json`
>      - **Body:** `{ to, subject, content, content_type: "html" }`
>      - **Subject:** `Re: [${ticketId}] ${queryCategory} | TBI-GEU Winter Internship 2026`
>    - HTML email should use TBI-GEU branding (header image `https://res.cloudinary.com/digsj1zos/image/upload/v1795331167/Email_Header_2x.png`, primary `#3A57A8`, accent `#DDE02A`, contact `interntbi@geu.ac.in`), quote the intern's original query, and display the teammate's resolution clearly.
>    - Updates `M` (`Resolution Message`), `N` (`Resolved By` = logged-in teammate), `O` (`Resolved At`), `P` (`Email Status`), and sets `L` (`Status`) to `Resolved`.
>
> ### 4. Dashboard UI
> - **Login screen** (Teammate selector/email + PIN).
> - **Overview KPIs:** Total Queries, Open, In Progress, Resolved, plus a **Team Leaderboard / Audit** strip showing how many queries each teammate has resolved.
> - **Filterable Ticket Table:** Filter by Status, Query Category, Domain, Assigned To, or search by Intern ID / Name / Email.
> - **Ticket Detail & Resolution Drawer/Modal:**
>   - Shows full intern details (Name, Verified Email, Intern ID, WhatsApp Phone, Domain, Category, Query text, Supporting Link).
>   - Dropdown to assign teammate / change status.
>   - Textarea to write resolution + **"Send Email & Mark Resolved"** button with confirmation and loading/error state.
>   - For already-resolved tickets, displays `Resolved By`, `Resolved At`, `Email Status`, and the exact `Resolution Message` sent.
> - **Auto-refresh / Manual Refresh button** to pull newly submitted Google Form rows.
>
> ### 5. Deliverables & Guided Setup
> - Complete Next.js project with `.env.example` and `README.md` with exact Vercel environment variable setup instructions.
> - Verify TypeScript (`npm run build`) passes cleanly before finishing.
> - **After building the app, guide the user step by step** through the Google Cloud Console & Google Sheets setup so they can connect everything:
>   1. Link the Queries Google Form (`1NCHDKnPZCfbQYTATWtnO2y2srMr1ZTBZRD-VRed2nNQ`) to a new Google Sheet (**Responses → Link to Sheets**) and copy the Spreadsheet ID.
>   2. In their existing **Google Cloud Console** project (**Automation**), enable **Google Sheets API** (**APIs & Services → Library**).
>   3. Go to **IAM & Admin → Service Accounts → Create Service Account**, create a **JSON key** (**Keys → Add Key → Create new key → JSON**), and explain where to put `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `GOOGLE_PRIVATE_KEY` in `.env.local` and Vercel (noting `\n` handling for private keys in Vercel env vars).
>   4. Open the linked Google Sheet → **Share** → add the Service Account's `client_email` as **Editor**.
>   5. Configure `TEAM_USERS_JSON`, `AUTH_SECRET`, and `EMAIL_API_TOKEN` in `.env.local` and Vercel, then run a quick local/live test.

---

## What You Need to Bring to the Next Agent

Before handing this prompt to the new agent, gather these **4 things**:

1. **Linked Google Sheet ID:**
   - Open your Queries Form ([Edit URL](https://docs.google.com/forms/d/1NCHDKnPZCfbQYTATWtnO2y2srMr1ZTBZRD-VRed2nNQ/edit)) → **Responses** tab → **Link to Sheets** → **Create a new spreadsheet**.
   - Copy the **Spreadsheet ID** from the Sheet URL (`/d/<SPREADSHEET_ID>/edit`).

2. **Google Service Account (for Sheets read/write):**
   - In [Google Cloud Console](https://console.cloud.google.com/), enable **Google Sheets API**.
   - Go to **IAM & Admin → Service Accounts → Create Service Account** → create a JSON key and download it.
   - Open your linked Google Sheet → **Share** → add the Service Account's `client_email` as **Editor**.

3. **Your 4–5 Teammates' Details:**
   - Their **Names**, **Emails**, and a **PIN/passcode** for each (for `TEAM_USERS_JSON`).

4. **Your `APPS_SCRIPT_EMAIL_TOKEN`:**
   - So the Next.js API route can authenticate with `https://www.tbigeu.tech/api/email/external-send`.
