# Phase 5 — API Conventions, Envelopes, Idempotency & Error Registry

**Version:** `v1` (`/api/v1/...`)  
**Governing Rules:** [api-and-integration-standards.md](../../.agent/rules/api-and-integration-standards.md), [security-and-multi-tenancy.md](../../.agent/rules/security-and-multi-tenancy.md)

---

## 1. Standard Response Envelopes

### Success (Single Resource / Action)
```json
{
  "success": true,
  "message": "Bed allocated successfully",
  "data": { "id": "uuid" }
}
```

### Paginated Collection (`GET /api/v1/...`)
- **Offset Pagination:** `?page=1&limit=20` (`limit` clamped `1..100`, default `20`).
```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 124,
    "totalPages": 7
  }
}
```
- **Cursor Pagination** (for `audit_logs`, `ledger_entries`, `webhook_events`): `?cursor=<opaque>&limit=20` returning `pagination: { nextCursor, hasMore, limit }`.

### Error Response
```json
{
  "success": false,
  "message": "The requested bed is currently under maintenance",
  "error": {
    "code": "BED_NOT_AVAILABLE",
    "details": []
  }
}
```
*Rule:* Never expose raw SQL errors, stack traces, or internal table/column names.

---

## 2. Idempotency & Rate Limiting

### Idempotency (`Idempotency-Key` Header)
- Mandatory on: `POST /allocations`, `POST /allocations/:id/transfer`, `POST /billing/runs`, `POST /payments/online/initiate`, `POST /payments/offline`, `POST /checkouts/:id/settle`, `POST /imports/:batchId/commit`.
- Scoped to `(organization_id, user_id, endpoint, idempotency_key)`.
- Same key + same payload hash → returns cached HTTP status & body.
- Same key + different payload hash → `409 Conflict` (`IDEMPOTENCY_KEY_CONFLICT`).

### Rate Limiting (Redis Sliding Window → `429 Too Many Requests` + `Retry-After`)
- **Auth / OTP / Password Reset:** 10 req / 15 min per IP + identifier.
- **Financial & Export Mutations:** 30 req / min per user/org.
- **General Authenticated API:** 300 req / min per organization.
- **Webhooks:** Signature verified first; burst-protected without dropping valid provider retries.

---

## 3. Canonical Error Code Registry

| HTTP Status | Error Code | Meaning |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Zod validation failed (field `details[]` included) |
| `401` | `UNAUTHENTICATED` | Missing, expired, or revoked session/token |
| `401` | `INVALID_WEBHOOK_SIGNATURE` | Webhook HMAC/signature verification failed |
| `403` | `FORBIDDEN` | Role lacks permission or property/record scope denied |
| `404` | `RESOURCE_NOT_FOUND` | Record does not exist or belongs to another tenant |
| `409` | `BED_NOT_AVAILABLE` | Target bed is occupied, reserved, or blocked |
| `409` | `IDEMPOTENCY_KEY_CONFLICT` | `Idempotency-Key` reused with a different payload |
| `409` | `DUPLICATE_RESOURCE` | Unique constraint conflict (e.g., room/bed code, email) |
| `422` | `BUSINESS_RULE_VIOLATION` | Domain rule failed (e.g., refund > refundable balance) |
| `429` | `RATE_LIMIT_EXCEEDED` | Too many requests (`Retry-After` header set) |
| `502` | `EXTERNAL_PROVIDER_ERROR` | Upstream payment/messaging provider failure |
