"use client";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main-content" className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-6 py-24 text-center">
      <span className="eyebrow">Something went wrong</span>
      <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
        This view could not load.
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
        A temporary issue interrupted the page. Try again, or return to the BlackVant home page.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={reset} className="btn btn-primary">
          Try again
        </button>
        <a href="/" className="btn btn-ghost">
          Back to home
        </a>
      </div>
    </main>
  );
}
