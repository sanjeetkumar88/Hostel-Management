---
trigger: always_on
description: 04. Frontend Engineering Standards — Component architecture, Server/Client Components, state, forms, accessibility, responsive UI, loading, and errors
---

# HOSTEL MANAGEMENT SYSTEM — 04. FRONTEND ENGINEERING STANDARDS

This rulebook supplements [hostel-engineering-rulebook.md](./hostel-engineering-rulebook.md) and [tech-stack.md](./tech-stack.md) for the Next.js App Router frontend.

---

## 1. Component Architecture & Server/Client Boundaries

- **Feature-Colocated UI:** Organize UI by domain under `src/features/<module>/components/` for domain-specific views, and `src/components/ui/` strictly for reusable, domain-agnostic design system primitives (Button, Input, Modal, Table, Badge).
- **Server Components by Default:** Keep pages, layouts, and data-fetching containers as React Server Components (SSR/ISR/SSG per `tech-stack.md`). Enforce auth, role, and property scope on the server before rendering or passing props.
- **Minimal `"use client"` Leaves:** Push `"use client"` down to interactive leaf components only (forms, filters, modals, date pickers, interactive occupancy board controls). Never wrap an entire page layout in `"use client"`.
- **No Sensitive Leakage in Props:** Serialize only the exact fields the authorized role is permitted to view when passing data from Server Components to Client Components.

---

## 2. State Management

- **URL as Source of Truth:** Store filters, search queries, pagination (`page`, `limit`), sorting, and active property/tab selection in URL search params so views are shareable, bookmarkable, and SSR-friendly.
- **Server State:** Fetch initial state on the server; use clean server-action/API mutations with `router.refresh()` or targeted query invalidation for updates.
- **Client State:** Keep local UI state (`useState` / `useReducer`) local to the component. Avoid introducing global client state libraries (Redux/Zustand) unless a genuine cross-tree interactive workflow requires it.

---

## 3. Forms & Mutations

- **Shared Zod Schemas:** Validate forms on the client (for instant feedback) and re-validate on the server using the same Zod schema.
- **Preserve Inputs on Failure:** Never clear user-entered form data when an API or validation error occurs.
- **Double-Submit Protection:** Disable submit buttons while a mutation is pending, show clear progress feedback, and attach `Idempotency-Key` headers for financial/allocation mutations.
- **Field-Level & Summary Errors:** Display readable, actionable error messages next to the relevant field and a clear retry banner for network/server failures.

---

## 4. Accessibility (WCAG 2.2 AA Target)

- **Semantic HTML First:** Use native `<button>`, `<a href>`, `<label>`, `<table>`, and landmark regions (`<main>`, `<nav>`, `<header>`). Never use clickable `<div>`s for interactive actions.
- **Keyboard & Focus:** Every interactive element must be reachable via `Tab`, operable via keyboard, and display a visible focus ring. Modals/drawers must trap focus and close on `Escape`.
- **Not Color Alone:** Statuses on the Occupancy Board (`Vacant`, `Occupied`, `Reserved`, `Cleaning`, `Maintenance`) and financial states (`Paid`, `Pending`, `Overdue`) must always pair color with explicit text labels/icons.
- **Touch Targets & Contrast:** Minimum 44×44px touch targets on mobile and ≥ 4.5:1 text contrast ratio.

---

## 5. Responsive Design & Localization

- **Mobile-First (`320px` Upward):** Every Management Web and Resident Portal screen must work cleanly from `320px` mobile viewports up to desktop without horizontal overflow.
- **Role-Aware Navigation:** Render only modules and navigation items enabled for the user's active role and property scope.
- **Formatting:** Use locale-aware dates (`DD MMM YYYY`) and INR currency formatting (`₹10,000.00` via `Intl.NumberFormat('en-IN')`), and avoid icon-only controls without labels.

---

## 6. Loading States & Error Boundaries

- **Every Async Route Needs States:** Implement Next.js `loading.tsx` skeletons (layout-matched, no jarring layout shift), explicit empty states with primary next actions, and `error.tsx` / React Error Boundaries with a recoverable retry button and support contact.
- **Offline / Degraded Network Feedback:** Surface clear connectivity/timeout errors without losing unsaved form state or triggering duplicate submissions.
