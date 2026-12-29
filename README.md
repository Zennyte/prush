# Prush Grill & Bar

Standalone restaurant site: public site (Albanian, English, German), menu, live table booking, owner panel, email and WhatsApp alerts.
Next.js 16, Postgres (Neon), hosted on Vercel.

## Put it online
1. **Database.** Create a Neon project. Nothing to run by hand: the first deploy creates the tables and starting data (`scripts/migrate.mjs`). To change the database later, add `db/migrations/002_….sql`; it runs once on the next deploy.
2. **Hosting.** Import this repository in Vercel. Add `NEON_DATABASE_URL` (below).
3. **Environment variables** in Vercel (Production):

| Name | What it is |
|---|---|
| `NEON_DATABASE_URL` | Neon connection string with "Connection pooling" on. `POSTGRES_URL` or `DATABASE_URL` (Supabase) still work without it; with both, the first build copies everything from the old database, checks it, and uses Neon from then on |
| `SETUP_CODE` | Any long phrase you invent. Needed once, to create the owner account |
| `CRON_SECRET` | Another long random phrase. Protects the morning job |
| `SITE_URL` | The real address, e.g. `https://prush.example` (used in email links) |
| `SMTP_USER`, `SMTP_PASS` | Gmail address and its 16-character **app password** (Google account, 2-Step Verification, App passwords). Other mail servers: also `SMTP_HOST`, `SMTP_PORT` |
| `SESSION_SECRET` | Optional. Without it the login key is derived from the database address |

4. Redeploy, open `/admin/setup`, enter the setup code, create the owner account.
5. In **Cilësimet** press "Dërgo email prove", fill in the restaurant's phone, WhatsApp and address, and switch on "Faqja është e hapur për klientë". Until then the site shows a demo note and is hidden from Google.

Instead of SMTP, `RESEND_API_KEY` + `MAIL_FROM` also work.

## WhatsApp alerts (optional)
Uses Meta's official WhatsApp Cloud API: a Meta developer app, a sending number that is not in use in the WhatsApp app, and one approved template.
Set `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_ID`. Meta charges per delivered message.
Template: name `booking_alert`, category Utility, language Albanian (`sq`), body:

> Prush: {{1}}. Kodi {{2}}. Koha: {{3}}, {{4}}. Klienti: {{5}}. Tavolina: {{6}}. Hapeni panelin për detajet.

Other name or language: `WHATSAPP_TEMPLATE`, `WHATSAPP_TEMPLATE_LANG`. API version: `WHATSAPP_API_VERSION`.
Without any of this, every booking in the panel and in the alert email has a button that opens WhatsApp with the message already written.

## How it behaves
- **Double booking is impossible**: the database itself refuses two overlapping bookings of one table (`no_double_table`).
- **Tables** are given out automatically: the smallest free table that fits (up to 3 seats more than the party). Rules, hours, holidays and tables are in the panel under "Tavolinat dhe orari"; logic in `src/lib/tables.ts`.
- **Bookings are confirmed at once.** Closing time, last seating, notice and party limits are checked again on the server.
- **Alerts** are saved in the same step as the booking (`outbox`), then sent. If sending fails it is retried after 1, 5, 15, 60 minutes and so on, whenever someone books or opens the panel, and every morning. Messages older than 3 days are given up and shown as failed.
- **Morning job** (`/api/cron`, 05:00 UTC): sends what is waiting, reminds guests who come today, emails the owner the day's list, tidies up.
- **Roles**: owner = everything, staff = bookings, guests, and marking dishes sold out.

## Work on it locally
`npm install`, `npm run db:local` (real Postgres on port 5434), then `SETUP_CODE=x npm run dev`.
`tests/e2e.py` is the full browser test (local database only, needs a fake mail server; see the top of the file).

Photos: Unsplash, see `public/img/CREDITS.md`. Replace the dishes in the panel (Menuja) and the room photos in `public/img`.
