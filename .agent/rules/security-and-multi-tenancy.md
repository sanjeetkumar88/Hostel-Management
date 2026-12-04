---
trigger: always_on
description: 03. Security & Multi-Tenancy — Tenant isolation, RBAC, property permissions, session security, audit logs, encryption, and threat modeling
---

# HOSTEL MANAGEMENT SYSTEM — 03. SECURITY & MULTI-TENANCY

This rulebook supplements [hostel-engineering-rulebook.md](./hostel-engineering-rulebook.md) and [tech-stack.md](./tech-stack.md).

---

## 1. Multi-Tenant Isolation (Zero Cross-Tenant Leakage)

- **Server-Derived Context:** `organization_id` and authorized `property_ids` must always be resolved from the verified server session/JWT—never trusted from request bodies, query params, or headers.
- **Query-Level Enforcement:** Every repository read, update, and delete must include `WHERE organization_id = $authOrgId` (and `property_id = ANY($authorizedProperties)` when property-scoped). Evaluate PostgreSQL Row-Level Security (RLS) as defense-in-depth.
- **Cross-Cutting Isolation:**
  - **Cache:** Redis keys must be prefixed with `org:<orgId>:` (and `prop:<propId>:` where applicable).
  - **Storage:** S3 object keys must be scoped under `<orgId>/<entity>/<id>/...` and served only via short-lived pre-signed URLs after server authorization.
  - **Jobs & Exports:** BullMQ job payloads carry `organizationId` and `actorId` and re-verify permissions before executing or exporting CSV/Excel/PDF files.
- **Mandatory Negative Tests:** Every module must have automated tests proving User A in Org 1 receives `403`/`404` when attempting to read, mutate, or export Org 2 resources (IDOR protection).

---

## 2. RBAC & Property-Level Permissions

- **Deny by Default:** Every endpoint, Server Action, and SSR page requires explicit authentication and permission checks (e.g., `authorize("allocations:write")`).
- **Role + Property Scope + Record Ownership:**
  - Staff roles (`Hostel Owner`, `Hostel Administrator`, `Warden`, `Accountant`, `Maintenance Staff`, etc.) are scoped to specific properties (`all` or explicit `property_ids[]`).
  - Record-level checks apply strictly: `Resident` accesses only their own stay/ledger/tickets; `Maintenance Staff` accesses only assigned properties/tickets and never resident KYC or financial ledgers; `Hostel Owner` has no automatic access to restricted clinical/safeguarding records (Phase 2).
- **Maker-Checker Controls:** Sensitive financial actions (refunds, discounts, ledger adjustments above configured thresholds) require explicit permission and separate approval where configured.
- **Support Access:** Platform Super Admin / Support Operator access to tenant data is disabled by default and requires an explicit, time-limited, audited grant.

---

## 3. Session & Authentication Security

- **Password & OTP Hygiene:** Hash passwords with Argon2id (or bcrypt cost ≥ 12). Rate-limit login, OTP, and password-reset endpoints per IP and identifier.
- **Token & Cookie Lifecycle:** Use short-lived access tokens/sessions with `HttpOnly`, `Secure`, `SameSite=Lax` cookies; rotate refresh tokens on use and detect reuse.
- **Immediate Revocation:** Maintain a Redis-backed session/revocation store so revoking a staff member's access (`FR-14`) or logging out immediately invalidates active sessions.
- **MFA Readiness:** Enforce MFA support for privileged roles (`Platform Super Admin`, `Hostel Owner`, `Accountant` on sensitive payouts).

---

## 4. Audit Logging

- **Immutable Audit Trail:** Record all security and business-critical events in an append-only `audit_logs` table:
  - Auth events (login, failed login, MFA, session revocation, role/scope changes).
  - Bed allocations, transfers, check-ins, and checkouts.
  - Invoice issuance, payments, ledger adjustments, and deposit refunds.
  - Document access/verification and bulk imports.
- **Required Fields:** `id`, `organization_id`, `property_id`, `actor_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `reason`, `before_summary`, `after_summary`, `request_id`, `ip_address`, `created_at`.
- **Log Safety:** Never store passwords, tokens, full card details, or raw Aadhaar/ID images in audit logs or application logs.

---

## 5. Encryption, Privacy & Threat Modeling

- **In Transit & At Rest:** Enforce TLS 1.2+ everywhere; encrypt PostgreSQL volumes, backups, and S3 buckets at rest (AES-256 / KMS).
- **Data Minimization (DPDP Act Alignment):** Collect only necessary resident identity fields; do not mandate Aadhaar without lawful basis; store sensitive files privately outside public directories.
- **Threat Modeling:** Before implementing any high-risk module (`auth`, `payments`, `allocations`, `documents`, `bulk-import`), document and mitigate OWASP Top 10 threats (IDOR, mass assignment, SSRF, XSS, CSRF, injection, webhook spoofing).
