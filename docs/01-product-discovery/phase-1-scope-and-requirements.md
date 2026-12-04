# Phase 1 — Product Discovery Summary (Commercial MVP)

**Source:** [hostel-management-prd-v0.1.md](../sources/hostel-management-prd-v0.1.md)  
**Target Release:** Phase 1 Commercial MVP (`FR-01` – `FR-17`)  
**Target Segment:** India-first private hostels and PGs (~30–300 beds), extensible to multi-property portfolios.

---

## 1. Problem Statement & Value Proposition
Residential operators rely on fragmented spreadsheets, paper registers, and messaging groups, causing missed dues, double bed allocations, deposit disputes, and unclear accountability.  
Phase 1 delivers a **single reliable operational and financial record** from check-in to checkout, paired with resident self-service and guided spreadsheet migration.

---

## 2. Phase 1 In-Scope Capabilities (`FR-01` – `FR-17`)

| ID | Capability | Complexity | Primary Users | Core Business Rules |
|---|---|---|---|---|
| **FR-01** | Organization & multi-property setup | M | Owner, Hostel Admin | Org → Property → Building/Block/Floor; archive instead of delete; strict org isolation. |
| **FR-02** | Room & bed inventory | M | Owner, Hostel Admin | Unique bed IDs per property; states (`vacant`, `occupied`, `reserved`, `cleaning`, `maintenance`); separate physical vs. sellable capacity. |
| **FR-03** | Bed allocation & transfer | H | Hostel Admin, Warden | Atomic reservation/assignment; prevent overlapping active stays; expire holds; transfer closes old only when new succeeds. |
| **FR-04** | Resident onboarding & documents | M | Hostel Admin, Resident | Profile, emergency contact, ID doc, agreement; resumable invite without duplicates; minimal KYC (no mandatory Aadhaar). |
| **FR-05** | Bulk migration & opening balances | H | Hostel Admin, Accountant | CSV/Excel templates, dry-run preview, isolate invalid rows, idempotent commit, opening balance provenance. |
| **FR-06** | Check-in & resident history | M | Hostel Admin, Resident | Reservation ≠ occupancy; arrival confirmation starts billing once; cancellation releases hold; auditable timeline. |
| **FR-07** | Recurring billing & invoices | H | Accountant, Owner | Monthly/quarterly/annual/semester cycles; prorations, discounts, late fees; unique invoice per cycle; PDF output; corrections via adjustments only. |
| **FR-08** | Payments & receipts | H | Resident, Accountant | Online UPI/card/bank (provider-confirmed, not screenshot) + offline cash/transfer with proof review; partial/advance payments; downloadable receipts. |
| **FR-09** | Reconciliation & resident ledger | H | Accountant, Resident | Append-only ledger; match provider settlements; flag unmatched entries; separate deposit liability from revenue. |
| **FR-10** | Notice, checkout & deposit settlement | H | Resident, Admin, Accountant | Timestamped notice, room inspection, itemized deductions, approval, refund ≤ refundable balance, duplicate refund blocked, physical exit releases bed. |
| **FR-11** | Expenses & basic finance reports | M | Owner, Accountant | Expense category/vendor/receipt/property; cash vs. accrual views; deposits excluded from revenue; filtered exports. |
| **FR-12** | Maintenance & complaints | M | Resident, Admin, Maintenance | Category/photo, triage, assignment, priority, close/reopen; emergency routing; immutable closure history. |
| **FR-13** | Announcements & reminders | M | Hostel Admin, Resident | Targeted property/role notices; scheduled dues reminders (in-app/email/WhatsApp); deduplicated delivery + failure visibility. |
| **FR-14** | Staff & task access | M | Owner, Admin, Staff | Individual invites (no shared logins); role + property scope; immediate session revocation. |
| **FR-15** | Resident portal & documents | M | Resident | Responsive home, room, payments, dues, complaints, notices, agreements, receipts; own records only; post-checkout retention window. |
| **FR-16** | Operational dashboard & reporting | M | Owner, Admin | Command center: sellable vacancy, arrivals, departures, overdue dues, open tickets; CSV/Excel/PDF exports matching detail lists. |
| **FR-17** | Platform subscriptions & support | H | Platform Admin, Owner | Plans, trials, quotas, entitlements, grace-period read-only export on nonpayment, audited time-limited support access. |

---

## 3. Phase 1 Roles & Permission Boundaries (Deny by Default)

- **Platform Super Admin / Support Operator:** Platform metadata & plans; tenant data only via time-limited, audited support grant.
- **Hostel Owner:** Full portfolio/property/staff/finance management; no unrestricted clinical access.
- **Hostel Administrator:** Assigned property allocations, residents, maintenance, and granted finance actions.
- **Warden:** Assigned residents, allocations/transfers (where granted), no unrestricted finance.
- **Accountant:** Invoices, payments, reconciliation, expenses, settlements (maker-checker separation for refunds/overrides).
- **Maintenance Staff:** Assigned tickets only; **zero** access to resident KYC or financial ledgers.
- **Resident:** Own stay, ledger, payments, receipts, agreements, and maintenance tickets only.

---

## 4. Explicit Phase 1 Non-Goals
- Deferred to Phase 2+: Attendance/roll calls (`FR-18`), QR gate passes (`FR-19`), visitor desk (`FR-20`), safeguarding (`FR-21`), parent/guardian portal (`FR-22`), mess/meals (`FR-23`), meter-based utilities (`FR-24`), assets (`FR-25`), housekeeping (`FR-26`), inspections (`FR-27`), staff rosters (`FR-28`), health records (`FR-29`), academic admissions (`FR-30`), offline mobile sync (`FR-33`), native iOS/Android (`FR-34`), ERP/DigiLocker (`FR-35`).
- Permanent Non-Goals at Launch: Full payroll/ERP, tourist OTA channel manager, mandatory biometrics, continuous GPS tracking, custom hardware.

---

## 5. Key Non-Functional Targets
- **Performance:** p95 read/dashboard response `< 2s` on pilot workloads; async bulk imports & billing runs.
- **Reliability & Integrity:** Idempotent payments/webhooks/billing; atomic bed allocation (zero double-booking); `NUMERIC(12,2)` INR math.
- **Security & Privacy:** Strict `organization_id` + `property_id` isolation; Argon2id + `HttpOnly` sessions; immutable `audit_logs`; DPDP Act data minimization.
- **Accessibility & UX:** WCAG 2.2 AA target; mobile-first from `320px`; status labels paired with colors; preserve form inputs on error.
- **Backup/DR:** Encrypted backups + WAL archiving targeting RPO ≤ 1h, RTO ≤ 4h.

---

## 6. Open Product Decisions (Pending Management Sign-Off)
1. **Payment Gateway & Fee Policy:** Finalize provider (Razorpay vs. Cashfree) and whether gateway fees are absorbed or passed to residents.
2. **Notification Channels:** Confirm WhatsApp Business API vendor & monthly message allowance per plan tier.
3. **Post-Checkout Retention:** Define exact retention days for resident documents and read-only portal access after checkout.
4. **Pricing & Trial Gate:** Confirm Starter/Pro/Business limits and 14-day trial vs. 1-cycle assisted pilot rules.
