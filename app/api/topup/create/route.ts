import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * STUB (Phase 3): Top-up order creation.
 * Payments are NOT enabled yet. This endpoint validates auth and returns a
 * clear "not enabled" response. When payments are enabled, this should:
 * - run server-side only
 * - create a pending topup_orders row
 * - create a payment provider session
 * - never trust client-supplied amount/credits without server validation
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Parse body only to validate shape; no order is created.
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    // ignore
  }
  void body;

  return NextResponse.json(
    {
      ok: false,
      error: "Payments are not enabled yet.",
      message:
        "Top-up creation is a stub in Phase 3. No order was created and no charge was made.",
    },
    { status: 501 },
  );
}
