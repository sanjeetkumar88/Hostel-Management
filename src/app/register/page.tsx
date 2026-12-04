import Link from "next/link";
import { RegisterForm } from "@/features/auth/components/auth-forms";

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <Link href="/" className="text-base font-bold text-indigo-700">
          HostelOS
        </Link>
        <h1 className="mt-4 text-xl font-bold text-slate-900">Create your hostel organization</h1>
        <p className="mt-1 text-xs text-slate-500">
          Set up your first property, rooms, and beds in minutes.
        </p>
        <div className="mt-6">
          <RegisterForm />
        </div>
        <p className="mt-4 text-center text-xs text-slate-600">
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-indigo-600 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
