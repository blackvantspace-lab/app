import type { Metadata } from "next";
import { AiChat } from "@/components/AiChat";

export const metadata: Metadata = { title: "AI Analyst" };

export default function MembersAiAnalystPage() {
  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Members terminal</p>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">AI Analyst</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Ask BlackVant about any instrument, setup, or market condition. Analysis is technical and for information only — not financial advice.
        </p>
      </div>
      <div className="min-h-[560px]">
        <AiChat />
      </div>
    </div>
  );
}
