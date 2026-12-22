import Link from "next/link";
import { NavIcon, type NavIconName } from "./MembersNav";

export function ComingSoon({
  icon,
  title,
  description,
}: {
  icon: NavIconName;
  title: string;
  description: string;
}) {
  return (
    <div className="w-full max-w-full min-w-0">
      <div className="mb-6">
        <p className="eyebrow">Members area</p>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h1>
      </div>
      <div className="card relative w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-10">
        <div className="pointer-events-none absolute right-0 top-0 h-56 w-56 rounded-full bg-mint/10 blur-3xl" />
        <div className="relative max-w-xl">
          <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-mint/25 bg-mint/10 text-mint">
            <NavIcon name={icon} className="h-6 w-6" />
          </div>
          <span className="mb-4 inline-flex rounded-full border border-amber/25 bg-amber/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-amber">
            Coming soon
          </span>
          <p className="mt-3 break-words text-base leading-relaxed text-muted">{description}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/members" className="btn btn-primary !py-2.5">
              Back to dashboard
            </Link>
            <Link href="/markets" className="btn btn-ghost !py-2.5">
              Explore markets
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
