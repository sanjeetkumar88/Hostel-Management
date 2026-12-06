import Link from "next/link";
import { LoginForm } from "@/features/auth/components/auth-forms";

export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-b from-sky-200 via-sky-100 to-indigo-50 px-4 py-10 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950">
      {/* Subtle Illustrated Hostel Skyline Backdrop */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 320"
        className="pointer-events-none absolute inset-x-0 bottom-0 w-full text-sky-200/70 dark:text-slate-800/60"
        preserveAspectRatio="none"
      >
        <path
          fill="currentColor"
          d="M0,256L60,256L60,160L140,160L140,256L180,256L180,112L280,112L280,256L330,256L330,176L430,176L430,256L480,256L480,128L580,128L580,256L640,256L640,192L740,192L740,256L800,256L800,96L920,96L920,256L980,256L980,160L1080,160L1080,256L1140,256L1140,120L1260,120L1260,256L1320,256L1320,180L1440,180L1440,320L0,320Z"
        />
      </svg>

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/80 bg-white p-7 text-center shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-9">
        <Link href="/" className="inline-flex items-center justify-center gap-2 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-extrabold text-white shadow-xs">
            HO
          </span>
          <span>HostelOS</span>
        </Link>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
          Welcome Back!
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Sign in to continue to HostelOS.
        </p>

        <div className="mt-5 inline-flex items-center rounded-full bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
          <span className="rounded-full bg-indigo-600 px-4 py-1.5 text-white shadow-xs">
            Email &amp; Password
          </span>
          <Link
            href="/register"
            className="rounded-full px-4 py-1.5 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            New PG Setup
          </Link>
        </div>

        <div className="mt-5">
          <LoginForm />
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Role Portals
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2 text-xs">
            <Link
              href="/dashboard"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              PG Owner
            </Link>
            <Link
              href="/dashboard/occupancy"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Warden
            </Link>
            <Link
              href="/portal"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Resident Portal
            </Link>
          </div>
        </div>

        <p className="mt-5 text-xs text-slate-600 dark:text-slate-400">
          New to HostelOS?{" "}
          <Link href="/register" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
            Register organization
          </Link>
        </p>

        <p className="mt-4 text-[11px] text-slate-400">
          © {new Date().getFullYear()} HostelOS · India-First Hostel &amp; PG Operations
        </p>
      </div>
    </main>
  );
}
