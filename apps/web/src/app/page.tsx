export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-2">
      <h1 className="text-2xl font-semibold">ERP</h1>
      <p className="text-slate-500">
        Каркас готов. API: <code className="rounded bg-slate-200 px-1">/api/health</code>
      </p>
    </main>
  );
}
