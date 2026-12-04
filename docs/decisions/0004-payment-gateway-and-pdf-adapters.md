# ADR-0004: Payment Gateway, Notification, and PDF Adapters

**Date:** 2026-12-04  
**Status:** Proposed  

## Context
Phase 1 requires online UPI/card/netbanking payments with signed webhooks (`FR-08`), email/WhatsApp reminders (`FR-13`), and downloadable PDF invoices/receipts (`FR-07`, `FR-08`), while keeping domain services independent of vendor SDKs (`architecture-governance.md`).

## Considered Alternatives
1. **Direct vendor SDK calls inside services:** Couples domain logic to Razorpay/Cashfree/WhatsApp APIs and complicates testing.
2. **Port & Adapter interfaces in `src/infrastructure/`:** Domain services depend on clean TypeScript interfaces (`PaymentGatewayPort`, `NotificationPort`, `PdfRendererPort`), with concrete vendor adapters and deterministic local/test adapters.

## Decision
Implement **thin adapter interfaces in `src/infrastructure/`**:
- `payment-gateway/`: `PaymentGatewayPort` (initial adapter for Razorpay/Cashfree + sandbox mock).
- `notifications/`: `NotificationPort` (In-App + Email + WhatsApp adapters).
- `documents/`: `PdfRendererPort` using `pdfkit` for fast, dependency-light server-side PDFs without headless browser overhead, and `exceljs` for `.xlsx` exports.

## Consequences
- **Positive:** Zero headless-Chrome memory bloat in Docker `runner` images; easy provider switching; 100% deterministic unit/integration testing.
- **Negative:** PDF layouts are built programmatically with `pdfkit` rather than HTML-to-PDF templates (acceptable for structured invoices and receipts).
