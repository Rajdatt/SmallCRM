# SmallCRM

**The simple CRM for teams of 3 to 25.**
*3 se 25 logo ki team ke liye simple CRM.*

![SmallCRM logo](web/public/logo.svg)

SmallCRM starts simple enough for a 3-person business and stays simple as the
team grows to 25 — no enterprise setup, no training manual, mobile-first.
(Repo name: `SmallCRM`.)

## Which problems it solves

Built from Razorpay's [Fix My Itch](https://razorpay.com/m/fix-my-itch/) problem library:

1. **"Why are CRM systems too complex for 3-person businesses?"**
   Dead-simple CRM: sign up, add contacts, move deals, done. Zero setup.
2. **"How can data flow seamlessly between Excel, CRM, and invoicing systems?"**
   Import contacts from a CSV (save your Excel sheet as CSV — columns like
   Name / Mobile / Company are matched automatically), export contacts and
   deals back to CSV, and turn a won deal into a GST invoice in one click.
3. **"Is there a way for businesses to collect quick customer feedback beyond surveys?"**
   Every workspace gets a public feedback link (`/f/<your-business>`).
   Customers tap 😀 / 😐 / 😞 and optionally leave a comment — results show
   up in your dashboard. Share it on WhatsApp or print it on your bill.

## Features

- **Team workspaces (3–25 people)** — owner invites teammates by email; they
  get an invite email, sign up with that email and join automatically. Roles:
  owner / admin / member. Owner and admins can invite, remove and change roles.
- **Email built in** — welcome email on signup, invite emails, and
  forgot-password reset links (1-hour, single-use tokens). Set the `SMTP_*`
  env vars to send for real; without them, emails print to the API console
  so local development needs no mail server.
- **Contacts** — name, phone, email, company, tags, source, notes, assignee.
  Search by name/phone/company, WhatsApp click-to-chat, activity timeline
  (notes + call logs, recorded with who did them).
- **Deals pipeline** — New → Talking → Quote sent → Won / Lost, with ₹ values,
  expected close dates, assignees and per-stage totals.
- **Follow-ups** — tasks with due dates, linked contacts/deals, assignees,
  overdue highlighting, "today" list on the dashboard.
- **Assignment everywhere** — contacts, deals and tasks can be assigned to a
  teammate; lists filter by assignee (including "Mine"). Dashboard shows my
  follow-ups plus a team summary.
- **Excel/CSV flow** — tolerant-header CSV import, contacts + deals export.
- **Invoices** — from a won deal or standalone, line items, GST %, unpaid/paid
  status, print-friendly page (browser print → PDF).
- **Your own branding** — upload your company logo (PNG/JPG/WebP/SVG, under
  2 MB) and set your business address, phone and GSTIN in Settings →
  Business profile. Your logo and details print on every invoice and show on
  your feedback page — customers see your company, not SmallCRM.
- **Customer feedback** — public one-tap emoji link, counts + comments in the
  dashboard.
- **Dashboard** — today's follow-ups, overdue count, pipeline value, won this
  month, unpaid invoice total, recent feedback.
- **AI agents (optional)** — ✨ buttons that draft, never send: follow-up
  messages (WhatsApp + email) from the Follow-ups and contact pages, a 2-3
  line lead summary on each contact, payment reminders on unpaid invoices,
  and a morning brief on the dashboard. Drafts match the contact's language
  (Hinglish notes → Hinglish draft). Set `ANTHROPIC_API_KEY` (and optionally
  `AI_MODEL`, default `claude-haiku-4-5`) in the server `.env` to switch them
  on; without a key the buttons say "AI not configured" and everything else
  works as before. Usage per workspace is capped at 60 calls/hour and logged
  in the `ai_usage` table; owners/admins see monthly totals in Settings.

## Stack

- **Backend:** Python + FastAPI + SQLAlchemy + **MySQL 8** (PyMySQL) in
  production, JWT auth. SQLite is only a fallback for quick local dev/tests
  when `DATABASE_URL` is unset.
- **Frontend:** Next.js (App Router) + React + Tailwind CSS, mobile-first.

## Run locally

Backend (terminal 1):

```bash
cd api
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend (terminal 2):

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000 and create your workspace.

## Run with Docker

```bash
docker compose up --build
```

Web on http://localhost:3000, API on http://localhost:8000, MySQL 8 as the
database (named volume `mysql-data`, healthcheck-gated startup — the API
also retries until MySQL accepts connections). Uploaded company logos live
in the `api-data` volume (`UPLOAD_DIR=/data/uploads`); locally they default
to `api/data/uploads`. Set real `MYSQL_*` passwords in `.env` before
deploying — the defaults are placeholders.

Schema changes go through Alembic migrations (`api/alembic/`):

```bash
cd api
alembic upgrade head   # uses DATABASE_URL; initial migration = all tables + indexes
```

The API also runs `create_all` on startup, so a fresh database works even
before the first migration; use Alembic for every schema change after that.

## Database & indexing

Production database: **MySQL 8** via
`DATABASE_URL=mysql+pymysql://user:password@host:3306/smallcrm`.
Without `DATABASE_URL`, the API falls back to a local SQLite file — quick
dev and tests only.

Indexes are defined in the models and locked in by `tests/test_indexes.py`:

| Index | Serves |
|---|---|
| `users.email` (unique) | login, signup duplicate check |
| `workspaces.slug` (unique) | public feedback link lookup |
| `password_reset_tokens.token_hash` (unique) | reset-token lookup |
| every foreign key (`workspace_id`, `contact_id`, `deal_id`, `assignee_id`, `created_by_id`, `user_id`, `invoice_id`) | joins + tenant scoping on every query |
| `contacts(workspace_id, name)`, `contacts(workspace_id, phone)` | contact list + search |
| `deals(workspace_id, stage)` | pipeline board + stage totals |
| `deals(workspace_id, assignee_id)` | "my deals" filter, team summary |
| `tasks(workspace_id, assignee_id, due_date)` | my follow-ups |
| `tasks(workspace_id, done, due_date)` | today/overdue list |
| `invoices(workspace_id, status)` | unpaid list + dashboard total |
| `feedback(workspace_id, created_at)` | feedback list, newest first |
| `activities(contact_id, created_at)` | contact timeline |
| `invites(workspace_id, email)` | invite duplicate check |
| `users(workspace_id)` | team member list (role lives on the user) |

## Tests

```bash
cd api
python -m pytest tests -q
```

Covers auth, invites/roles/member limit, contacts CRUD + search, deal stage
moves, invoice GST totals, CSV import/export, assignee filtering, the
public feedback flow, business-profile/logo branding (upload, serving,
type/size rejection, member permissions, logo on invoice + feedback data),
and email + forgot-password (welcome/invite capture, identical response for
known/unknown emails, reset flow, single-use and expired token rejection), and database indexing
(metadata assertions + MySQL DDL compilation).

## Deploy notes (small VPS)

1. Clone the repo on the VPS, copy `.env.example` to `.env`, set a strong
   `JWT_SECRET`.
2. Set `NEXT_PUBLIC_API_URL` to your public API URL (the browser calls it
   directly), `CORS_ORIGINS` to your web origin, and `APP_URL` to the same
   web origin (used for links in emails). For real email, fill in
   `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM`
   (any SMTP provider; port 587 uses STARTTLS). Then
   `docker compose up -d --build`.
3. Put Caddy or Nginx in front for HTTPS (e.g. `crm.yourdomain.com` → web
   :3000, `api.yourdomain.com` → api :8000).
4. MySQL data lives in the `mysql-data` volume and logos in `api-data` —
   back up both regularly (e.g. `mysqldump` on a cron).

## Low-budget / One-go deploy options

### 1. Render (Blueprint — zero-config free tier)
This repo includes [render.yaml](render.yaml) to deploy both `smallcrm-api` and `smallcrm-web` together:
1. Push this repo to GitHub.
2. In Render Dashboard, click **New → Blueprint** and select your repo.
3. Render creates both services and generates `JWT_SECRET` automatically.
4. For persistent data beyond Render's free ephemeral filesystem, attach a free/low-cost MySQL database (e.g., Aiven/TiDB Cloud/Railway) as `DATABASE_URL` on `smallcrm-api`.

### 2. Fly.io (persistent SQLite volume, scale-to-zero)
Configs are ready in [api/fly.toml](api/fly.toml) and [web/fly.toml](web/fly.toml):
```bash
# Deploy API (with persistent /data volume for SQLite + logos)
cd api
fly launch --copy-config --no-deploy
fly secrets set JWT_SECRET="$(openssl rand -hex 32)"
fly deploy

# Deploy Web (point NEXT_PUBLIC_API_URL to your API app URL)
cd ../web
fly launch --copy-config --no-deploy
fly deploy --build-arg NEXT_PUBLIC_API_URL="https://<your-api-app>.fly.dev"
```

### 3. Railway
1. Create a Railway project and add **MySQL** + two services from your GitHub repo: root `/api` and root `/web`.
2. On `/api`, set `DATABASE_URL` to `${{MySQL.MYSQL_URL}}` (with `mysql+pymysql://`), `JWT_SECRET`, `CORS_ORIGINS`, `APP_URL`, and `UPLOAD_DIR=/data/uploads` (with a volume mounted at `/data`).
3. On `/web`, set `NEXT_PUBLIC_API_URL` to your `/api` public URL.

### 4. Local PC + Cloudflare Tunnel (₹0 server cost)
Run the stack on any spare PC/laptop via Docker and expose it securely without a static IP:
```bash
docker compose up -d --build
cloudflared tunnel --url http://localhost:3000   # Web
cloudflared tunnel --url http://localhost:8000   # API (set NEXT_PUBLIC_API_URL + CORS_ORIGINS to tunnel URLs)
```

## Roadmap

- WhatsApp reminders for follow-ups and unpaid invoices
- Hindi UI
- Razorpay payment links on invoices
- Invoice payment reminders by email
- Recurring invoices, reports, and a mobile PWA install prompt

## License

MIT — see [LICENSE](LICENSE).
