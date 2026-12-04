import Link from "next/link";
import { LoginForm } from "@/features/auth/components/auth-forms";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <Link href="/" className="text-base font-bold text-indigo-700">
          HostelOS
        </Link>
        <h1 className="mt-4 text-xl font-bold text-slate-900">Sign in to your workspace</h1>
        <p className="mt-1 text-xs text-slate-500">
          Manage properties, bed inventory, residents, and billing.
        </p>
        <div className="mt-6">
          <LoginForm />
        </div>
        <p className="mt-4 text-center text-xs text-slate-600">
          New operator?{" "}
          <Link href="/register" className="font-semibold text-indigo-600 hover:underline">
            Register organization
          </Link>
        </p>
      </div>
    </main>
  );
}
