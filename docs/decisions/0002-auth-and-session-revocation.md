# ADR-0002: Authentication and Redis-Backed Session Revocation

**Date:** 2026-12-04  
**Status:** Proposed  

## Context
`FR-14` requires that revoking a staff member's access immediately invalidates active sessions. Additionally, security rules require `HttpOnly`, `Secure`, `SameSite=Lax` cookies, Argon2id password hashing, and rate-limited login/OTP endpoints.

## Considered Alternatives
1. **Stateless JWTs only:** Cannot be revoked immediately before expiry without a blocklist.
2. **Database-backed sessions only:** Every SSR page and API call hits PostgreSQL for session validation.
3. **Opaque/Signed Session + Refresh Token backed by Redis:** Fast O(1) session validation and instant revocation in Redis, with `HttpOnly` cookies for Next.js SSR and API routes.

## Decision
Use **Argon2id** for password hashing and **Redis-backed session management** with `HttpOnly`, `Secure`, `SameSite=Lax` cookies (short-lived access session + rotating refresh token with reuse detection).

## Consequences
- **Positive:** Instant session revocation on staff removal, password change, or logout; seamless compatibility with Next.js Server Components (`cookies()`).
- **Negative:** Redis becomes a critical dependency for authenticated requests (mitigated by Redis healthchecks, persistence, and HA in production).
