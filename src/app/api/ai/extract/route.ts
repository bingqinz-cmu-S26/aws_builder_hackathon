import { NextResponse } from "next/server";
import { fallbackExtractMemory, normalizeMemory } from "@/lib/memory";
import { nebiusChat, parseJsonObject } from "@/lib/nebius";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    rawNote?: string;
    eventName?: string;
    eventId?: string;
    linkedinUrl?: string;
  };
  const rawNote = body.rawNote?.trim() || "";
  if (!rawNote) return NextResponse.json({ error: "rawNote is required" }, { status: 400 });

  try {
    const content = await nebiusChat(
      [
        {
          role: "system",
          content:
            [
              "Extract a relationship memory from an event note. Return strict JSON only.",
              "Top-level keys: name, role, company, project, background, relevance, follow_up, follow_up_date, tags, identity, school, location, channels, event_context, interests, needs, offers, consent, memory_summary, talked_about, important_detail, next_plan, relationship_value, personal_hook, social_invite, company_invite_fit, outreach_draft, fit_score.",
              "tags must be short reusable filter labels such as Founder, Builder, Engineer, VC, HR, Voice AI, Multimodal AI, Agentic Workflow, Physical AI, Community, Hackathon, DevTools, Healthcare, Finance, Hiring, TikTok.",
              "Use 5-8 tags when the note supports them. Include explicit tool/company tags such as Vapi, Nebius, TikTok, and AutoByteus when useful for retrieval.",
              "project should include the target user and stack/tools if stated. background should include school, current company, and solo/team status when stated. relevance should be an actionable sentence explaining why this person matters to the user's product, event, hiring, fundraising, or partnership goal.",
              "next_plan should include timing, action, and place if stated. personal_hook and social_invite should capture only personal/community interests explicitly stated in the note, such as coffee walks, hackathons, or builder events when those exact ideas appear.",
              "Preserve specific facts from the note: school, current company, project audience, stack/tools, solo/team status, personal interests, event habits, location for follow-up, and the exact follow-up timing.",
              "Do not invent facts. Do not infer gender or identity beyond explicit statements in the note. If a field is unknown, use an empty string or omit it."
            ].join(" ")
        },
        {
          role: "user",
          content: JSON.stringify({
            event_name: body.eventName || "Multimodal AI Hackathon",
            linkedin_url: body.linkedinUrl || "",
            raw_note: rawNote
          })
        }
      ],
      { json: true, temperature: 0.2, maxTokens: 550 }
    );
    const extracted = parseJsonObject<Partial<ReturnType<typeof fallbackExtractMemory>>>(content);
    const rawPayload = { source: "nebius", ...extracted, extracted };
    const memory = normalizeMemory({
      ...extracted,
      event_id: body.eventId,
      raw_note: rawNote,
      event_name: body.eventName,
      linkedin_url: body.linkedinUrl,
      raw_payload: rawPayload
    });
    return NextResponse.json({ memory, source: "nebius" });
  } catch (error) {
    const memory = { ...fallbackExtractMemory(rawNote, body.eventName, body.linkedinUrl), event_id: body.eventId };
    return NextResponse.json({
      memory,
      source: "fallback",
      warning: error instanceof Error ? error.message : "AI extraction failed"
    });
  }
}
