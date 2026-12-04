export default function Loading() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-4 py-16">
      <div className="h-6 w-36 animate-pulse rounded bg-slate-200" />
      <div className="mt-4 h-10 w-72 animate-pulse rounded bg-slate-200" />
      <div className="mt-4 h-20 w-full max-w-2xl animate-pulse rounded bg-slate-200" />
    </main>
  );
}
