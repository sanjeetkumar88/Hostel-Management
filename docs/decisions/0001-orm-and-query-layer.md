# ADR-0001: ORM and PostgreSQL Query Layer (Drizzle ORM + `pg`)

**Date:** 2026-12-04  
**Status:** Proposed  

## Context
The Hostel Management System requires strict PostgreSQL data integrity:
- `btree_gist` exclusion constraints to prevent overlapping bed allocations (`FR-03`).
- Pessimistic row-level locking (`SELECT ... FOR UPDATE`) during bed assignments, transfers, and deposit settlements (`FR-10`).
- `NUMERIC(12,2)` financial precision and append-only ledger integrity (`FR-07`–`FR-09`).
- Multi-tenant query scoping and query-plan verification (`EXPLAIN ANALYZE`).

## Considered Alternatives
1. **Prisma ORM:** Strong DX and schema-first workflow, but historically abstracts away SQL locking (`FOR UPDATE`), custom `EXCLUDE USING gist` constraints, and fine-grained SQL control, often requiring awkward `$queryRaw` escapes.
2. **Drizzle ORM + `node-postgres` (`pg`):** Thin, TypeScript-native SQL builder with zero runtime binary overhead, first-class transaction support, easy `FOR UPDATE` locking, and clean SQL migration files.
3. **Raw `pg` / Kysely:** Maximum SQL control, but Drizzle provides equivalent SQL transparency with built-in schema definitions and migration tooling.

## Decision
Use **Drizzle ORM** with **`pg` (`node-postgres`)** and deterministic SQL migrations in `src/infrastructure/database/migrations/`.

## Consequences
- **Positive:** Full TypeScript strictness, direct support for PostgreSQL `NUMERIC`, `FOR UPDATE`, `EXCLUDE USING gist` constraints in SQL migrations, and minimal bundle size in Next.js standalone Docker builds.
- **Negative:** Team must write/review SQL migrations for advanced constraints (e.g., GiST exclusion, RLS policies) rather than relying purely on auto-generated schema diffs.
