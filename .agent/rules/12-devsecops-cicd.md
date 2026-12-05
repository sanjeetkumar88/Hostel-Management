---
trigger: always_on
---

# HOSTEL MANAGEMENT SYSTEM — 12. DEVSECOPS AND CI/CD SECURITY RULEBOOK

This rulebook supplements [hostel-engineering-rulebook.md](./hostel-engineering-rulebook.md) and [tech-stack.md](./tech-stack.md).

---

## 1. Objective
Implement a secure, automated CI/CD pipeline using GitHub Actions.
Every change must pass code quality, security, testing, and deployment validation before reaching production.

**Principle:** *Shift security left. Fail fast. Deploy only verified artifacts.*

---

## 2. CI/CD Platform & Stack
- **CI/CD:** GitHub Actions (`.github/workflows/`)
- **Source Control:** Git (`main` protected, `feature/*`, `fix/*`, `hotfix/*`)
- **Container Registry:** GitHub Container Registry (`ghcr.io`)
- **Application:** Next.js App Router + TypeScript (`strict: true`)
- **Database:** PostgreSQL 16 (versioned SQL migrations in `src/infrastructure/database/migrations/`)
- **Cache & Queues:** Redis 7 + BullMQ (`dist/worker.js`)

---

## 3. Pull Request Security Gates
Every Pull Request to `main` must execute:
1. **Secret Scanning (Gitleaks):** Fail on exposed API keys, DB URLs, JWT secrets, Razorpay/Cloudinary secrets, or private keys. Never print detected secret values in CI logs.
2. **SAST (GitHub CodeQL):** Detect injection, auth/authz weaknesses, path traversal, unsafe redirects, and sensitive data exposure.
3. **Dependency Scanning (`npm audit` + Dependabot):** Block exploitable `critical`/`high` vulnerabilities; keep `package-lock.json` committed.
4. **Code Quality & Tests:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` — no ignored TS errors or disabled security checks.

---

## 4. Docker Image & Supply Chain Security
Before publishing any production image:
- Build from the multi-stage `Dockerfile` (`runner` target, non-root `nextjs` user).
- Exclude `.env`, `.git`, `node_modules`, and `.next` via `.dockerignore`.
- Scan the image with **Trivy** (`CRITICAL`, `HIGH` vulnerabilities).
- Generate an **SBOM** with **Syft** (`spdx-json`) and upload as a build artifact.
- Sign production images published to GHCR with **Cosign** (OIDC keyless signing).

---

## 5. Staging & Production Deployment Protection
- **Staging (`staging-deploy.yml`):** Deploy the immutable GHCR image digest, run approved SQL migrations (`scripts/migrate-sql.ts`), verify `/api/v1/health/ready`, and run **OWASP ZAP** baseline DAST against the staging URL.
- **Production (`production-deploy.yml`):** Requires protected GitHub Environment (`production`) manual approval, deploys the exact verified image digest from staging, runs approved migrations, and verifies `/api/v1/health/live` & `/api/v1/health/ready`.
- Never share production secrets with untrusted/forked Pull Request workflows; set explicit minimal `permissions:` on every workflow.
