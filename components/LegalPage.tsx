import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";

export function LegalPage({
  eyebrow,
  title,
  intro,
  updated,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  updated?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative w-full max-w-full overflow-x-clip">
      <div className="absolute inset-x-0 top-0 -z-10 h-[400px] bg-grid mask-fade-b opacity-50" aria-hidden="true" />
      <div className="absolute left-1/2 top-[-240px] -z-10 h-[460px] w-[min(900px,100vw)] -translate-x-1/2 rounded-full bg-mint/[0.07] blur-[120px]" aria-hidden="true" />

      <div className="mx-auto w-full max-w-5xl min-w-0 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: title }]} />
        <header className="max-w-3xl">
          <span className="eyebrow">{eyebrow}</span>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
            {title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted">{intro}</p>
          {updated && <p className="mt-3 text-xs text-faint">Last updated: {updated}</p>}
        </header>

        <div className="card mt-8 space-y-8 overflow-hidden break-words p-4 text-sm leading-relaxed text-muted sm:p-8">{children}</div>

        <p className="mt-6 text-xs leading-relaxed text-faint">
          Questions about this page? Contact{" "}
          <a href="mailto:support@blackvant.space" className="font-medium text-mint transition-colors hover:underline">
            support@blackvant.space
          </a>{" "}
          or see our <Link href="/about" className="text-mint hover:underline">About page</Link>.
        </p>
      </div>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-xl font-semibold tracking-tight text-white">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}
