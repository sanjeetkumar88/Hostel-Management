---
trigger: always_on
description: API Contracts, Versioning, Pagination, Idempotency, Webhook Verification, Rate Limiting, and External Integration Standards
---

# HOSTEL MANAGEMENT SYSTEM — API & INTEGRATION STANDARDS

This rulebook supplements [hostel-engineering-rulebook.md](./hostel-engineering-rulebook.md) and [tech-stack.md](./tech-stack.md), defining mandatory standards for all HTTP APIs and external integrations.

---

## 1. API Contracts & Versioning

- **URL Versioning:** All REST APIs must be versioned under `/api/v1/<resource>` (e.g., `/api/v1/properties`, `/api/v1/residents`, `/api/v1/invoices`). Breaking changes require a new version (`/api/v2/...`) rather than silently altering `/api/v1` contracts.
- **Resource-Oriented Naming:** Use plural nouns (`GET`, `POST`, `PATCH`, `DELETE`), never verbs in paths except for explicit state transitions/actions (e.g., `POST /api/v1/allocations/:id/transfer`, `POST /api/v1/checkouts/:id/settle`).
- **Schema-First Validation:** Every Route Handler / Controller must validate `params`, `query`, and `body` with Zod before calling any service. Reject unknown fields where mass assignment could occur.
- **Standardized Response Envelope:**
  - **Success:** `{ "success": true, "message": "...", "data": { ... } }`
  - **Paginated List:** `{ "success": true, "data": [...], "pagination": { "page": 1, "limit": 20, "total": 100, "totalPages": 5 } }`
  - **Error:** `{ "success": false, "message": "Human-readable message", "error": { "code": "MACHINE_READABLE_CODE", "details": [...] } }`
- **Error & Security Hygiene:** Use accurate HTTP status codes (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, `502`/`503`). Never expose raw database errors, SQL queries, or stack traces to clients.
- **Contract Documentation:** Every endpoint must be documented in `docs/05-api-documentation/` with request/response schemas, error codes, and required role/scope permissions.

---

## 2. Pagination, Filtering & Sorting

- **No Unbounded Queries:** Every collection endpoint (`GET /api/v1/...`) must enforce pagination.
- **Standard Parameters:**
  - `page` (integer ≥ 1, default `1`) and `limit` (integer `1..100`, default `20`).
  - Use **cursor-based pagination** (`cursor`, `limit`) for high-volume append-only streams (e.g., `audit_logs`, `ledger_entries`, `webhook_events`).
- **Allowlisted Filters & Sorting:** Validate `sortBy` and `sortOrder` (`asc` | `desc`) against an explicit per-endpoint allowlist. Never pass raw client strings into SQL `ORDER BY` or `WHERE` clauses.
- **Tenant Scope Always Applied:** Pagination totals and counts must reflect only the authenticated `organization_id` and authorized `property_id` scope.

---

## 3. Idempotency

Idempotency is mandatory for all state-critical mutations where retries or double-clicks could cause duplicate charges, allocations, or records:

- **Required Endpoints:**
  - Payment initiation & offline payment recording
  - Refund / deposit settlement execution
  - Bed reservation & allocation
  - Recurring billing / invoice generation runs
  - Bulk CSV/Excel import commits
- **Implementation Rules:**
  - Support the `Idempotency-Key` HTTP header (UUID/unique token) on client-initiated mutations, scoped to `(organization_id, user_id, endpoint, idempotency_key)`.
  - Store the request payload hash, HTTP status, and response body in PostgreSQL/Redis.
  - **Same key + same payload:** Return the stored response without re-executing the operation.
  - **Same key + different payload:** Reject with `409 Conflict` (`IDEMPOTENCY_KEY_CONFLICT`).
  - **Internal/Batch Operations:** Use deterministic domain idempotency keys (e.g., `(organization_id, stay_id, billing_cycle)` for invoices) enforced by database `UNIQUE` constraints.

---

## 4. Webhook Verification & Processing

Every inbound webhook (payment gateways, WhatsApp/email delivery callbacks, e-sign) must follow this pipeline:

1. **Verify Signature First:** Read the raw request body and verify the provider's cryptographic signature (HMAC/RSA) and timestamp replay window **before** parsing or trusting any payload data. Reject invalid signatures with `401 Unauthorized` and log the attempt.
2. **Deduplicate Persistenty:** Record `(provider, provider_event_id)` in a `webhook_events` table with a `UNIQUE` constraint. If already processed, return `200 OK` immediately without side effects.
3. **Out-of-Order & State-Machine Safety:** Never assume webhooks arrive in order (e.g., `payment.captured` vs `payment.failed`). Enforce valid state transitions inside a DB transaction.
4. **Fast Ack + Async Processing:** Persist the verified event and enqueue processing to BullMQ (Redis) if heavy work (PDF receipt, notifications, ledger reconciliation) is required, returning `200`/`202` within the provider's timeout.
5. **Reconciliation Fallback:** Maintain a scheduled/on-demand reconciliation job to query provider settlement APIs for stuck `pending` payments in case webhooks are missed during outages.

---

## 5. Rate Limiting & Abuse Protection

Use Redis-backed rate limiting (sliding window / token bucket) enforced at the API boundary, returning `429 Too Many Requests` with `Retry-After` headers:

- **Auth & OTP Endpoints:** Strict per-IP and per-identifier limits (e.g., login, OTP request/verify, password reset) to prevent brute-force and SMS/OTP pumping.
- **Financial & Export Endpoints:** Per-user and per-organization limits on payment initiation, bulk imports, and CSV/PDF exports.
- **General Authenticated API:** Generous per-organization / per-user burst and sustained limits to protect shared database/worker capacity.
- **Webhook Endpoints:** Verify signature first; apply IP/burst protection that does not drop legitimate provider retries.

---

## 6. External Integration Failure Handling

All external services (payment gateways, WhatsApp/SMS/email, S3 storage, future KYC/ERP) must be isolated behind clean adapter interfaces in `src/infrastructure/`:

- **No DB Locks Across Network Calls:** Never hold an open PostgreSQL transaction or row lock while making an external HTTP request. Commit or prepare state first, call the provider, then finalize state in a short transaction.
- **Explicit Timeouts:** Every outbound HTTP/SDK call must configure a strict connection and request timeout (e.g., 5–10 seconds).
- **Bounded Retries:** Retry only transient failures (`408`, `429`, `5xx`, network timeouts) on idempotent calls using exponential backoff with jitter. Never retry `4xx` validation/auth errors.
- **Graceful Degradation & Manual Fallbacks:**
  - If the online payment gateway is down, residents see a clear recoverable error while staff can still record authorized offline cash/UPI transfers (`FR-08`).
  - If a notification provider fails, log the delivery failure visibly (`FR-13`) and retry via BullMQ dead-letter/retry policies without blocking core booking or billing flows.
- **Observability:** Log every external call with `correlationId`, `organizationId`, provider name, latency, and sanitized status/error code—never log API keys, secrets, or sensitive resident PII.
