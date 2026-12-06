"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json().catch(() => null)) as
        | { message?: string; data?: { redirectTo?: string } }
        | null;
      if (!res.ok) {
        if (res.status === 429) {
          setError(json?.message ?? "Too many login attempts. Please wait a few minutes and try again.");
        } else if (res.status >= 500) {
          setError(json?.message ?? "Server unavailable. Please try again shortly.");
        } else {
          setError(json?.message ?? "Invalid email or password.");
        }
        return;
      }
      router.push(json?.data?.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
          {error}
        </div>
      )}
      <div>
        <label htmlFor="email" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoFocus
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
      </div>
      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
            Password
          </label>
          <button
            type="button"
            onClick={() => setForgotOpen((v) => !v)}
            className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Forgot password?
          </button>
        </div>
        <div className="relative mt-1">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pr-16 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-1 my-1 rounded px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
      </div>
      {forgotOpen && (
        <div role="status" className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">
          Contact your Hostel Administrator or Organization Owner to revoke and re-issue your staff/resident credentials, or reach platform support if you are an Owner.
        </div>
      )}
      <button
        type="submit"
        disabled={pending}
        className="min-h-[44px] w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50"
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [organizationName, setOrganizationName] = useState("");
  const [mode, setMode] = useState("private_hostel");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationName, mode, fullName, email, password }),
      });
      const json = (await res.json().catch(() => null)) as
        | { message?: string; data?: { redirectTo?: string } }
        | null;
      if (!res.ok) {
        if (res.status === 429) {
          setError(json?.message ?? "Too many registration attempts. Please wait before retrying.");
        } else if (res.status >= 500) {
          setError(json?.message ?? "Server unavailable. Please try again shortly.");
        } else {
          setError(json?.message ?? "Registration failed. Please check your details.");
        }
        return;
      }
      router.push(json?.data?.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          {error}
        </div>
      )}
      <div>
        <label htmlFor="orgName" className="block text-xs font-medium text-slate-700">
          Organization / Hostel Name
        </label>
        <input
          id="orgName"
          type="text"
          required
          minLength={2}
          value={organizationName}
          onChange={(e) => setOrganizationName(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
      <div>
        <label htmlFor="mode" className="block text-xs font-medium text-slate-700">
          Accommodation Mode
        </label>
        <select
          id="mode"
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="pg">PG (Paying Guest)</option>
          <option value="private_hostel">Private Hostel</option>
          <option value="college">College / University</option>
          <option value="school">School Boarding</option>
          <option value="enterprise">Co-living / Enterprise</option>
        </select>
      </div>
      <div>
        <label htmlFor="fullName" className="block text-xs font-medium text-slate-700">
          Owner Full Name
        </label>
        <input
          id="fullName"
          type="text"
          required
          minLength={2}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
      <div>
        <label htmlFor="regEmail" className="block text-xs font-medium text-slate-700">
          Email address
        </label>
        <input
          id="regEmail"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
      <div>
        <label htmlFor="regPassword" className="block text-xs font-medium text-slate-700">
          Password (min 8 chars)
        </label>
        <input
          id="regPassword"
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="min-h-[44px] w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {pending ? "Creating organization..." : "Create organization"}
      </button>
    </form>
  );
}
