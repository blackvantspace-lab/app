export default function MembersLoading() {
  return (
    <div className="w-full max-w-full min-w-0 space-y-6" role="status" aria-live="polite" aria-label="Loading member workspace">
      <div className="card p-6 sm:p-8">
        <div className="h-3 w-28 animate-pulse rounded bg-white/10" />
        <div className="mt-4 h-8 w-64 max-w-full animate-pulse rounded bg-white/10" />
        <div className="mt-3 h-4 w-full max-w-xl animate-pulse rounded bg-white/[0.07]" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card p-5">
            <div className="h-3 w-24 animate-pulse rounded bg-white/10" />
            <div className="mt-4 h-7 w-28 animate-pulse rounded bg-white/10" />
            <div className="mt-3 h-3 w-full animate-pulse rounded bg-white/[0.07]" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
