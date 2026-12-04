# ADR-0003: Multi-Tenant Isolation Strategy

**Date:** 2026-12-04  
**Status:** Proposed  

## Context
This is a commercial multi-tenant SaaS where cross-organization leakage is a critical risk (PRD Section 16). Every query, cache entry, S3 object, and background job must be strictly isolated by `organization_id` (and `property_id` where property-scoped).

## Considered Alternatives
1. **Separate database per tenant:** Operational and migration overhead is prohibitive for 30–300 bed PG/hostel tiers.
2. **Application-scoped queries only:** Simple, but a single missed `WHERE organization_id = ...` in a repository could leak data.
3. **Hybrid: Server-derived Context + Repository Enforcement + PostgreSQL RLS (Defense-in-Depth):** Repositories always require explicit `organizationId` parameters, and PostgreSQL Row-Level Security policies enforce `organization_id = current_setting('app.current_org_id')::uuid` inside transactions.

## Decision
Adopt the **Hybrid Strategy**: server-derived `organizationId` passed explicitly to all repositories, combined with **PostgreSQL RLS** on tenant-owned tables as defense-in-depth, plus prefixed Redis keys (`org:<id>:...`) and S3 prefixes (`<orgId>/...`).

## Consequences
- **Positive:** Two independent layers prevent cross-tenant leaks; easy to verify with automated negative IDOR tests.
- **Negative:** Background workers and auth flows must explicitly set transaction-local `app.current_org_id` (or use a restricted system role for platform-level lookups).
