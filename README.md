# Aayush Fitness Centre — Gym Management Platform (Phase 2.1)

Members, plans, renewals, payments, attendance, lead CRM (enquiries + free trials), dashboard KPIs and an RBAC-protected admin panel.

**Phase 2.1 adds:** staff & login management (SUPER_ADMIN), trainer profiles, fitness programmes, gallery, testimonials (with consent capture), blog CMS with a safe Markdown renderer, a public blog (`/blog`, `/blog/[slug]`), `sitemap.xml` / `robots.txt`, trainer workout plans, member progress tracking with a weight chart, editable site settings (hours, contact, socials), forgot/reset/change password with email, an Upstash Redis rate limiter, and a Vercel Cron route for daily renewal reminders.

**Stack:** Next.js 14 (App Router) · TypeScript · Tailwind CSS · Prisma · PostgreSQL · NextAuth (credentials, bcrypt) · Zod

---

## 1. Quick start

Prerequisites: Node 18.18+ (20 LTS recommended), PostgreSQL 14+ (local, Docker, or a free Neon/Supabase DB).

```bash
# 1. Install dependencies (also runs `prisma generate`)
npm install

# 2. Configure environment
cp .env.example .env
#   → set DATABASE_URL, NEXTAUTH_SECRET (openssl rand -base64 32),
#     SEED_SUPER_ADMIN_EMAIL / SEED_SUPER_ADMIN_PASSWORD (12+ chars), IP_HASH_SALT

# 3. Create the schema (applies prisma/migrations/*_init)
npx prisma migrate deploy        # or: npx prisma migrate dev

# 4. Seed plans, trainers and the super admin
npm run db:seed

# 5. Run
npm run dev
```

- Public site + enquiry/trial form: http://localhost:3000
- Admin panel: http://localhost:3000/admin (sign in at `/login` with the seeded super admin)

Local Postgres via Docker:

```bash
docker run --name afc-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=aayush_fitness -p 5432:5432 -d postgres:16
```

Useful scripts

| Command | What it does |
| --- | --- |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests (`tests/`) |
| `npm run db:studio` | Prisma Studio (browse data) |
| `npm run db:deploy` | Apply migrations in production (`prisma migrate deploy`) |
| `npm run jobs:renewals` | Renewal reminder job (`-- --dry` to preview) |

### Seeded data
| Plan | Price | Duration |
| --- | --- | --- |
| Monthly | ₹1,500 | 30 days |
| Quarterly | ₹4,000 | 90 days |
| Half-Yearly | ₹7,500 | 180 days |
| Annual | ₹13,000 | 365 days |
| Personal Training | ₹5,000 | 30 days |

All amounts are stored as integer **paise** (`150000` = ₹1,500). Trainers: Rahul Patil, Sneha Kulkarni, Vikram Desai. The seed is idempotent and never overwrites prices an admin has edited.

### Environment variables

See `.env.example` (comments explain each). Summary:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection (pooled URL on serverless) |
| `NEXTAUTH_URL`, `NEXTAUTH_SECRET` | yes | NextAuth |
| `NEXT_PUBLIC_SITE_URL` | prod | Canonical origin for sitemap, robots, blog canonicals and reset-password links |
| `IP_HASH_SALT` | yes | Salt for hashing IPs on public forms / reset requests |
| `SEED_SUPER_ADMIN_*` | seed | Initial owner login |
| `CRON_SECRET` | prod | ≥16 chars; protects `/api/cron/renewal-reminders` |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | prod | Shared rate limiter (falls back to in-memory if blank) |
| `UPSTASH_RATELIMIT_PREFIX` | no | Redis key prefix (default `afc:rl`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `MAIL_FROM` | prod | Password-reset emails; without `SMTP_HOST` emails are printed to the server log |
| `RAZORPAY_*` | no | Keep `RAZORPAY_ENABLED=false` (see §6) |
| `RENEWAL_REMINDER_DAYS` | no | Days before expiry to remind (default 7) |
| `GYM_NAME`, `GYM_WHATSAPP_NUMBER`, `NEXT_PUBLIC_GYM_PHONE`, `ALLOWED_ORIGINS` | no | Branding / CSRF origins |

### Migrations

The initial migration is committed at `prisma/migrations/<timestamp>_init/migration.sql` (generated with `npm run db:migrate:diff`).

- New environment: `npx prisma migrate deploy` (run this in the build/release step in production).
- Schema change: edit `prisma/schema.prisma`, then `npx prisma migrate dev --name <change>` locally and commit the new folder.
- A database created earlier with `prisma db push` already has these tables: baseline it once with `npx prisma migrate resolve --applied <timestamp>_init`.

### Tests

```bash
npm test            # vitest run
```

Unit tests in `tests/` cover the RBAC role matrix and admin route mapping, IST date / subscription-end / renewal-reminder window helpers, paise ↔ rupee helpers, the Zod validators (phones, payments, passwords, CMS, workouts, progress, settings) and Markdown renderer escaping (no raw HTML, `javascript:`/`data:` URLs or attribute break-outs). No integration/E2E tests yet.

---

## 2. Project layout

```
app/
  page.tsx                      public landing + <EnquiryTrialForm/>
  login/, forgot-password/, reset-password/[token]/   staff auth
  blog/, blog/[slug]/           public blog (published posts only)
  sitemap.ts, robots.ts         SEO
  admin/                        dashboard, members (+ progress), plans, enquiries, trials, attendance, payments,
                                staff, trainers, programmes, gallery, testimonials, blog, workouts, progress,
                                settings, account/password
  api/
    auth/[...nextauth]          NextAuth
    members, members/[id], members/[id]/renew, members/[id]/suspend
    plans, plans/[id]
    subscriptions
    payments, payments/razorpay/{order,webhook}
    attendance, attendance/[id]
    enquiries, enquiries/[id], enquiries/[id]/notes
    trials, trials/[id]
    dashboard/stats
    staff, trainers, programmes, gallery, testimonials, blog (+ /[id])
    workouts (+ /[id]), members/[id]/progress
    settings, password/{forgot,reset,change}
    cron/renewal-reminders      Vercel Cron target (CRON_SECRET)
components/admin/               sidebar, KPI cards, client forms
components/public/              EnquiryTrialForm (enquiry + free-trial booking)
lib/
  permissions.ts                RBAC matrix (edge-safe, used by middleware)
  rbac.ts                       requirePermission / requirePagePermission
  auth.ts                       NextAuth options, bcrypt, lockout
  api.ts                        handle() wrapper, Zod parsing, CSRF origin check, error mapping
  validators.ts                 all Zod schemas
  audit.ts                      audit log writer
  rate-limit.ts, spam.ts        Upstash/in-memory rate limiting + honeypot/time-trap
  mailer.ts                     SMTP / console mailer
  markdown.ts                   safe Markdown → HTML for blog posts
  settings.ts                   site settings reader
  jobs/renewal-reminders.ts     renewal job (shared by script + cron route)
  razorpay.ts                   Razorpay stub (disabled)
  whatsapp.ts                   wa.me link builder + message templates
  services/                     subscription & member domain logic
  stats.ts                      dashboard KPIs
middleware.ts                   protects /admin/* by session + role
prisma/schema.prisma, seed.ts, migrations/
tests/                          vitest unit tests
scripts/renewal-reminders.ts
docs/ER-diagram.md
```

## 3. API overview

All routes return JSON, validate input with Zod (`422` with `details.fieldErrors` on failure) and write an `AuditLog` row for every mutation.

| Method & path | Permission | Notes |
| --- | --- | --- |
| `GET/POST /api/members` | members:read / members:write | `?q=&status=active|expired|suspended`; POST can start a plan + record payment |
| `GET/PATCH/DELETE /api/members/:id` | members:read / write / delete | DELETE = soft delete + cancels plans |
| `POST /api/members/:id/renew` | subscriptions:write | Starts the day after current plan ends |
| `POST /api/members/:id/suspend` | subscriptions:suspend | `{action:"suspend",reason}` / `{action:"resume"}` (extends end date) |
| `GET /api/plans` | public | `?all=1` needs plans:read |
| `POST/PATCH/DELETE /api/plans[/:id]` | plans:write | |
| `GET/POST /api/subscriptions` | subscriptions:read / write | `?expiringInDays=7` |
| `GET/POST /api/payments` | payments:read / write | Manual UPI/CASH/CARD/NETBANKING; duplicate UPI ref guard |
| `GET/POST /api/attendance`, `PATCH /api/attendance/:id` | attendance:read / write | Check-in by member code or mobile; blocks expired members (manager override) |
| `POST /api/enquiries` | public | Rate-limited + honeypot + time-trap. Staff session → admin create |
| `GET /api/enquiries`, `PATCH /api/enquiries/:id` | enquiries:read / write | Status change auto-logs a timeline note |
| `POST /api/enquiries/:id/notes` | enquiries:write | Optional `followUpAt` schedules a FollowUp |
| `POST /api/trials` | public | Creates TrialBooking + Enquiry (TRIAL_BOOKED) |
| `GET /api/trials`, `PATCH /api/trials/:id` | trials:read / write | Syncs lead status; queues WhatsApp confirmation |
| `GET /api/dashboard/stats` | dashboard:read | KPIs (money in paise) |
| `GET/POST /api/staff`, `GET/PATCH/DELETE /api/staff/:id` | staff:manage | Staff + login accounts (SUPER_ADMIN only) |
| `/api/trainers`, `/api/programmes`, `/api/gallery`, `/api/testimonials`, `/api/blog` (+ `/:id`) | content:read / content:write | CMS CRUD; testimonials need recorded consent before publishing |
| `GET/POST /api/workouts`, `GET/PATCH/DELETE /api/workouts/:id` | workouts:read / write | Trainers see/edit only their assigned members |
| `GET/POST /api/members/:id/progress` | progress:read / write | Trainers limited to assigned members |
| `GET /api/settings` / `PUT /api/settings` | public / settings:manage | Opening hours, contact, socials |
| `POST /api/password/forgot` | public | Rate-limited (5/h/IP, 3/h/account); always 200; 60-min single-use token |
| `POST /api/password/reset` | public (token) | |
| `POST /api/password/change` | signed in | Rate-limited 5/15 min |
| `GET/POST /api/cron/renewal-reminders` | `CRON_SECRET` | `?dry=1` previews |

## 4. Roles (RBAC)

Defined in `lib/permissions.ts`; enforced in **three** places: `middleware.ts` (page access), `requirePagePermission` (server components) and `requirePermission` (every API handler).

| Role | Access |
| --- | --- |
| SUPER_ADMIN | Everything incl. staff, audit, settings |
| GYM_MANAGER | All operations, plan pricing, suspensions, deletions, lead assignment, audit read |
| RECEPTION | Members, renewals, payments, attendance, enquiries, trials (no delete, no pricing) |
| TRAINER | Member read, attendance, workouts, progress |
| CONTENT_MANAGER | Website content (blog, gallery, testimonials, programmes, trainers) + site settings |

> Role changes take effect on next login (JWT session, 12h max age).

## 5. Renewal reminders

`scripts/renewal-reminders.ts` (run daily ~09:00 IST):
1. Marks lapsed ACTIVE subscriptions `EXPIRED`.
2. Finds subscriptions ending exactly `RENEWAL_REMINDER_DAYS` (default 7) days out (IST calendar day), skips members who already renewed, and creates `Notification` rows (`channel=WHATSAPP`, `status=PENDING`) with a pre-filled `wa.me` link. Idempotent via `dedupeKey`.

**Vercel Cron (default):** `vercel.json` calls `GET /api/cron/renewal-reminders` daily at `30 3 * * *` UTC = **09:00 IST**. Set `CRON_SECRET` (≥16 chars) in the Vercel project env; Vercel then sends `Authorization: Bearer $CRON_SECRET` automatically. Without it the route returns 503. Other schedulers can call it with header `x-cron-secret`, or run `npm run jobs:renewals` (GitHub Actions / server cron). Add `?dry=1` to preview. The dashboard's "Expiring soon" table also shows one-click WhatsApp links.

## 6. Payments & Razorpay

Phase 2 records **manual** payments only. `lib/razorpay.ts` contains order creation and HMAC webhook/payment signature verification but is **disabled** (`RAZORPAY_ENABLED=false`; endpoints return 503).

> ⚠️ **Before enabling:** the owner must approve final online prices and publish refund/cancellation terms, and Razorpay KYC must be complete. Then set keys, configure the webhook URL `https://<domain>/api/payments/razorpay/webhook` with events `payment.captured` and `payment.failed`, and set `RAZORPAY_ENABLED=true`. Amounts are always computed server-side.

## 7. Deployment recommendation

- **App:** Vercel (zero-config for Next.js), or Render / Railway / AWS Amplify. Pick the Mumbai region (`bom1` / `ap-south-1`) for low latency.
- **Database:** Managed Postgres — **Neon** or **Supabase** (simple, free tier, pooling) or **AWS RDS** (ap-south-1) for more control. Use the pooled connection string for `DATABASE_URL` on serverless; run `prisma migrate deploy` in the build/release step.
- **Images:** Object storage + CDN (Cloudflare R2, AWS S3 + CloudFront, Supabase Storage or Cloudinary). Store only URLs in the DB; add the host to `next.config.mjs → images.remotePatterns`.
- **Backups:** Enable automated daily backups with point-in-time recovery (Neon/Supabase PITR, RDS automated backups ≥ 7 days). Do a monthly restore test, plus a weekly `pg_dump` to separate storage.
- **SSL/TLS:** HTTPS everywhere (automatic on Vercel); enforce `sslmode=require` on the DB connection; HSTS header is already set in `next.config.mjs`.
- **Secrets:** Store env vars in the platform's encrypted secret store; never commit `.env`. Rotate `NEXTAUTH_SECRET` and DB passwords on staff changes.
- **Monitoring:** Sentry (errors), uptime check on `/`, Vercel/host logs.

## 8. Security notes

- **Passwords:** bcrypt (cost 12, `bcryptjs`); account lockout for 15 min after 5 failed attempts; login attempts rate-limited per email; generic error messages.
- **Sessions & CSRF:** NextAuth JWT sessions in HttpOnly, `SameSite=Lax`, `Secure` (in prod) cookies; NextAuth's built-in CSRF token protects auth endpoints; every mutating `/api` call additionally requires a same-origin `Origin` header (`lib/api.ts → assertSameOrigin`).
- **RBAC:** Deny-by-default permission matrix, checked in middleware, pages and every handler.
- **Input validation:** Zod on every body and query string; Indian mobile normalisation; amounts are integer paise with bounds.
- **Spam / abuse:** Public forms use per-IP rate limiting (5 / 10 min), a honeypot field, a minimum-fill-time trap and duplicate suppression. IPs are stored only as salted hashes.
- **Audit trail:** Append-only `AuditLog` for logins and every create/update/delete (medical notes contents are never logged).
- **Data protection:** Soft deletes for members/plans/leads; medical notes visible only to staff with member access; security headers (HSTS, X-Frame-Options, nosniff, Referrer-Policy) set globally. Follow India's DPDP Act 2023: collect only what's needed and honour deletion requests.
- **Rate limiting:** Upstash Redis (`@upstash/ratelimit`, fixed window) when `UPSTASH_REDIS_REST_URL`/`TOKEN` are set — required in production on serverless. Without them it falls back to an in-memory per-instance limiter; if Redis is unreachable it fails open to in-memory (logged) so staff are never locked out.
- **Password reset:** tokens are random, stored only as SHA-256 hashes, single-use, expire in 60 minutes; the forgot endpoint never reveals whether an email exists.
- **Blog Markdown:** rendered by `lib/markdown.ts`, which escapes all HTML and only allows http(s)/mailto/tel/relative URLs (covered by tests).

## 9. Known gaps (Phase 2.1)

- **Trainer scoping** (trainer sees only assigned members) is enforced on workouts and progress only; other member reads (member list/detail, attendance) are not scoped for TRAINER yet.
- **Password change/reset does not revoke existing sessions.** `AdminUser.passwordChangedAt` is recorded but JWT sessions (12 h) stay valid until expiry.
- **Image upload is by URL only** (trainer photos, gallery, blog covers). No file upload/storage integration yet; host images on R2/S3/Cloudinary and paste the URL.
- **Public trainers / programmes / gallery / testimonials pages are not built** — the data is managed in admin and available via the API, but only the blog has public pages.
- **Razorpay is disabled** pending owner approval of online prices and refund terms (§6).
- No E2E/integration tests; unit tests only.

## 10. Phase 3 roadmap

1. **Online payments:** Razorpay checkout + payment links, auto-activation on webhook, GST invoices (PDF), refunds workflow.
2. **WhatsApp Business Cloud API:** automated renewal, payment-receipt and trial-confirmation templates; delivery status tracking.
3. **Member app / portal:** OTP login, digital membership card with QR check-in, workout plan & progress view, self-service renewal.
4. **Access control:** QR / biometric / RFID turnstile integration feeding `Attendance`.
5. **Trainer tools:** workout plan builder UI, progress charts, PT session scheduling and trainer commission reports.
6. **CMS:** public trainer/programme/gallery/testimonial pages, image uploads, ISR on the public site.
7. **Reports:** revenue by plan/method, churn & retention cohorts, lead-source ROI, CSV/Excel export.
8. **Staff:** session revocation on role/password change, 2FA for admins, invite-by-email.
9. **Platform:** background job queue (Inngest / QStash), Sentry, E2E tests (Playwright), CI pipeline.
