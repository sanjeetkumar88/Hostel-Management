# HostelOS — India-First Hostel & PG Management System

Multi-tenant SaaS platform (Phase 1 Commercial MVP) for managing hostels, PGs, co-living spaces, and student residences. Built as a feature-based **Modular Monolith** with strict tenant isolation, atomic bed allocation, exact integer-paise INR accounting, and role-scoped portals.

---

## 1. Tech Stack

- **Framework:** Next.js 15 (App Router, SSR + SSG) with React 19 & TypeScript (`strict: true`)
- **Styling:** Tailwind CSS v4 (mobile-first from `375px`, dark mode support, WCAG 2.2 AA focus/contrast)
- **Database:** PostgreSQL 16 (Drizzle ORM + `pg`, `btree_gist` exclusion constraints, `NUMERIC(12,2)` INR columns)
- **Auth & Sessions:** JWT Access Tokens (15m) + Rotating Refresh Tokens (7d) stored in PostgreSQL (`refresh_tokens`, `user_revocations`) with Argon2id password hashing and PostgreSQL-backed rate limiting (`rate_limits`)
- **Payments:** Razorpay Orders API + Checkout + HMAC-SHA256 verification & on-demand reconciliation, plus Cash/Offline UPI/Bank Transfer collection
- **Storage:** Cloudinary signed `authenticated` uploads (PDF, JPG, PNG ≤ 5 MB) with mock fallback in local dev
- **CI/CD:** GitHub Actions (ESLint, TypeScript, Vitest, clean-room Postgres migrations, Gitleaks, CodeQL, Trivy, Syft SBOM, Cosign, Vercel deploy)

---

## 2. Demo Logins (Seeded via `npm run seed:demo`)

| Role | Email | Password | Portal Scope |
|---|---|---|---|
| **PG Owner** | `owner@sunrisedemo.in` | `DemoOwner#2026!` | Full org, properties, billing, expenses, staff, CSV imports |
| **Warden** | `warden@sunrisedemo.in` | `DemoWarden#2026!` | Occupancy board, bed transfers, checkout/settlement, dues & cash collection, tickets |
| **Resident** | `resident@sunrisedemo.in` | `DemoResident#2026!` | Resident portal (`/portal`) — own stay, dues, receipts |

*(Note: Platform Super Admin must be seeded explicitly via `npm run seed:platform` using a non-default `PLATFORM_ADMIN_PASSWORD` in production; default seed passwords are blocked when `NODE_ENV=production`.)*

---

## 3. Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | **Yes** | PostgreSQL 16 connection string (`?sslmode=require` for hosted DBs like `db.prisma.io`) |
| `JWT_ACCESS_SECRET` | **Yes** | 32+ character secret for signing 15m access tokens |
| `JWT_REFRESH_SECRET` | **Yes** | 32+ character secret for signing 7d refresh tokens |
| `APP_URL` | Yes | Public app URL (e.g. `https://your-app.vercel.app`) for CORS & links |
| `COOKIE_SECURE` | Yes | `"true"` in HTTPS production, `"false"` on `http://localhost:3000` |
| `PAYMENT_PROVIDER` | Optional | `"mock"` or `"razorpay"` (auto-uses Razorpay if keys are set) |
| `RAZORPAY_KEY_ID` | Optional | Razorpay API Key ID |
| `RAZORPAY_KEY_SECRET` | Optional | Razorpay API Key Secret |
| `RAZORPAY_WEBHOOK_SECRET` | Optional | Razorpay webhook HMAC secret |
| `CLOUDINARY_CLOUD_NAME` | Optional | Cloudinary cloud name for private KYC uploads |
| `CLOUDINARY_API_KEY` | Optional | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Optional | Cloudinary API secret |
| `PLATFORM_ADMIN_EMAIL` | Seed only | Email for `npm run seed:platform` |
| `PLATFORM_ADMIN_PASSWORD` | Seed only | Strong non-default password for `npm run seed:platform` |

---

## 4. Local Setup, Migrations & Tests

```bash
# 1. Install dependencies
npm ci

# 2. Configure .env (set DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET)

# 3. Apply all SQL migrations (0001 through 0010)
npm run db:migrate

# 4. Seed Platform Super Admin & Demo Organization
npm run seed:platform
npm run seed:demo

# 5. Run development server
npm run dev
```

### Verification Commands
```bash
npm run lint              # ESLint
npm run typecheck         # TypeScript strict check
npm test                  # Unit tests (Vitest)
npm run test:integration  # PostgreSQL integration tests (concurrency, idempotency, tenant isolation, webhooks, settlement)
npm run test:e2e          # Playwright E2E smoke test (requires Playwright browsers)
npm run build             # Next.js production build
```

---

## 5. Architectural Assumptions & Known Limitations

- **PostgreSQL-Only Session & Rate-Limit Store:** Redis was removed to keep serverless deployments (Vercel) zero-dependency outside PostgreSQL. Refresh tokens, revocation watermarks, and auth rate limits use indexed PostgreSQL tables (`refresh_tokens`, `user_revocations`, `rate_limits`).
- **Billing & Proration:** Mid-month check-ins, transfers, and checkouts are prorated inclusively (`daysOccupied / daysInMonth`) using exact integer-paise string arithmetic (`toPaise`). Late fees are applied on-demand via `POST /api/v1/billing/late-fees` after `dueDate` passes rather than during initial cycle generation.
- **Deposit Settlement:** Refunds are strictly capped at `collectedDeposit - unpaidDues - damageDeducted` with zero fallback to `securityDepositAgreed`.
- **Known Limitations (Phase 2 Scope):** Automated cron/email/WhatsApp reminders, sub-meter electricity billing, mess plans, and QR gate passes are deferred to Phase 2.
