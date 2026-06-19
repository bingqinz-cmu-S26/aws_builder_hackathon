import { NextResponse } from "next/server";
import { getMemoryInsight } from "@/lib/insights";
import { fallbackFollowUp, normalizeMemory, type MemoryCard } from "@/lib/memory";
import { nebiusChat } from "@/lib/nebius";

export async function POST(request: Request) {
  const body = (await request.json()) as { memory?: MemoryCard; ask?: string };
  if (!body.memory) return NextResponse.json({ error: "memory is required" }, { status: 400 });
  const memory = normalizeMemory(body.memory);
  const insight = getMemoryInsight(memory);

  try {
    const message = await nebiusChat(
      [
        {
          role: "system",
          content:
            "Write a warm, specific follow-up message after a startup or hackathon conversation. Keep it under 120 words. Use only the supplied relationship memory. Do not add fake details."
        },
        {
          role: "user",
          content: JSON.stringify({ memory, insight, request: body.ask || "Write a useful follow-up." })
        }
      ],
      { temperature: 0.45, maxTokens: 360 }
    );
    return NextResponse.json({ message, source: "nebius" });
  } catch (error) {
    return NextResponse.json({
      message: insight.outreachDraft || fallbackFollowUp(memory),
      source: "fallback",
      warning: error instanceof Error ? error.message : "AI follow-up failed"
    });
  }
}
