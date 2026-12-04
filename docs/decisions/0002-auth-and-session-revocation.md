# ADR-0002: JWT Access & Rotating Refresh Tokens with Redis Revocation

**Date:** 2026-12-04  
**Status:** Accepted  

## Context
The system requires JWT-based authentication (short-lived access token + refresh token) while still enforcing `FR-14` immediate staff revocation and `security-and-multi-tenancy.md` rules (`HttpOnly`, `Secure`, `SameSite=Lax` cookies, refresh token rotation with reuse detection, and Argon2id password hashing).

## Considered Alternatives
1. **Stateless JWTs only:** Cannot revoke an active access token immediately when a staff member is removed (`FR-14`).
2. **Opaque Redis sessions only:** No stateless JWT claims for API/service boundaries.
3. **Short-lived JWT Access Token (15m) + Rotating Refresh Token (7d) + Redis Revocation Store:** Combines JWT claims with instant O(1) revocation (`org:<orgId>:revoked_before:<userId>`) and refresh-token reuse detection.

## Decision
Use **Argon2id** for password hashing and **JWT Access + Rotating Refresh Tokens** (`jose`, HS256):
- **Access Token (`15m`):** Stored in `hm_access_token` (`HttpOnly`, `Secure`, `SameSite=Lax`) and also accepted via `Authorization: Bearer <token>`.
- **Refresh Token (`7d`):** Stored in `hm_refresh_token` (`HttpOnly`, `Secure`, `SameSite=Lax`, scoped to `/api/v1/auth`), tracked in Redis by `jti` + `familyId`. Reusing a rotated refresh token invalidates the entire token family.
- **Immediate Revocation:** Revoking a staff member deletes all their Redis refresh tokens and sets `revoked_before` in Redis so even unexpired access tokens are rejected immediately.

## Consequences
- **Positive:** Standard JWT access + refresh token flow with zero-window staff revocation and refresh reuse protection.
- **Negative:** Authenticated requests perform one lightweight Redis `GET` for the revocation watermark.
