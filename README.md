# SmallCRM

<img src="web/public/logo.svg" alt="SmallCRM logo" width="64">

**The simple CRM for teams of 3 to 25.**
*3 se 25 logo ki team ke liye simple CRM.*

SmallCRM starts simple enough for a 3-person business and stays simple as the
team grows to 25. No enterprise setup, no training manual, and it works on a
phone. Contacts, deals, follow-ups, GST invoices and customer feedback live in
one place, with optional AI helpers that write drafts for you to send.

![SmallCRM home screen with the morning brief, totals, follow-ups due and deals by stage](docs/screenshots/home.png)

## Contents

- [Screenshots](#screenshots)
- [Quick start with Docker](#quick-start-with-docker)
- [Run without Docker](#run-without-docker)
- [Your first five minutes](#your-first-five-minutes)
- [Turn on the AI agents (optional)](#turn-on-the-ai-agents-optional)
- [Settings you can change](#settings-you-can-change)
- [If something goes wrong](#if-something-goes-wrong)
- [Which problems it solves](#which-problems-it-solves)
- [Features](#features)
- [Stack](#stack)
- [Database and indexing](#database-and-indexing)
- [Tests](#tests)
- [Deploying](#deploying)
- [Roadmap](#roadmap)
- [License](#license)

## Screenshots

All screenshots use made-up sample data.

| | |
|---|---|
| **Deals pipeline** with AI advice on a deal<br>![Deals pipeline board with an advice slip](docs/screenshots/pipeline.png) | **Contacts** with search, CSV import and WhatsApp<br>![Contacts list as cards](docs/screenshots/contacts.png) |
| **Contact page** with summary and activity<br>![A contact with an AI summary and activity timeline](docs/screenshots/contact.png) | **Follow-ups** with a drafted WhatsApp and email<br>![Follow-ups list with a drafted message](docs/screenshots/follow-ups.png) |
| **Invoices** with unpaid total<br>![Invoice list with paid and unpaid stamps](docs/screenshots/invoices.png) | **GST invoice**, ready to print or save as PDF<br>![A printable GST invoice](docs/screenshots/invoice.png) |
| **Customer feedback** with a drafted reply<br>![Feedback counts and a drafted reply](docs/screenshots/feedback.png) | **AI agents**: ask about your business<br>![AI agents page answering a question](docs/screenshots/ai-agents.png) |

**Log in**

![Log in page](docs/screenshots/login.png)

**On a phone**

<p>
  <img src="docs/screenshots/mobile-home.png" alt="Home screen on a phone" width="260">
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-feedback-form.png" alt="The public feedback form customers see on a phone" width="260">
</p>

The second phone screen is the public feedback form your customers see.

## Quick start with Docker

This is the easiest way. It starts the website, the API and a MySQL database
together.

**You need:** [Docker Desktop](https://www.docker.com/products/docker-desktop/)
(or Docker Engine with Compose) and [Git](https://git-scm.com/downloads).

1. Get the code.

   ```bash
   git clone https://github.com/Rajdatt/SmallCRM.git
   cd SmallCRM
   ```

2. Create your settings file.

   macOS / Linux:

   ```bash
   cp .env.example .env
   ```

   Windows (PowerShell):

   ```powershell
   Copy-Item .env.example .env
   ```

   For a quick try on your own computer you can leave `.env` as it is. Before
   you put real data in, open `.env` and change `JWT_SECRET`,
   `MYSQL_ROOT_PASSWORD` and `MYSQL_PASSWORD` to long random values.

3. Start everything.

   ```bash
   docker compose up --build
   ```

   The first run takes a few minutes: it downloads and builds everything,
   then MySQL creates its database, which alone can take several minutes on a
   slower computer. It is ready when the log shows
   `Uvicorn running on http://0.0.0.0:8000`.

4. Open <http://localhost:3000> and choose **Create your workspace**. There is
   no default account; the first person to sign up becomes the owner.

To stop, press `Ctrl+C`. To start again later, run `docker compose up`. Your
data stays in Docker volumes (`mysql-data` for the database, `api-data` for
uploaded logos) until you remove them.

## Run without Docker

Use this if you want to change the code. It uses a local SQLite file, so there
is no database to install.

**You need:** [Python](https://www.python.org/downloads/) 3.10 or newer,
[Node.js](https://nodejs.org/) 18.18 or newer, and Git.

1. Get the code.

   ```bash
   git clone https://github.com/Rajdatt/SmallCRM.git
   cd SmallCRM
   ```

2. Start the API in one terminal.

   macOS / Linux:

   ```bash
   cd api
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```

   Windows (PowerShell):

   ```powershell
   cd api
   py -m venv .venv
   .venv\Scripts\python -m pip install -r requirements.txt
   .venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
   ```

   Check it: <http://localhost:8000/health> should show `{"ok":true,"app":"SmallCRM"}`.

3. Start the website in a second terminal.

   ```bash
   cd web
   npm install
   npm run dev
   ```

4. Open <http://localhost:3000> and choose **Create your workspace**.

Good to know when running this way:

- The API does not read the `.env` file. It uses sensible defaults, and you
  change a setting by setting an environment variable in the terminal before
  you start it (see [Settings you can change](#settings-you-can-change)).
- Data is saved in `api/smallcrm.db`. Delete that file to start fresh.
- Use `localhost` in the address bar, not `127.0.0.1`. The API only accepts
  requests from `http://localhost:3000` unless you change `CORS_ORIGINS`.

## Your first five minutes

1. **Create your workspace.** Sign up with your name, email, a password and
   your business name.
2. **Add your business details.** In **Settings**, upload your logo and fill
   in address, phone and GSTIN. They print on every invoice.
3. **Bring in your contacts.** In **Contacts**, add one by hand, or choose
   **Import CSV**. Save your Excel sheet as CSV first; columns like Name,
   Mobile and Company are matched automatically.
4. **Add a deal.** In **Deals**, choose **Add deal**, then move it across the
   stages as it progresses: New, Talking, Quote sent, Won or Lost.
5. **Set a follow-up.** In **Follow-ups**, write what to do, pick a due date
   and assign it. Overdue ones show on Home.
6. **Raise an invoice.** In **Invoices**, choose **New invoice**, add items and
   GST %, then **View or print** to save it as a PDF.
7. **Invite your team.** In **Settings**, invite teammates by email. They sign
   up with that same email and join your workspace automatically.
8. **Collect feedback.** In **Feedback**, copy your link and share it on
   WhatsApp or print it on your bill. Customers tap one face, no login needed.

## Turn on the AI agents (optional)

Everything works without AI. With a key set, the yellow pencil buttons write
drafts for you. Nothing is ever sent or changed by the AI; you copy the draft
and send it yourself.

1. Create an API key at <https://console.anthropic.com/>. Usage is billed to
   your Anthropic account.
2. Give the key to the API.

   **Docker:** add it to `.env`, then restart.

   ```bash
   ANTHROPIC_API_KEY=your-key-here
   ```

   ```bash
   docker compose up -d
   ```

   **Without Docker:** set it in the API terminal before starting the API.

   macOS / Linux:

   ```bash
   export ANTHROPIC_API_KEY=your-key-here
   ```

   Windows (PowerShell):

   ```powershell
   $env:ANTHROPIC_API_KEY = "your-key-here"
   ```

3. Open **AI agents** in the app. If the "AI is switched off" notice is gone,
   it is working.

| Agent | What it drafts | Where to use it |
|---|---|---|
| CRM Copilot | Answers questions about your contacts, deals, follow-ups, invoices and feedback | AI agents |
| Pipeline Analyst | Bottlenecks, deals stuck for 7 days or more, money at risk | AI agents |
| Morning Brief | A short daily note: follow-ups, stuck deals, unpaid amount, yesterday's feedback | Home |
| Follow-up Drafter | WhatsApp and email follow-ups, in English or Hinglish to match your notes | Follow-ups, contact page |
| Lead Summariser | A 2 to 3 line summary and next step for a contact | Contact page |
| Deal Coach | Risk level, next step and a nudge message for a deal | Deals |
| Payment Collector | Polite reminders for unpaid invoices | Invoices |
| Feedback Responder | A reply to a customer's feedback, plus a suggested action | Feedback |

Each workspace is limited to 60 AI calls an hour. Owners and admins see the
monthly count in **Settings**. The model defaults to `claude-haiku-4-5`; set
`AI_MODEL` to use a different one. Agents can only read data from your own
workspace.

## Settings you can change

With Docker, put these in `.env`. Without Docker, set them as environment
variables before starting the API.

| Setting | Default | What it does |
|---|---|---|
| `JWT_SECRET` | a development-only value | Signs login sessions. Set a long random value for real use. |
| `DATABASE_URL` | local SQLite file | Database connection. Docker sets this to its own MySQL for you. |
| `CORS_ORIGINS` | `http://localhost:3000` | Website addresses allowed to call the API, comma separated. |
| `APP_URL` | `http://localhost:3000` | Website address used in email links. |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | API address the browser calls. Read when the website is built. |
| `DB_WAIT_SECONDS` | `60` (Docker: `1800`) | How long the API waits for the database when it starts. |
| `UPLOAD_DIR` | `api/data/uploads` | Where uploaded logos are stored. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | empty | Email sending. Left empty, emails are printed in the API log instead. |
| `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD` | placeholders | Docker's MySQL credentials. |
| `ANTHROPIC_API_KEY` | empty | Turns on the AI agents. |
| `AI_MODEL` | `claude-haiku-4-5` | Which Claude model the agents use. |

## If something goes wrong

- **"Something went wrong" on every page, or sign-up does nothing.** The
  website cannot reach the API. Check <http://localhost:8000/health> opens. If
  it does, make sure you opened the site at `http://localhost:3000` exactly.
- **The log keeps saying "waiting for the database to start".** MySQL is
  creating its database, which happens only on the first start and can take
  many minutes on a slow disk. The website opens before that, but sign-up
  works only once the log shows `Uvicorn running`. The API waits up to 30
  minutes; raise `DB_WAIT_SECONDS` in `.env` if you need longer.
- **I forgot my password and no email arrived.** Without SMTP settings, emails
  are printed, not sent. Look in the API terminal, or run
  `docker compose logs api`, and open the reset link shown there. The same
  applies to team invite emails.
- **Port 3000 or 8000 is already in use.** Stop the other program, or change
  the left-hand number in the `ports` lines of `docker-compose.yml`. If you
  move the API port, update `NEXT_PUBLIC_API_URL` and rebuild with
  `docker compose up --build`.
- **The API stops with "The database refused the login".** This happens when
  you change the MySQL passwords in `.env` after the first start, because
  MySQL only reads them once. Put the old ones back, or start over with the
  new ones by running `docker compose down -v`. That deletes the database and
  uploaded logos.
- **I changed `NEXT_PUBLIC_API_URL` and nothing happened.** It is built into
  the website, so rebuild: `docker compose up --build`.
- **AI buttons say AI is switched off.** The API did not get the key. With
  Docker, check `.env` and restart. Without Docker, set the variable in the
  same terminal that starts the API.
- **AI says the limit is reached.** A workspace gets 60 AI calls an hour. Try
  again later.

## Which problems it solves

Built from Razorpay's [Fix My Itch](https://razorpay.com/m/fix-my-itch/) problem library:

1. **"Why are CRM systems too complex for 3-person businesses?"**
   Dead-simple CRM: sign up, add contacts, move deals, done. Zero setup.
2. **"How can data flow seamlessly between Excel, CRM, and invoicing systems?"**
   Import contacts from a CSV (save your Excel sheet as CSV; columns like
   Name / Mobile / Company are matched automatically), export contacts and
   deals back to CSV, and turn a won deal into a GST invoice in one click.
3. **"Is there a way for businesses to collect quick customer feedback beyond surveys?"**
   Every workspace gets a public feedback link (`/f/<your-business>`).
   Customers tap 😀 / 😐 / 😞 and optionally leave a comment. Results show
   up in your dashboard. Share it on WhatsApp or print it on your bill.

## Features

- **Team workspaces (3 to 25 people).** The owner invites teammates by email;
  they get an invite email, sign up with that email and join automatically.
  Roles: owner / admin / member. Owner and admins can invite, remove and
  change roles.
- **Email built in.** Welcome email on signup, invite emails, and
  forgot-password reset links (1-hour, single-use tokens). Set the `SMTP_*`
  settings to send for real; without them, emails print to the API console
  so local development needs no mail server.
- **Contacts.** Name, phone, email, company, tags, source, notes, assignee.
  Search by name/phone/company, WhatsApp click-to-chat, activity timeline
  (notes and call logs, recorded with who did them).
- **Deals pipeline.** New → Talking → Quote sent → Won / Lost, with ₹ values,
  expected close dates, assignees and per-stage totals.
- **Follow-ups.** Tasks with due dates, linked contacts/deals, assignees,
  overdue highlighting, and a due list on Home.
- **Assignment everywhere.** Contacts, deals and tasks can be assigned to a
  teammate; lists filter by assignee (including "Mine"). Home shows my
  follow-ups plus a team summary.
- **Excel/CSV flow.** Tolerant-header CSV import, contacts and deals export.
- **Invoices.** From a won deal or standalone, line items, GST %, unpaid/paid
  status, print-friendly page (browser print → PDF).
- **Your own branding.** Upload your company logo (PNG/JPG/WebP/SVG, under
  2 MB) and set your business address, phone and GSTIN in Settings. Your logo
  and details print on every invoice and show on your feedback page, so
  customers see your company, not SmallCRM.
- **Customer feedback.** Public one-tap emoji link, counts and comments in
  the app.
- **Home.** Follow-ups due, overdue count, open deal value, won this month,
  unpaid invoice total, recent feedback.
- **AI agents (optional).** Eight helpers that draft and never send. See
  [Turn on the AI agents](#turn-on-the-ai-agents-optional).

## Stack

- **Backend:** Python + FastAPI + SQLAlchemy + **MySQL 8** (PyMySQL) in
  production, JWT auth. SQLite is only a fallback for quick local dev/tests
  when `DATABASE_URL` is unset.
- **Frontend:** Next.js (App Router) + React + Tailwind CSS, mobile-first.

Uploaded company logos live in the `api-data` volume under Docker
(`UPLOAD_DIR=/data/uploads`); locally they default to `api/data/uploads`.

Schema changes go through Alembic migrations (`api/alembic/`):

```bash
cd api
alembic upgrade head   # uses DATABASE_URL; initial migration = all tables + indexes
```

The API also runs `create_all` on startup, so a fresh database works even
before the first migration; use Alembic for every schema change after that.

## Database and indexing

Production database: **MySQL 8** via
`DATABASE_URL=mysql+pymysql://user:password@host:3306/smallcrm`.
Without `DATABASE_URL`, the API falls back to a local SQLite file, for quick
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
email + forgot-password (welcome/invite capture, identical response for
known/unknown emails, reset flow, single-use and expired token rejection),
the AI agents (with a fake model, so no key is needed), and database indexing
(metadata assertions + MySQL DDL compilation).

## Deploying

### A small VPS

1. Clone the repo on the VPS, copy `.env.example` to `.env`, set a strong
   `JWT_SECRET` and real `MYSQL_*` passwords.
2. Set `NEXT_PUBLIC_API_URL` to your public API URL (the browser calls it
   directly), `CORS_ORIGINS` to your web origin, and `APP_URL` to the same
   web origin (used for links in emails). For real email, fill in
   `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM`
   (any SMTP provider; port 587 uses STARTTLS). Then
   `docker compose up -d --build`.
3. Put Caddy or Nginx in front for HTTPS (e.g. `crm.yourdomain.com` → web
   :3000, `api.yourdomain.com` → api :8000).
4. MySQL data lives in the `mysql-data` volume and logos in `api-data`.
   Back up both regularly (e.g. `mysqldump` on a cron).

### Render (Blueprint, free tier)

This repo includes [render.yaml](render.yaml) to deploy both `smallcrm-api` and `smallcrm-web` together:

1. Push this repo to GitHub.
2. In Render Dashboard, click **New → Blueprint** and select your repo.
3. Render creates both services and generates `JWT_SECRET` automatically.
4. For persistent data beyond Render's free ephemeral filesystem, attach a free/low-cost MySQL database (e.g., Aiven/TiDB Cloud/Railway) as `DATABASE_URL` on `smallcrm-api`.
5. For AI agents, add `ANTHROPIC_API_KEY` to the `smallcrm-api` environment.

### Fly.io (persistent SQLite volume, scale-to-zero)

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

### Railway

1. Create a Railway project and add **MySQL** + two services from your GitHub repo: root `/api` and root `/web`.
2. On `/api`, set `DATABASE_URL` to `${{MySQL.MYSQL_URL}}` (with `mysql+pymysql://`), `JWT_SECRET`, `CORS_ORIGINS`, `APP_URL`, and `UPLOAD_DIR=/data/uploads` (with a volume mounted at `/data`).
3. On `/web`, set `NEXT_PUBLIC_API_URL` to your `/api` public URL.

### A spare PC with Cloudflare Tunnel (₹0 server cost)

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

MIT. See [LICENSE](LICENSE).
