import Link from "next/link";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="relative w-full max-w-full min-h-[calc(100vh-6rem)] overflow-x-clip">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-[0.35]" />
      <div className="pointer-events-none absolute left-1/2 top-[-10%] h-[520px] w-[min(820px,100vw)] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0, 229, 204,0.16),transparent_65%)] blur-2xl" />
      <div className="relative mx-auto flex w-full max-w-7xl min-w-0 justify-center px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-20">
        <div className="w-full min-w-0 max-w-md">
          <div className="mb-8 flex justify-center">
            <BlackVantLogo variant="full" />
          </div>
          <div className="card w-full max-w-full min-w-0 break-words p-4 sm:p-8">
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>
            <div className="mt-7">{children}</div>
          </div>
          <div className="mt-5 text-center text-sm text-muted">{footer}</div>
          <p className="mt-6 text-center text-xs text-faint">
            <Link href="/" className="transition-colors hover:text-mint">
              ← Back to BlackVant
            </Link>
          </p>
          <p className="mt-3 text-center text-xs text-muted">
            Need help? Contact{" "}
            <a
              href="mailto:support@blackvant.space"
              className="font-medium text-mint transition-colors hover:underline focus-visible:underline"
            >
              support@blackvant.space
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

export function Field({
  label,
  name,
  type = "text",
  autoComplete,
  placeholder,
  required = true,
}: {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">
        {label}
      </span>
      <input
        name={name}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required={required}
        className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm"
      />
    </label>
  );
}

export function FormAlert({ error, message }: { error?: string; message?: string }) {
  if (error) {
    return (
      <div role="alert" className="w-full max-w-full break-words rounded-xl border border-bear/30 bg-bear/10 px-4 py-3 text-sm text-[#ff9aaa]">
        {error}
      </div>
    );
  }
  if (message) {
    return (
      <div role="status" className="w-full max-w-full break-words rounded-xl border border-mint/25 bg-mint/10 px-4 py-3 text-sm text-mint">
        {message}
      </div>
    );
  }
  return null;
}
