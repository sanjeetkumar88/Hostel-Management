import Link from "next/link";

export const revalidate = 3600; // ISR: regenerate every 1 hour

const PLANS = [
  {
    name: "Free",
    price: "₹0",
    period: "/month",
    scope: "Up to 10 beds · 1 property",
    features: ["Core bed & resident records", "Basic rent tracking", "Data export"],
  },
  {
    name: "Starter",
    price: "₹399",
    period: "/month",
    scope: "Up to 50 beds · 1 property",
    features: ["Recurring billing & PDFs", "Resident portal", "UPI & offline payments", "Maintenance tickets"],
  },
  {
    name: "Professional",
    price: "₹999",
    period: "/month",
    scope: "Up to 200 beds · 3 properties",
    features: ["Everything in Starter", "Property-scoped staff roles", "Financial reports & exports"],
    highlighted: true,
  },
  {
    name: "Business",
    price: "₹2,499",
    period: "/month",
    scope: "Up to 750 beds · 10 properties",
    features: ["Portfolio analytics", "Approval controls", "Priority onboarding support"],
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="text-lg font-bold tracking-tight text-indigo-700">
            HostelOS
          </Link>
          <Link href="/login" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <h1 className="text-3xl font-bold text-slate-900">Transparent Plans (Pilot Pricing)</h1>
        <p className="mt-2 text-sm text-slate-600">
          Resident and guardian access is always free. Prices exclude applicable taxes.
        </p>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col justify-between rounded-xl border bg-white p-6 shadow-xs ${
                plan.highlighted ? "border-indigo-500 ring-1 ring-indigo-500" : "border-slate-200"
              }`}
            >
              <div>
                <h2 className="text-base font-semibold text-slate-900">{plan.name}</h2>
                <p className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-slate-900">{plan.price}</span>
                  <span className="text-xs text-slate-500">{plan.period}</span>
                </p>
                <p className="mt-1 text-xs font-medium text-indigo-700">{plan.scope}</p>
                <ul className="mt-4 space-y-2 text-xs text-slate-600">
                  {plan.features.map((f) => (
                    <li key={f}>• {f}</li>
                  ))}
                </ul>
              </div>
              <Link
                href="/register"
                className="mt-6 block rounded-lg bg-indigo-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Get started
              </Link>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
