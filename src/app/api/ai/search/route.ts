import { NextResponse } from "next/server";
import { getMemoryInsight, getMemoryProfile } from "@/lib/insights";
import { fallbackSearchAnswer, normalizeMemory, rankMemories, type MemoryCard } from "@/lib/memory";
import { nebiusChat } from "@/lib/nebius";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    query?: string;
    memories?: MemoryCard[];
  };
  const query = body.query?.trim() || "";
  if (!query) return NextResponse.json({ error: "query is required" }, { status: 400 });

  const memories = (body.memories ?? []).map((memory) => normalizeMemory(memory));
  const requestedLimit = requestedPeopleLimit(query);
  const matches = rankMemories(query, memories, requestedLimit);
  const candidates = matches.length ? matches : memories.slice(0, 8).map((memory) => ({ memory, score: 0, reason: "Planning candidate" }));
  try {
    const answer = await nebiusChat(
      [
        {
          role: "system",
          content:
            "You answer questions about people the user met at events. Be concise, concrete, and only use the supplied memories. Use exact name fields only; do not invent separate people from notes. The UI shows the full retrieved shortlist separately, so do not enumerate every candidate. For recommendation or invite-planning questions, give a 2-4 sentence strategy summary, mention up to three strongest names, and say the rest are in the shortlist. If the user asks about personal hangouts such as coffee, dinner, or a walk, use personal_hook and social_invite, keep it respectful, and suggest low-pressure invites. Do not suggest hiking unless it appears in the user's current question. If the user asks about career fairs or companies, recommend companies through the people who work there and explain the company_invite_fit plus whom to contact. Use explicit tags such as Women Builder, Founder, VC, HR, Agentic Workflow, Physical AI, and Community when present. Do not infer gender or identity attributes from names; for women-focused events, use the explicit Women Builder tag when available, otherwise recommend based on builder relevance and state that gender data is not explicit. If speech recognition says 'women overnight', treat it as 'women builder night' when the intent is inviting people. Return plain text."
        },
        {
          role: "user",
          content: JSON.stringify({
            question: query,
            candidate_memories: candidates.map(({ memory, reason }) => {
              const insight = getMemoryInsight(memory);
              const profile = getMemoryProfile(memory);
              return {
                name: memory.name,
                role: memory.role,
                company: memory.company,
                profile,
                project: memory.project,
                background: memory.background,
                relevance: memory.relevance,
                follow_up: memory.follow_up,
                follow_up_date: memory.follow_up_date,
                talked_about: insight.talkedAbout,
                important_detail: insight.important,
                next_plan: insight.nextPlan,
                relationship_value: insight.relationshipValue,
                fit_score: insight.score,
                linkedin_url: memory.linkedin_url,
                event: memory.event
                  ? {
                      title: memory.event.title,
                      location: memory.event.location,
                      host: memory.event.host,
                      starts_at: memory.event.starts_at
                    }
                  : undefined,
                event_name: memory.event_name,
                tags: memory.tags,
                match_reason: reason
              };
            })
          })
        }
      ],
      { temperature: 0.25, maxTokens: 260 }
    );
    return NextResponse.json({ answer, matches: candidates });
  } catch (error) {
    return NextResponse.json({
      answer: fallbackSearchAnswer(query, candidates),
      matches: candidates,
      warning: error instanceof Error ? error.message : "AI search failed"
    });
  }
}

function requestedPeopleLimit(query: string) {
  const lower = query.toLowerCase();
  if (/\b(career fair|company|companies|sponsor|employer|recruiting)\b/.test(lower)) return 10;
  const digit = lower.match(/\b(\d{1,2})\s*(?:people|persons|contacts|guests|builders|founders)?\b/);
  if (digit) return clampLimit(Number.parseInt(digit[1], 10));
  const words: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12
  };
  const word = Object.entries(words).find(([name]) => new RegExp(`\\b${name}\\b`).test(lower));
  return clampLimit(word?.[1] ?? 5);
}

function clampLimit(value: number) {
  if (!Number.isFinite(value)) return 5;
  return Math.max(1, Math.min(12, value));
}
