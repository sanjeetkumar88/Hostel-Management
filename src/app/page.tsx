export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-4 py-16">
      <span className="mb-3 inline-block w-fit rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
        Phase 1 Commercial MVP
      </span>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
        Hostel Management System
      </h1>
      <p className="mt-4 max-w-2xl text-base text-slate-600">
        Single reliable operational and financial record for beds, residents, recurring billing,
        UPI/offline payments, deposit settlements, and maintenance.
      </p>
    </main>
  );
}
