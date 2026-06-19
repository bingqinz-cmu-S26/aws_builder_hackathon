import type { MemoryCard, SearchMatch } from "@/lib/memory";
import { getMemoryInsight, getMemoryProfile } from "@/lib/insights";

export function buildStats(memories: MemoryCard[]) {
  const includes = (word: string) =>
    memories.filter((memory) => `${memory.tags.join(" ")} ${memory.relevance} ${memory.raw_note}`.toLowerCase().includes(word)).length;
  const hasTag = (memory: MemoryCard, tagName: string) => memory.tags.some((tag) => tag.toLowerCase().includes(tagName));
  return {
    withLinkedIn: memories.filter((memory) => memory.linkedin_url).length,
    partner: includes("partner"),
    investor: includes("investor"),
    user: includes("user"),
    followUps: memories.filter((memory) => memory.follow_up).length,
    warmTies: memories.filter(
      (memory) =>
        hasTag(memory, "women builder") ||
        hasTag(memory, "community") ||
        hasTag(memory, "founder") ||
        hasTag(memory, "vc") ||
        hasTag(memory, "hr")
    ).length
  };
}

export function buildVapiMemoryContext(memories: MemoryCard[], eventName: string) {
  const cards = selectVapiContextMemories(memories).map((memory, index) => {
    const insight = getMemoryInsight(memory);
    const profile = getMemoryProfile(memory);
    const details = [
      `name=${memory.name}`,
      memory.role ? `role=${memory.role}` : "",
      memory.company ? `company=${memory.company}` : "",
      profile.school ? `school=${profile.school}` : "",
      profile.location ? `location=${profile.location}` : "",
      memory.project ? `project=${memory.project}` : "",
      memory.relevance ? `relevance=${memory.relevance}` : "",
      memory.follow_up ? `follow_up=${memory.follow_up}` : "",
      insight.talkedAbout ? `talked_about=${insight.talkedAbout}` : "",
      insight.important ? `important_detail=${insight.important}` : "",
      insight.nextPlan ? `next_plan=${insight.nextPlan}` : "",
      insight.relationshipValue ? `relationship_value=${insight.relationshipValue}` : "",
      profile.interests ? `interests=${profile.interests}` : "",
      profile.needs ? `needs=${profile.needs}` : "",
      profile.offers ? `offers=${profile.offers}` : "",
      profile.personalHook ? `personal_hook=${profile.personalHook}` : "",
      profile.socialInvite ? `social_invite=${profile.socialInvite}` : "",
      profile.companyInviteFit ? `company_invite_fit=${profile.companyInviteFit}` : "",
      profile.eventContext ? `event_context=${profile.eventContext}` : "",
      memory.linkedin_url ? `linkedin=${memory.linkedin_url}` : "",
      memory.event?.title ? `event=${memory.event.title}` : memory.event_name ? `event=${memory.event_name}` : "",
      memory.event?.location ? `event_location=${memory.event.location}` : "",
      memory.event?.host ? `event_host=${memory.event.host}` : "",
      memory.tags.length ? `tags=${memory.tags.join(", ")}` : ""
    ].filter(Boolean);
    return `${index + 1}. ${details.join("; ")}`;
  });

  return [
    "You are RecallMe, a relationship memory copilot for builders.",
    `Current event: ${eventName}.`,
    "Use only the contact memories below. If asked to plan an event, recommend specific people and explain why they fit.",
    "Use the exact name field for each contact. Do not create new people from notes. Do not infer gender or identity attributes unless explicitly recorded.",
    "If the user asks who to invite, who should attend, who might come, or who is good for a women builder event/night, use Women Builder, Community, Founder, HR, VC, Builder, and Engineer tags to recommend named contacts.",
    "Speech recognition may turn 'women builder night' into 'women overnight' or similar. Treat that as a women builder invite-planning question when the user asks who should attend or come.",
    "For women-focused events, use explicit Women Builder tags when available. Otherwise recommend based on builder/community relevance and say gender data is not explicit.",
    "Do not say there are no memory cards unless the Contact memories section is empty. If unsure, recommend the strongest matches from the provided memories.",
    "Keep spoken answers short and practical: say 3-5 names, one reason each, and mention that the full shortlist is on screen.",
    "Contact memories:",
    cards.length ? cards.join("\n") : "No saved memories yet."
  ].join("\n");
}

export function buildVapiRetrievalMessage(query: string, answer: string, matches: SearchMatch[]) {
  const topMatches = matches.slice(0, 8).map(({ memory, score }) => {
    const insight = getMemoryInsight(memory);
    const profile = getMemoryProfile(memory);
    return [
      memory.name,
      memory.role ? `${memory.role}${memory.company ? ` at ${memory.company}` : ""}` : memory.company,
      memory.tags.length ? `tags=${memory.tags.join(", ")}` : "",
      insight.important ? `why=${insight.important}` : "",
      profile.offers ? `can_help=${profile.offers}` : "",
      `score=${score || insight.score}`
    ]
      .filter(Boolean)
      .join("; ");
  });

  return [
    `Retrieval result for the user's latest question: "${query}".`,
    `Answer summary: ${answer}`,
    "Use these exact people if you respond by voice. Do not say there are no memories.",
    topMatches.length ? `Retrieved people:\n${topMatches.map((item, index) => `${index + 1}. ${item}`).join("\n")}` : "No retrieved people."
  ].join("\n");
}

export function buildVapiSpokenRetrieval(answer: string, matches: SearchMatch[]) {
  const names = matches
    .slice(0, 5)
    .map(({ memory }) => memory.name)
    .filter(Boolean);
  if (!names.length) return answer;
  return `${answer} I put ${names.join(", ")} in the References panel so you can click into their profiles.`;
}

function selectVapiContextMemories(memories: MemoryCard[]) {
  return [...memories]
    .map((memory, index) => ({ memory, score: vapiContextScore(memory, index) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 42)
    .map(({ memory }) => memory);
}

function vapiContextScore(memory: MemoryCard, index: number) {
  const haystack = `${memory.tags.join(" ")} ${memory.role} ${memory.company} ${memory.project} ${memory.relevance} ${memory.event_name}`.toLowerCase();
  let score = 100 - Math.min(index, 40);
  if (haystack.includes("women builder")) score += 90;
  if (haystack.includes("community")) score += 40;
  if (haystack.includes("founder")) score += 30;
  if (haystack.includes("builder")) score += 24;
  if (haystack.includes("hr") || haystack.includes("hiring")) score += 22;
  if (haystack.includes("vc") || haystack.includes("investor")) score += 18;
  if (haystack.includes("agentic") || haystack.includes("workflow")) score += 16;
  if (haystack.includes("physical ai") || haystack.includes("voice ai")) score += 14;
  return score;
}

export function appendVoiceLog(current: string, speaker: string, message: string) {
  const next = [...current.split("\n").filter(Boolean), `${speaker}: ${message}`].slice(-10);
  return next.join("\n");
}

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Request failed: ${response.status}`);
  return payload as T;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong";
}
