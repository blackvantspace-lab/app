import { NextResponse } from "next/server";
import { answerQuestion } from "@/lib/ai";

export const dynamic = "force-dynamic";

/**
 * POST /api/ai  { "message": "Analyse BTCUSD" }
 * Returns { reply, engine } where engine is "llm" (OPENAI_API_KEY set) or "rules".
 */
export async function POST(request: Request) {
  let body: { message?: unknown };
  try {
    body = (await request.json()) as { message?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) {
    return NextResponse.json({ error: "message is required" }, { status: 400 });
  }
  if (message.length > 1000) {
    return NextResponse.json({ error: "message is too long (max 1000 characters)" }, { status: 400 });
  }

  try {
    const result = await answerQuestion(message);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: "The analyst is unavailable right now", detail: error instanceof Error ? error.message : "unknown" },
      { status: 500 },
    );
  }
}
