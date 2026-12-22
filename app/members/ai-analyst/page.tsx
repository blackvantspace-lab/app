import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { AiChat } from "@/components/AiChat";

export const metadata: Metadata = { title: "BVsmart Analysis" };

export default function MembersAiAnalystPage() {
  return (
    <div className="w-full max-w-full min-w-0 space-y-5">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "BVsmart Analysis" }]} />
      <div>
        <p className="eyebrow">BVsmart Analysis</p>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">BVsmart Analysis</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Ask BlackVant about any instrument, setup, or market condition. Analysis is technical and for information only — not financial advice.
        </p>
        <p className="mt-2 max-w-2xl text-xs leading-relaxed text-faint">
          Analytical and educational software only. Not financial advice. Trading involves risk.
        </p>
      </div>
      <div className="min-h-[560px]">
        <AiChat />
      </div>
    </div>
  );
}
