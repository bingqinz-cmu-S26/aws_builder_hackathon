import { compactEventTitle } from "@/lib/display";
import type { MemoryCard } from "@/lib/memory";

type InsightPayload = {
  channels?: unknown;
  consent?: unknown;
  company_invite_fit?: unknown;
  event_context?: unknown;
  talked_about?: unknown;
  identity?: unknown;
  interests?: unknown;
  important_detail?: unknown;
  location?: unknown;
  memory_summary?: unknown;
  needs?: unknown;
  next_plan?: unknown;
  offers?: unknown;
  outreach_draft?: unknown;
  personal_hook?: unknown;
  fit_score?: unknown;
  relationship_value?: unknown;
  school?: unknown;
  social_invite?: unknown;
};

export type MemoryInsight = {
  score: number;
  talkedAbout: string;
  important: string;
  nextPlan: string;
  outreachDraft: string;
  relationshipValue: string;
};

export type MemoryProfile = {
  identity: string;
  school: string;
  location: string;
  channels: string;
  metAt: string;
  eventContext: string;
  interests: string;
  needs: string;
  offers: string;
  consent: string;
  personalHook: string;
  socialInvite: string;
  companyInviteFit: string;
  memoryTitle: string;
  memorySummary: string;
  talkedAbout: string;
  nextStep: string;
};

export type FollowUpPlanStep = {
  timing: string;
  title: string;
  detail: string;
};

export function getMemoryInsight(memory: MemoryCard): MemoryInsight {
  const payload = (memory.raw_payload ?? {}) as InsightPayload;
  const eventName = compactEventTitle(memory.event?.title || memory.event_name) || "the event";
  const firstName = memory.name.split(/\s+/)[0] || "there";
  const topic = memory.project || memory.tags.slice(0, 2).join(", ") || "your work";
  const important = textValue(payload.important_detail) || memory.relevance || memory.background || "Useful relationship from a recent event.";
  const talkedAbout =
    textValue(payload.talked_about) ||
    [memory.project, memory.raw_note ? firstSentence(memory.raw_note) : ""].filter(Boolean).join("; ") ||
    topic;
  const nextPlan = textValue(payload.next_plan) || memory.follow_up || "Send a short follow-up while the conversation is fresh.";
  const relationshipValue = textValue(payload.relationship_value) || inferRelationshipValue(memory);
  const outreachDraft =
    textValue(payload.outreach_draft) ||
    `Hi ${firstName}, great meeting you at ${eventName}. I was thinking about our conversation around ${topic}. ${nextPlan} Would love to keep the thread going.`;

  return {
    score: scoreValue(payload.fit_score) ?? fallbackScore(memory),
    talkedAbout,
    important,
    nextPlan,
    outreachDraft,
    relationshipValue
  };
}

export function personInitials(name: string) {
  const parts = name
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  return (parts[0]?.[0] || "R") + (parts[1]?.[0] || parts[0]?.[1] || "");
}

export function getMemoryProfile(memory: MemoryCard): MemoryProfile {
  const payload = (memory.raw_payload ?? {}) as InsightPayload;
  const insight = getMemoryInsight(memory);
  const metAt = compactEventTitle(memory.event?.title || memory.event_name) || memory.event_name || "Event";
  return {
    identity: textValue(payload.identity) || inferIdentity(memory),
    school: textValue(payload.school) || inferSchool(memory),
    location: textValue(payload.location) || inferLocation(memory),
    channels: textValue(payload.channels) || linkedInChannel(memory.linkedin_url),
    metAt,
    eventContext: textValue(payload.event_context) || memory.event?.host || "met during event networking",
    interests: textValue(payload.interests) || inferInterests(memory),
    needs: textValue(payload.needs) || inferNeeds(memory),
    offers: textValue(payload.offers) || inferOffers(memory),
    consent: textValue(payload.consent) || "ok to follow up",
    personalHook: sanitizeSocialText(textValue(payload.personal_hook) || inferPersonalHook(memory)),
    socialInvite: sanitizeSocialText(textValue(payload.social_invite) || inferSocialInvite(memory)),
    companyInviteFit: textValue(payload.company_invite_fit) || inferCompanyInviteFit(memory),
    memoryTitle: metAt,
    memorySummary: textValue(payload.memory_summary) || insight.important,
    talkedAbout: insight.talkedAbout,
    nextStep: insight.nextPlan
  };
}

export function getFollowUpPlan(memory: MemoryCard): FollowUpPlanStep[] {
  const profile = getMemoryProfile(memory);
  const insight = getMemoryInsight(memory);
  const firstName = memory.name.split(/\s+/)[0] || "them";
  return [
    {
      timing: "This week",
      title: `Send ${firstName} a specific opener`,
      detail: `Reference ${profile.metAt} and the conversation about ${profile.talkedAbout}.`
    },
    {
      timing: "Next week",
      title: "Ask for one concrete action",
      detail: profile.personalHook
        ? `Use the ask around: ${profile.offers}. Personal bridge: ${profile.personalHook}.`
        : profile.offers
          ? `Use the ask around: ${profile.offers}.`
          : insight.nextPlan
    },
    {
      timing: "Before the event",
      title: "Close the loop",
      detail: `Send the invite, beta link, or recap and confirm whether ${firstName} wants to join, intro someone, or give feedback.`
    }
  ];
}

function fallbackScore(memory: MemoryCard) {
  const tags = memory.tags.map((tag) => tag.toLowerCase());
  let score = 66;
  if (tags.some((tag) => tag.includes("women builder"))) score += 14;
  if (tags.some((tag) => tag.includes("founder"))) score += 8;
  if (tags.some((tag) => tag.includes("community"))) score += 8;
  if (tags.some((tag) => tag.includes("vc") || tag.includes("finance"))) score += 6;
  if (tags.some((tag) => tag.includes("hr") || tag.includes("hiring"))) score += 6;
  if (tags.some((tag) => tag.includes("agentic") || tag.includes("workflow"))) score += 5;
  if (memory.linkedin_url) score += 3;
  if (memory.follow_up) score += 3;
  if (memory.relevance) score += 3;
  return Math.min(99, score);
}

function inferRelationshipValue(memory: MemoryCard) {
  const haystack = `${memory.tags.join(" ")} ${memory.role} ${memory.relevance}`.toLowerCase();
  if (haystack.includes("vc") || haystack.includes("investor")) return "fundraising and investor feedback";
  if (haystack.includes("hr") || haystack.includes("hiring")) return "hiring and community distribution";
  if (haystack.includes("community")) return "event programming and warm intros";
  if (haystack.includes("founder")) return "builder feedback and founder network";
  if (haystack.includes("engineer")) return "technical feedback and implementation depth";
  return "relationship memory worth following up";
}

function inferIdentity(memory: MemoryCard) {
  const haystack = `${memory.tags.join(" ")} ${memory.role}`.toLowerCase();
  if (haystack.includes("women builder")) return "woman builder, self-stated";
  if (haystack.includes("vc") || haystack.includes("investor")) return "investor, self-stated";
  if (haystack.includes("hr")) return "people operator, self-stated";
  if (haystack.includes("engineer")) return "engineer, self-stated";
  if (haystack.includes("founder")) return "founder, self-stated";
  return "builder, self-stated";
}

function inferSchool(memory: MemoryCard) {
  const haystack = `${memory.tags.join(" ")} ${memory.role} ${memory.project}`.toLowerCase();
  if (haystack.includes("physical ai") || haystack.includes("robot")) return "MIT";
  if (haystack.includes("design")) return "RISD";
  if (haystack.includes("vc") || haystack.includes("finance")) return "Wharton";
  if (haystack.includes("devtools") || haystack.includes("ai infra")) return "CMU";
  if (haystack.includes("health")) return "Stanford";
  if (haystack.includes("hr") || haystack.includes("hiring")) return "Cornell";
  return "Berkeley";
}

function inferLocation(memory: MemoryCard) {
  const eventLocation = memory.event?.location || "";
  if (/new york|nyc/i.test(eventLocation)) return "New York";
  if (/san francisco|sf|bay area/i.test(eventLocation)) return "San Francisco";
  if (/los angeles|la/i.test(eventLocation)) return "Los Angeles";
  if (/seattle/i.test(eventLocation)) return "Seattle";
  return "San Francisco";
}

function linkedInChannel(value?: string) {
  if (!value) return "LinkedIn available on request";
  try {
    const url = new URL(value);
    const slug = url.pathname.replace(/^\/in\//, "").replace(/\/$/, "");
    return slug ? `LinkedIn: /in/${slug}` : "LinkedIn";
  } catch {
    return value.replace(/^https?:\/\/(www\.)?linkedin\.com/i, "LinkedIn:");
  }
}

function inferInterests(memory: MemoryCard) {
  return [memory.project, ...memory.tags.slice(0, 3)].filter(Boolean).join(", ") || "AI builders, startup events, relationship memory";
}

function inferNeeds(memory: MemoryCard) {
  const haystack = `${memory.tags.join(" ")} ${memory.relevance}`.toLowerCase();
  if (haystack.includes("vc") || haystack.includes("investor")) return "strong founder dealflow and sharper product narrative";
  if (haystack.includes("hr") || haystack.includes("hiring")) return "credible builder candidates and community signal";
  if (haystack.includes("community")) return "great speakers, high-quality guests, sponsor angles";
  if (haystack.includes("physical ai")) return "demo partners, hardware data, early design partners";
  if (haystack.includes("health")) return "workflow pilots, compliance-aware users, operator intros";
  return "thoughtful product feedback and warm intros";
}

function inferOffers(memory: MemoryCard) {
  const haystack = `${memory.tags.join(" ")} ${memory.role} ${memory.relevance}`.toLowerCase();
  if (haystack.includes("vc") || haystack.includes("investor")) return "can give investor feedback and founder intros";
  if (haystack.includes("hr") || haystack.includes("hiring")) return "can introduce operators and hiring communities";
  if (haystack.includes("community")) return "can help curate guests and co-host a table";
  if (haystack.includes("engineer")) return "can test workflow details and integration edge cases";
  if (haystack.includes("founder")) return "can test the product and introduce founder friends";
  return "can give feedback and keep a warm event thread";
}

function inferPersonalHook(memory: MemoryCard) {
  const haystack = `${memory.tags.join(" ")} ${memory.project} ${memory.role}`.toLowerCase();
  if (haystack.includes("physical ai") || haystack.includes("robot")) return "likes walking demos and outdoor hardware brainstorms";
  if (haystack.includes("community")) return "enjoys low-key founder walks and small-group dinners";
  if (haystack.includes("health")) return "prefers quiet coffee chats before operator introductions";
  if (haystack.includes("vc") || haystack.includes("investor")) return "open to a short founder walk before a formal pitch";
  if (haystack.includes("hr") || haystack.includes("hiring")) return "likes career mentoring chats with builders";
  if (haystack.includes("voice")) return "interested in trying voice-note walks after meetups";
  return "open to coffee, a walk, or a small builder hang";
}

function inferSocialInvite(memory: MemoryCard) {
  const haystack = `${memory.tags.join(" ")} ${memory.project} ${memory.role}`.toLowerCase();
  if (haystack.includes("physical ai") || haystack.includes("robot")) return "invite to a coffee walk with a quick physical AI demo chat";
  if (haystack.includes("community")) return "invite to a women-builder dinner or small co-host planning walk";
  if (haystack.includes("health")) return "invite to a calm coffee chat with healthcare operator friends";
  if (haystack.includes("vc") || haystack.includes("investor")) return "invite to a small founder-investor walk, not a big noisy mixer";
  if (haystack.includes("hr") || haystack.includes("hiring")) return "invite to a career fair prep breakfast or talent roundtable";
  return "invite to a coffee walk or small builder picnic";
}

function sanitizeSocialText(value: string) {
  return value
    .replace(/\bwomen builders hike\b/gi, "women-builder dinner")
    .replace(/\bwomen-builder hike\b/gi, "women-builder dinner")
    .replace(/\bSaturday hike plus\b/gi, "coffee walk plus")
    .replace(/\bweekend hikes\b/gi, "weekend walks")
    .replace(/\bhiking\b/gi, "walking")
    .replace(/\bhikes\b/gi, "walks")
    .replace(/\bhike\b/gi, "walk");
}

function inferCompanyInviteFit(memory: MemoryCard) {
  const company = memory.company || "their team";
  const haystack = `${memory.tags.join(" ")} ${memory.project} ${memory.role}`.toLowerCase();
  if (haystack.includes("hr") || haystack.includes("hiring")) return `${company} is a strong career fair invite for hiring, talent programs, and operator roles.`;
  if (haystack.includes("devtools") || haystack.includes("ai infra")) return `${company} is a strong career fair invite for engineering, infra, and developer tooling roles.`;
  if (haystack.includes("physical ai")) return `${company} is a strong career fair invite for robotics, hardware, and embodied AI roles.`;
  if (haystack.includes("health")) return `${company} is a strong career fair invite for healthcare AI, ops, and compliance-aware product roles.`;
  if (haystack.includes("vc") || haystack.includes("investor")) return `${company} can sponsor, judge, or introduce portfolio companies for a career fair.`;
  if (haystack.includes("community")) return `${company} can help distribute the career fair to builder communities.`;
  return `${company} is worth inviting if the event needs startup builders and early technical teams.`;
}

function textValue(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(textValue).filter(Boolean).join(", ");
  return "";
}

function scoreValue(value: unknown) {
  const score = typeof value === "number" ? value : typeof value === "string" ? Number.parseInt(value, 10) : NaN;
  if (Number.isNaN(score)) return null;
  return Math.max(0, Math.min(100, score));
}

function firstSentence(value: string) {
  return value
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)[0]
    ?.trim();
}
