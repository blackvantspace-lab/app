import type { Metadata } from "next";
import { ComingSoon } from "@/components/members/ComingSoon";

export const metadata: Metadata = { title: "Signals" };

export default function SignalsPage() {
  return (
    <ComingSoon
      icon="signals"
      title="Signals"
      description="A personalised signal feed is coming here — real-time BlackVant signals filtered to your markets, timeframes, and risk preferences. This section is not active in Phase 1."
    />
  );
}
