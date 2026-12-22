import { NextResponse } from "next/server";

/**
 * STUB (Phase 3): Payment provider webhook.
 * Payments are NOT enabled yet.
 *
 * When enabling payments, this MUST:
 * - verify the provider signature using a server-only secret
 * - check idempotency via public.processed_events (provider,event_id)
 * - credit wallets via trusted server-side/service-role logic ONLY
 * - write an immutable wallet_ledger entry and mark topup_orders paid atomically
 * - never trust client-side balance updates
 */
export async function POST(_request: Request) {
  // Intentionally no side effects.
  return NextResponse.json(
    {
      ok: true,
      stub: true,
      message: "Payment webhook stub received. Payments are not enabled; no action taken.",
    },
    { status: 200 },
  );
}

export async function GET() {
  return NextResponse.json({ ok: true, stub: true, message: "Payment webhook stub endpoint." });
}
