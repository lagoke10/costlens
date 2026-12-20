import { NextResponse } from "next/server";

export async function GET() {
  const hasAiKey = Boolean(
    process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY
  );
  return NextResponse.json({
    ok: true,
    service: "CostLens",
    engine: "deterministic-ts-v1",
    extractionMode: hasAiKey ? "live_ai_and_parser" : "deterministic_parser",
  });
}
