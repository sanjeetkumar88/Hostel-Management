import Link from "next/link";
import { LoginForm } from "@/features/auth/components/auth-forms";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <Link href="/" className="text-base font-bold text-indigo-700 dark:text-indigo-400">
          HostelOS
        </Link>
        <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-slate-100">
          Sign in to your workspace
        </h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Manage properties, bed inventory, residents, and billing.
        </p>
        <div className="mt-6">
          <LoginForm />
        </div>
        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
          <p className="font-semibold text-slate-700 dark:text-slate-200">Role Portals</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link
              href="/dashboard"
              className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              PG Owner
            </Link>
            <Link
              href="/dashboard/occupancy"
              className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Warden
            </Link>
            <Link
              href="/portal"
              className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Resident Portal
            </Link>
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-slate-600 dark:text-slate-400">
          New operator?{" "}
          <Link href="/register" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
            Register organization
          </Link>
        </p>
      </div>
    </main>
  );
}
