# IGNITE 2027 — CIE Startup Day Registration & Management Platform

A production-ready, full-stack Next.js App Router platform for the **Centre for Innovation and Entrepreneurship (CIE)** featuring a public student registration experience (with a React Three Fiber 3D hero, multi-step team registration, email verification, unique QR registration IDs, and downloadable PDF passes) and a completely separate, protected Admin Portal (live analytics, search/filter, QR verification, Excel `.xlsx` export, and editable event settings).

## Tech Stack

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, Framer Motion, React Three Fiber
- **Backend:** Next.js Server API Routes, Zod validation, sliding-window rate limiting
- **Database & Auth:** Supabase PostgreSQL with Row Level Security (RLS) & Supabase Auth
- **Email:** Resend (verification OTP/link, confirmation with QR PNG attachment, cancellation)
- **QR & PDF Passes:** `qrcode` (signed opaque token, zero PII in QR payload) + `jsPDF`
- **Excel Export:** `exceljs` (2 formatted worksheets: `Team Registrations` & `Team Members`)
- **Charts:** Recharts

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your credentials:
   - `NEXT_PUBLIC_APP_URL`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only — never expose to client)
   - `RESEND_API_KEY` (server-side only)
   - `EMAIL_FROM`
   - `QR_SIGNING_SECRET` (32+ random characters)

3. **Run the Supabase migration:**
   Execute [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql) in your Supabase SQL Editor. This creates:
   - `events`, `admins`, `teams`, `team_members`, `email_verifications`, `registration_passes`, `email_logs`, `audit_logs`
   - Atomic `confirm_team_registration()` PostgreSQL function (race-condition safe `IGN-2027-0001` ID generation)
   - Full Row Level Security (RLS) policies
   - Default seeded `IGNITE 2027` event configuration

4. **Create the initial Administrator account (no public admin signup):**
   - Create a user in **Supabase Dashboard → Authentication → Users**.
   - Insert their user UUID into `public.admins`:
     ```sql
     insert into public.admins (id, email, full_name, role, is_active)
     values ('<AUTH_USER_UUID>', 'admin@yourdomain.in', 'CIE Coordinator', 'super_admin', true);
     ```

5. **Run locally:**
   ```bash
   npm run dev
   ```

## Routes Overview

### Public Student Portal
- `/` — Event homepage with 3D hero, tracks, process, and CTAs
- `/register` — 4-step team registration form with configurable min/max team size
- `/verify` — Email verification via 6-digit OTP or magic link + rate-limited resend
- `/registration/[id]` — Confirmation summary, QR code, and downloadable PDF pass
- `/contact`, `/privacy`, `/terms` — Event support and legal pages

### Protected Admin Portal
- `/admin/login` — Separate administrator sign-in (no public signup)
- `/admin` — Live analytics, registrations table, team inspector, QR pass links, Excel export, and editable event settings
- `/verify-pass/[token]` — Authorized organizer QR scan verification page

## API Endpoints

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/teams/register` | Public (rate-limited) | Create pending registration & send verification email |
| `POST` | `/api/email/send-verification` | Public (rate-limited) | Resend verification OTP & link |
| `POST` | `/api/email/verify` | Public (rate-limited) | Verify OTP/token, assign ID, issue QR pass, send confirmation |
| `GET` | `/api/registration/[id]` | Token or Admin | Fetch registration details & QR data URL |
| `GET` | `/api/qr/[id]` | Admin only | Resolve scanned QR pass token & log audit event |
| `GET` | `/api/admin/analytics` | Admin only | Live dashboard counts & breakdowns |
| `GET` / `PATCH` | `/api/admin/teams` | Admin only | Search/filter teams, cancel team, or regenerate QR pass |
| `GET` | `/api/admin/export` | Admin only | Download formatted `.xlsx` workbook (2 sheets) |
| `POST` | `/api/admin/resend-email` | Admin only | Resend confirmation email with QR PNG attachment |
| `GET` / `PUT` | `/api/admin/settings` | Admin only | Read/update editable event configuration |

## Testing Checklist

- [ ] Complete team registration with valid leader and members
- [ ] Verify invalid email / malformed phone rejection
- [ ] Verify duplicate leader email & duplicate member email rejection
- [ ] Verify configurable min/max team size enforcement
- [ ] Verify expired / reused OTP or verification link rejection
- [ ] Verify successful confirmation assigns `IGN-2027-0001` & generates QR pass
- [ ] Verify confirmation email delivery via Resend (and failure keeps team confirmed)
- [ ] Verify unauthorized access to `/admin` and `/api/admin/*` returns redirect / `401`
- [ ] Verify admin login, search/filter, cancel team (revokes QR pass), and Excel `.xlsx` export
- [ ] Verify QR scan at `/verify-pass/[token]` requires admin session
- [ ] Verify mobile responsiveness across all public & admin views
