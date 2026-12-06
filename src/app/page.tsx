import Link from "next/link";

const FEATURES = [
  {
    badge: "Inventory & Occupancy",
    title: "Atomic Bed & Room Control",
    description:
      "Organize Buildings, Blocks, Floors, Room Types, and individual Beds. Every bed tracks Vacant, Occupied, Reserved, Cleaning, and Maintenance states with database-level overlap protection.",
  },
  {
    badge: "Billing & Payments",
    title: "Razorpay Online + Cash Collection",
    description:
      "Generate monthly rent cycles without duplicates, accept UPI, Cards, and NetBanking via Razorpay Checkout, or record offline Cash/UPI with UTR references and printable PDF receipts.",
  },
  {
    badge: "Spreadsheet Migration",
    title: "Bulk CSV Import (Active & Historical)",
    description:
      "Upload your existing rooms, beds, current students, and past checked-out resident history directly from CSV sheets with dry-run error previews before committing.",
  },
  {
    badge: "Role-Scoped Portals",
    title: "Separate PG Owner & Warden Access",
    description:
      "Owners get full portfolio, billing, expense, and staff controls. Wardens get a focused workspace to transfer beds, settle checkouts, view dues, collect cash, and resolve tickets.",
  },
  {
    badge: "Financial Integrity",
    title: "Deposits Separated from Revenue",
    description:
      "Append-only INR ledgers keep security deposit liabilities separate from rental income. Settle move-outs with itemized damage deductions and instant bed release to Cleaning.",
  },
  {
    badge: "Operations & KYC",
    title: "Resident KYC & Maintenance Desk",
    description:
      "Store and verify resident ID proofs and rental agreements securely, broadcast property announcements, and track maintenance tickets from Open to Resolved.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Create Property & Beds",
    detail: "Add buildings, floors, and rooms manually or import your entire room & bed sheet via CSV in seconds.",
  },
  {
    step: "02",
    title: "Onboard or Import Residents",
    detail: "Migrate active residents, opening dues, and historical checked-out stays with dry-run validation.",
  },
  {
    step: "03",
    title: "Collect Rent & Issue Receipts",
    detail: "Run monthly billing cycles, collect via Razorpay or Cash, and print/share instant receipts.",
  },
  {
    step: "04",
    title: "Manage Transfers & Checkouts",
    detail: "Invite Wardens to handle room changes, maintenance, and deposit settlements cleanly.",
  },
];

const FAQS = [
  {
    q: "Can we import our existing Excel / Google Sheets student and room data?",
    a: "Yes. Export your sheet as CSV and use Bulk Import to create buildings, blocks, floors, rooms, and beds, as well as active residents, opening balances, and historical checked-out stays.",
  },
  {
    q: "Can a Warden change a student's bed and collect cash?",
    a: "Yes. Wardens can transfer residents between vacant beds, process checkout settlements, view pending dues, and record Cash/UPI payments — while Owner-only settings, staff management, and expense writes remain restricted.",
  },
  {
    q: "How do you prevent double-booking a bed?",
    a: "Bed allocations use PostgreSQL row-level locking and exclusion constraints so two staff members can never assign the same bed for overlapping dates.",
  },
  {
    q: "Do you support both online payments and cash?",
    a: "Yes. Staff can initiate Razorpay UPI/Card/NetBanking checkouts with signature verification and on-demand sync, or record offline Cash/Bank/UPI payments with receipt numbers.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-indigo-700">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-extrabold text-white">
              HO
            </span>
            HostelOS
          </Link>
          <nav aria-label="Public navigation" className="flex items-center gap-2 sm:gap-4">
            <a
              href="#features"
              className="hidden rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 md:inline-block"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hidden rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 md:inline-block"
            >
              How It Works
            </a>
            <Link
              href="/pricing"
              className="rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              Pricing
            </Link>
            <Link
              href="/login"
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="min-h-[40px] rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Start free
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="border-b border-slate-200 bg-gradient-to-b from-white to-slate-50">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                India-First Hostel &amp; PG Operations Platform
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-tight">
                Run your PG &amp; Hostel without Excel chaos, double bookings, or missed rent.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Replace scattered spreadsheets and paper registers with atomic bed inventory,
                transparent INR ledgers, Razorpay UPI &amp; cash reconciliation, CSV migration,
                and separate PG Owner and Warden portals.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/register"
                  className="inline-flex min-h-[44px] items-center rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
                >
                  Create your organization
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Sign in to Workspace
                </Link>
              </div>

              <div className="mt-8 grid grid-cols-2 gap-3 border-t border-slate-200 pt-6 text-xs text-slate-600 sm:grid-cols-4">
                <div>
                  <p className="font-bold text-slate-900">Zero Double-Bookings</p>
                  <p>PostgreSQL GiST bed locks</p>
                </div>
                <div>
                  <p className="font-bold text-slate-900">Razorpay + Cash</p>
                  <p>Instant receipts &amp; sync</p>
                </div>
                <div>
                  <p className="font-bold text-slate-900">CSV Sheet Import</p>
                  <p>Rooms &amp; historical stays</p>
                </div>
                <div>
                  <p className="font-bold text-slate-900">Owner + Warden</p>
                  <p>Role-scoped permissions</p>
                </div>
              </div>
            </div>

            {/* Live Command Center Preview Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                      Sample Command Center Preview
                    </p>
                    <p className="text-sm font-bold text-slate-900">Sunrise Residency (Sample Data)</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    Illustrative
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <p className="text-[11px] font-medium uppercase text-slate-500">Occupancy</p>
                    <p className="mt-1 text-xl font-bold text-slate-900">94.2%</p>
                    <p className="text-xs text-emerald-700">182 / 193 beds occupied</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <p className="text-[11px] font-medium uppercase text-slate-500">This Month</p>
                    <p className="mt-1 text-xl font-bold text-slate-900">₹14,85,000</p>
                    <p className="text-xs text-indigo-700">UPI + Cash reconciled</p>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">Room 201 · Wing East (3-Sharing)</p>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-2 text-indigo-800">
                      <p className="font-mono font-bold">201-A</p>
                      <p className="text-[11px]">Occupied</p>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-emerald-800">
                      <p className="font-mono font-bold">201-B</p>
                      <p className="text-[11px]">Vacant</p>
                    </div>
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-amber-800">
                      <p className="font-mono font-bold">201-C</p>
                      <p className="text-[11px]">Cleaning</p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs text-white">
                  <span>INV-202612 · Meera Nair</span>
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-semibold text-emerald-300">
                    Paid ₹9,500
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pain Points vs Solution */}
        <section className="mx-auto max-w-6xl px-4 py-14">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-bold uppercase text-rose-600">Before HostelOS</p>
              <h2 className="mt-1 text-base font-bold text-slate-900">Missed Rent &amp; Unmatched UPI</h2>
              <p className="mt-2 text-sm text-slate-600">
                Chasing screenshots on WhatsApp, forgetting who paid partially, and mixing security deposits with monthly profit.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-bold uppercase text-rose-600">Before HostelOS</p>
              <h2 className="mt-1 text-base font-bold text-slate-900">Bed Confusion &amp; Transfers</h2>
              <p className="mt-2 text-sm text-slate-600">
                Two wardens promising the same vacant bed, or losing track of room shifts and move-out cleaning status.
              </p>
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-5">
              <p className="text-xs font-bold uppercase text-indigo-700">With HostelOS</p>
              <h2 className="mt-1 text-base font-bold text-slate-900">Single Source of Truth</h2>
              <p className="mt-2 text-sm text-slate-700">
                Every allocation, transfer, cash receipt, Razorpay payment, and deposit refund is atomic, auditable, and scoped per property.
              </p>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="border-y border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Built for 30 to 300+ Bed Properties
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Everything you need from bed setup to checkout settlement
              </h2>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <article
                  key={f.title}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-6 transition hover:border-indigo-200 hover:bg-white"
                >
                  <span className="inline-block rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                    {f.badge}
                  </span>
                  <h3 className="mt-3 text-base font-bold text-slate-900">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Fast Onboarding
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Go live with your existing PG data in 4 steps
            </h2>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.step} className="rounded-xl border border-slate-200 bg-white p-5">
                <span className="font-mono text-sm font-bold text-indigo-600">{s.step}</span>
                <h3 className="mt-2 text-base font-bold text-slate-900">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{s.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Portals & Roles */}
        <section className="border-y border-slate-200 bg-slate-900 py-16 text-white">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Dedicated portals for every level of your operation
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              Strict role-based access control ensures staff only see what they need to do their job.
            </p>

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-6">
                <p className="text-xs font-semibold uppercase text-indigo-300">PG Owner Portal</p>
                <h3 className="mt-2 text-lg font-bold">Full Portfolio Control</h3>
                <ul className="mt-3 space-y-1.5 text-sm text-slate-300">
                  <li>• Multi-property setup &amp; CSV imports</li>
                  <li>• Monthly billing runs &amp; expense tracking</li>
                  <li>• Staff invites, role &amp; property scoping</li>
                  <li>• Real-time cashflow &amp; overdue reports</li>
                </ul>
              </div>
              <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-6">
                <p className="text-xs font-semibold uppercase text-emerald-300">Warden Portal</p>
                <h3 className="mt-2 text-lg font-bold">Daily Hostel Operations</h3>
                <ul className="mt-3 space-y-1.5 text-sm text-slate-300">
                  <li>• Bed allocations &amp; instant room transfers</li>
                  <li>• View student dues &amp; collect cash payments</li>
                  <li>• Checkout &amp; security deposit settlements</li>
                  <li>• Maintenance ticket triage &amp; updates</li>
                </ul>
              </div>
              <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-6">
                <p className="text-xs font-semibold uppercase text-amber-300">Platform Super Admin</p>
                <h3 className="mt-2 text-lg font-bold">SaaS Tenant Governance</h3>
                <ul className="mt-3 space-y-1.5 text-sm text-slate-300">
                  <li>• Provision new PG organizations &amp; owners</li>
                  <li>• Manage Starter, Pro &amp; Enterprise plans</li>
                  <li>• Track bed &amp; property quota utilization</li>
                  <li>• Enforce grace periods &amp; account status</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Frequently Asked Questions
          </h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {FAQS.map((item) => (
              <div key={item.q} className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-bold text-slate-900">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-16">
          <div className="rounded-2xl bg-indigo-600 px-6 py-10 text-white sm:px-10 sm:py-12">
            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div>
                <h2 className="text-2xl font-bold sm:text-3xl">
                  Ready to modernize your Hostel or PG?
                </h2>
                <p className="mt-2 max-w-xl text-sm text-indigo-100">
                  Start with a 14-day free trial, import your existing beds &amp; residents via CSV,
                  and go live in minutes.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/register"
                  className="inline-flex min-h-[44px] items-center rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  Start Free Trial
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-indigo-300 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
                >
                  View Pricing
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} HostelOS · India-First Hostel &amp; PG Management</p>
          <div className="flex flex-wrap gap-4">
            <Link href="/pricing" className="hover:text-slate-800">
              Pricing
            </Link>
            <Link href="/login" className="hover:text-slate-800">
              Sign in
            </Link>
            <Link href="/register" className="hover:text-slate-800">
              Register
            </Link>
            <Link href="/dashboard" className="hover:text-slate-800">
              Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
