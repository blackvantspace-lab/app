export function RouteSkeleton({ label = "Loading page" }: { label?: string }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8" role="status" aria-live="polite" aria-label={label}>
      <div className="h-3 w-24 animate-pulse rounded bg-white/10" />
      <div className="mt-5 h-9 w-80 max-w-full animate-pulse rounded bg-white/10" />
      <div className="mt-3 h-4 w-full max-w-2xl animate-pulse rounded bg-white/[0.07]" />
      <div className="mt-2 h-4 w-2/3 max-w-xl animate-pulse rounded bg-white/[0.07]" />
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="card p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="h-4 w-24 animate-pulse rounded bg-white/10" />
              <div className="h-6 w-16 animate-pulse rounded-full bg-white/[0.07]" />
            </div>
            <div className="mt-5 h-7 w-32 animate-pulse rounded bg-white/10" />
            <div className="mt-3 h-3 w-full animate-pulse rounded bg-white/[0.07]" />
            <div className="mt-2 h-3 w-4/5 animate-pulse rounded bg-white/[0.07]" />
          </div>
        ))}
      </div>
      <span className="sr-only">{label}…</span>
    </div>
  );
}
