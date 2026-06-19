import type { MemoryCard } from "@/lib/memory";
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
  const cards = memories.slice(0, 30).map((memory, index) => {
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
      memory.tags.length ? `tags=${memory.tags.join(", ")}` : "",
      memory.raw_note ? `extra_context_for_${memory.name}=${memory.raw_note}` : ""
    ].filter(Boolean);
    return `${index + 1}. ${details.join("; ")}`;
  });

  return [
    "You are RecallMe, a relationship memory copilot for builders.",
    `Current event: ${eventName}.`,
    "Use only the contact memories below. If asked to plan an event, recommend specific people and explain why they fit.",
    "Use the exact name field for each contact. Do not create new people from notes. Do not infer gender or identity attributes unless explicitly recorded.",
    "For women-focused events, say when gender data is missing and recommend based on builder relevance only.",
    "If the memories are insufficient, say what detail is missing. Keep spoken answers short and practical.",
    "Contact memories:",
    cards.length ? cards.join("\n") : "No saved memories yet."
  ].join("\n");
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
