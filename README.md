# TSM Nexus · 2027 Website Rebirth

The landing page, application API and admin dashboard for the 2027 Website Rebirth Programme.

- **Landing page:** a scroll-driven page with location-based pricing, before/after proof, testimonials, live cohort seats and an application form.
- **API:** Node.js and Express with SQLite. It stores applications, detects the visitor's market, serves page content and sends a webhook on each new application.
- **Admin dashboard (`/admin`):** shows pipeline KPIs and cohort seats. You can update each application's status, cohort and notes, and export CSV.

There's no build step and only one runtime dependency (`express`). The database uses Node's built-in `node:sqlite`.

---

## Quick start

Requires **Node.js 22.13 or newer**.

```bash
cp .env.example .env        # then set ADMIN_TOKEN (see below)
npm install
npm run dev                 # http://localhost:3000  ·  admin at /admin
```

Generate an admin token:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Run the tests:

```bash
npm test
```

---

## Project structure

```
tsm-nexus-rebirth/
├── server/
│   ├── index.js              # starts the HTTP server
│   ├── app.js                # Express app: security headers, routes, static files
│   ├── config.js             # reads environment variables
│   ├── db.js                 # SQLite schema + queries (node:sqlite)
│   ├── routes/
│   │   ├── public.js         # GET /api/content, POST /api/applications, GET /api/health
│   │   └── admin.js          # /api/admin/* (token protected)
│   └── lib/
│       ├── geo.js            # country → market from CDN headers
│       ├── validate.js       # form validation + honeypot
│       ├── rateLimit.js      # in-memory rate limiter
│       ├── notify.js         # webhook on new application
│       └── csv.js            # CSV export
├── public/
│   ├── index.html            # the landing page
│   ├── 404.html
│   ├── robots.txt
│   ├── assets/
│   │   ├── css/main.css
│   │   ├── data/content.json # ← all editable page data (prices, cases, testimonials, cohorts)
│   │   ├── img/              # favicon.svg, og.svg
│   │   └── js/
│   │       ├── app.js        # entry point
│   │       └── modules/
│   │           ├── flow.js       # opening "revenue stream" canvas
│   │           ├── scroll.js     # pinned intro, horizontal track, process spine, progress rail
│   │           ├── proof.js      # before/after case studies
│   │           ├── voices.js     # testimonials + marquee
│   │           ├── cohorts.js    # live seat grids
│   │           ├── market.js     # one price per visitor
│   │           ├── countdown.js
│   │           ├── form.js       # application form → API
│   │           ├── motion.js     # reveals, counters, cursor, magnetic buttons, anchors
│   │           ├── api.js
│   │           └── dom.js
│   └── admin/                # dashboard (index.html, admin.css, admin.js)
├── test/api.test.js
├── data/                     # SQLite database (created at runtime, git-ignored)
├── Dockerfile
├── docker-compose.yml
└── .env.example
```

---

## Editing content

All page data lives in **`public/assets/data/content.json`**. The server re-reads it whenever the file changes, so no restart is needed.

| Key | What it controls |
| --- | --- |
| `deadline` | Countdown and the cutoff for new applications (`CAMPAIGN_DEADLINE` in `.env` overrides it) |
| `pricing.IN` / `pricing.INTL` | Price, tax line and labels for each market |
| `cohorts` | Cohort IDs, capacity and date ranges |
| `cases` | Before/after case studies. `format` is one of `pct`, `pct0`, `sec`, `inr`, `usd`, `k`, `d2`; `max` sets the bar's full width |
| `testimonials` | The featured quote and the marquee cards |
| `exampleData` | While `true`, testimonial cards are labelled "Example" |

> **Before launch:** the case studies and testimonials are **example data**. Replace them with verified client results and quotes you have permission to publish. Then set `exampleData` to `false`, and remove the "Example figures" line in the proof section of `public/index.html`.

Section copy (headlines, FAQ, deliverables) is in `public/index.html`.

---

## How location-based pricing works

1. `GET /api/content` reads the visitor's country from your CDN's header: `cf-ipcountry` (Cloudflare), `x-vercel-ip-country`, `cloudfront-viewer-country`, `fastly-geo-country` or `x-country-code`.
2. India gets `IN` (₹49,999); every other country gets `INTL` ($999).
3. If no header is present (for example in local development), the browser uses its time zone: `Asia/Kolkata` means India.
4. A small link under the price lets a visitor switch. Each application records the market the visitor saw, the price, and the country if it was detected.

To use the header method in production, put the site behind Cloudflare (or another CDN that sends a country header) and set `TRUST_PROXY=true`.

---

## Admin workflow

Open `/admin` and sign in with `ADMIN_TOKEN`.

- **Statuses:** `new → qualified → call_booked → proposal_sent → paid → onboarded`, or `rejected`.
- **Marking an application `paid` requires a cohort.** The server refuses it if that cohort is already at capacity.
- **Paid and onboarded clients fill the seat grids** on the public page in real time. A full cohort is disabled in the form's cohort list.
- **Export CSV** downloads the current filtered list. Cells are escaped so spreadsheets can't run them as formulas.

Set `NOTIFY_WEBHOOK_URL` to send each new application to Slack, Discord, Make or Zapier. The JSON body includes `text`, `content` and the full `application`.

---

## API

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | – | Health check |
| GET | `/api/content` | – | Page content + `market`, `country`, live `availability` |
| POST | `/api/applications` | – | Submit an application (rate-limited: 8 per 10 minutes per IP) |
| GET | `/api/admin/stats` | Bearer | KPIs, status counts, sources, revenue, seat availability |
| GET | `/api/admin/applications` | Bearer | List, with `status`, `market`, `cohort`, `q`, `limit` filters |
| PATCH | `/api/admin/applications/:id` | Bearer | Update `status`, `cohort`, `notes` |
| GET | `/api/admin/applications.csv` | Bearer | CSV export (same filters) |

`POST /api/applications` body:

```json
{ "name": "", "email": "", "company": "", "website": "", "platform": "Shopify",
  "phone": "", "traffic": "10k – 50k", "goal": "", "market": "India", "cohortPref": "A",
  "utmSource": "", "utmMedium": "", "utmCampaign": "", "referrer": "" }
```

Responses:

| Status | Meaning |
| --- | --- |
| `201` | Created |
| `200` | Duplicate: same email and website within 24 hours |
| `422` | Validation error, with a `fields` map |
| `410` | Past the deadline |
| `429` | Rate limited |

UTM parameters on the landing page URL (`?utm_source=linkedin&utm_campaign=bde1`) are saved with each application. Use them to see which BDE or channel brings in paying clients.

---

## Deploying

**Docker**

```bash
docker compose up -d --build
```

The SQLite file is stored in the `tsm-data` volume.

**Render / Railway / Fly.io / a VPS**

- Start command: `npm start`
- Attach a persistent disk and point `DATABASE_PATH` at it.
- Set `NODE_ENV=production`, `ADMIN_TOKEN`, `TRUST_PROXY=true`, and optionally `NOTIFY_WEBHOOK_URL`.
- Put Cloudflare in front for HTTPS, caching and the `cf-ipcountry` header.

The rate limiter keeps its counts in memory. That's fine for a single instance; move it to Redis if you run several.

---

## Security notes

- Strict Content Security Policy: scripts load only from this site; fonts load from Google Fonts.
- Admin token is compared in constant time.
- Admin pages send `noindex`, and `robots.txt` disallows `/admin` and `/api`.
- Form spam is blocked by a honeypot field, a rate limit and a 32 KB body limit.
- Applicant IPs are stored only as a salted hash.

---

## Launch checklist

- [ ] Replace example cases and testimonials with verified, consented data, and set `exampleData: false`
- [ ] Confirm supported platforms in the FAQ and the scope lists in the pricing section
- [ ] Set a strong `ADMIN_TOKEN` and `IP_HASH_SALT`
- [ ] Deploy behind Cloudflare and set `TRUST_PROXY=true`
- [ ] Connect `NOTIFY_WEBHOOK_URL` to your sales channel
- [ ] Submit a test application and check it appears in `/admin` and in the webhook
- [ ] Replace `public/assets/img/og.svg` with a 1200×630 PNG (most social networks don't render SVG previews)
- [ ] Swap the redrawn logo mark for your original SVG files
