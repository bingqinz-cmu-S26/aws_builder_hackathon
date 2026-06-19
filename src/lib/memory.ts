import type { EventRecord } from "./event";

export type MemoryCard = {
  id?: string;
  event_id?: string;
  event?: EventRecord;
  name: string;
  role?: string;
  company?: string;
  project?: string;
  background?: string;
  relevance?: string;
  follow_up?: string;
  follow_up_date?: string;
  linkedin_url?: string;
  event_name: string;
  raw_note: string;
  tags: string[];
  search_text: string;
  raw_payload?: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
};

export type SearchMatch = {
  memory: MemoryCard;
  score: number;
  reason: string;
};

const DEFAULT_EVENT = "Multimodal AI Hackathon";
const TAG_KEYWORDS = [
  "voice",
  "agent",
  "ai",
  "healthcare",
  "real estate",
  "investor",
  "devtool",
  "founder",
  "partnership",
  "workflow",
  "automation",
  "startup",
  "fundraising",
  "design",
  "data",
  "infra",
  "developer",
  "research"
];

export function cleanLinkedInUrl(value?: string) {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withProtocol);
    if (!url.hostname.includes("linkedin.com")) return trimmed;
    url.hash = "";
    url.search = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return trimmed;
  }
}

export function buildSearchText(memory: Partial<MemoryCard>) {
  return [
    memory.name,
    memory.role,
    memory.company,
    memory.project,
    memory.background,
    memory.relevance,
    memory.follow_up,
    memory.follow_up_date,
    memory.linkedin_url,
    memory.event_id,
    memory.event?.title,
    memory.event?.location,
    memory.event?.host,
    memory.event?.description,
    memory.event_name,
    memory.raw_note,
    toCleanString(memory.raw_payload),
    ...(memory.tags ?? [])
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeMemory(input: Partial<MemoryCard> & { raw_note?: string }): MemoryCard {
  const tags = Array.isArray(input.tags)
    ? input.tags.map((tag) => String(tag).trim()).filter(Boolean).slice(0, 10)
    : [];
  const memory: MemoryCard = {
    name: toCleanString(input.name) || "Unknown person",
    role: toCleanString(input.role),
    company: toCleanString(input.company),
    project: toCleanString(input.project),
    background: toCleanString(input.background),
    relevance: toCleanString(input.relevance),
    follow_up: toCleanString(input.follow_up),
    follow_up_date: toCleanString(input.follow_up_date),
    linkedin_url: cleanLinkedInUrl(toCleanString(input.linkedin_url)),
    event_name: toCleanString(input.event_name) || DEFAULT_EVENT,
    raw_note: toCleanString(input.raw_note),
    tags,
    search_text: "",
    raw_payload: input.raw_payload ?? {}
  };
  memory.search_text = buildSearchText(memory);
  if (input.id) memory.id = input.id;
  if (input.event_id) memory.event_id = input.event_id;
  if (input.event) memory.event = input.event;
  if (input.created_at) memory.created_at = input.created_at;
  if (input.updated_at) memory.updated_at = input.updated_at;
  return memory;
}

export function fallbackExtractMemory(rawNote: string, eventName?: string, linkedinUrl?: string): MemoryCard {
  const note = rawNote.trim();
  const name =
    note.match(/\b(?:met|meet|with|called|named)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/)?.[1] ??
    note.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/)?.[1] ??
    "Unknown person";
  const lower = note.toLowerCase();
  const tags = TAG_KEYWORDS.filter((keyword) => lower.includes(keyword));
  const project =
    note.match(/\b(?:building|working on|making|creating)\s+([^.!?]+)/i)?.[1]?.trim() ?? "";
  const company =
    note.match(/\b(?:at|from|works at|work at)\s+([A-Z][A-Za-z0-9&.\s]{1,40})/)?.[1]?.trim() ?? "";
  const follow_up =
    note.match(/\b(?:follow up|reach out|message|email)\s+([^.!?]*)/i)?.[0]?.trim() ||
    "Send a short follow-up while the conversation is fresh.";
  const memory = normalizeMemory({
    name,
    company,
    project,
    relevance: inferRelevance(note),
    follow_up,
    follow_up_date: lower.includes("next week") ? "next week" : lower.includes("weekend") ? "this weekend" : "",
    linkedin_url: linkedinUrl,
    event_name: eventName,
    raw_note: note,
    tags: tags.length ? tags : ["event", "builder"],
    raw_payload: { source: "fallback" }
  });
  return memory;
}

function inferRelevance(note: string) {
  const lower = note.toLowerCase();
  if (lower.includes("investor")) return "Potential investor or fundraising feedback.";
  if (lower.includes("partnership")) return "Potential partnership conversation.";
  if (lower.includes("user") || lower.includes("needs")) return "Potential user discovery lead.";
  if (lower.includes("hire") || lower.includes("candidate")) return "Potential recruiting or team lead.";
  return "Useful relationship memory from this event.";
}

export function rankMemories(query: string, memories: MemoryCard[], limit = 5): SearchMatch[] {
  const tokens = tokenize(query);
  return memories
    .map((memory) => {
      const haystack = tokenize(memory.search_text || buildSearchText(memory));
      const hits = tokens.filter((token) => haystack.includes(token));
      const tagHits = memory.tags.filter((tag) => tokens.some((token) => tag.toLowerCase().includes(token)));
      const score = hits.length * 2 + tagHits.length * 3 + (memory.name.toLowerCase().includes(query.toLowerCase()) ? 5 : 0);
      return {
        memory,
        score,
        reason: hits.slice(0, 5).join(", ") || tagHits.join(", ") || "Recent event memory"
      };
    })
    .filter((match) => match.score > 0 || !tokens.length)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function fallbackSearchAnswer(query: string, matches: SearchMatch[]) {
  if (!matches.length) return `No strong match yet for "${query}". Add one more memory and ask again.`;
  return matches
    .map(({ memory }) => {
      const why = memory.relevance || memory.project || memory.raw_note;
      return `${memory.name}${memory.company ? ` (${memory.company})` : ""}: ${why}`;
    })
    .join("\n");
}

export function fallbackFollowUp(memory: MemoryCard) {
  const opener = `Hi ${memory.name === "Unknown person" ? "there" : memory.name},`;
  const eventName = memory.event?.title || memory.event_name;
  const event = eventName ? ` at ${eventName}` : "";
  const project = memory.project ? ` I enjoyed hearing about ${memory.project}.` : "";
  const relevance = memory.relevance ? ` ${memory.relevance}` : "";
  return `${opener}\n\nGreat meeting you${event}.${project}${relevance}\n\nWould love to continue the conversation and see if there is a useful way to help each other.\n\nBest,\nBingQ`;
}

function tokenize(value: string) {
  return value
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2 || ["ai", "vc", "hr", "yc"].includes(token));
}

function toCleanString(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(toCleanString).filter(Boolean).join(", ");
  if (value && typeof value === "object") {
    return Object.values(value as Record<string, unknown>).map(toCleanString).filter(Boolean).join(" ");
  }
  return "";
}
