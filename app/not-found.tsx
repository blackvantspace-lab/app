import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main-content" className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-6 py-24 text-center">
      <span className="eyebrow">404</span>
      <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">This page drifted off-chart.</h1>
      <p className="mt-4 max-w-md text-base leading-relaxed text-muted">
        The page you’re looking for doesn’t exist or has moved. Head back to the terminal to track live markets.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/" className="btn btn-primary">Go home</Link>
        <Link href="/markets" className="btn btn-ghost">Open markets</Link>
      </div>
    </main>
  );
}
