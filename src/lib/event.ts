export type EventRecord = {
  id?: string;
  title: string;
  url?: string;
  platform: string;
  starts_at?: string;
  ends_at?: string;
  timezone?: string;
  location?: string;
  host?: string;
  image_url?: string;
  description?: string;
  tags: string[];
  search_text: string;
  raw_payload?: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
};

export function normalizeEvent(input: Partial<EventRecord>): EventRecord {
  const tags = Array.isArray(input.tags)
    ? input.tags.map((tag) => String(tag).trim().toLowerCase()).filter(Boolean).slice(0, 10)
    : [];
  const event: EventRecord = {
    title: toCleanString(input.title) || "Untitled event",
    url: cleanEventUrl(toCleanString(input.url)),
    platform: toCleanString(input.platform) || "manual",
    starts_at: cleanDate(input.starts_at),
    ends_at: cleanDate(input.ends_at),
    timezone: toCleanString(input.timezone),
    location: toCleanString(input.location),
    host: toCleanString(input.host),
    image_url: cleanEventUrl(toCleanString(input.image_url)),
    description: toCleanString(input.description),
    tags,
    search_text: "",
    raw_payload: input.raw_payload ?? {}
  };
  event.search_text = buildEventSearchText(event);
  if (input.id) event.id = input.id;
  if (input.created_at) event.created_at = input.created_at;
  if (input.updated_at) event.updated_at = input.updated_at;
  return event;
}

export function buildEventSearchText(event: Partial<EventRecord>) {
  return [
    event.title,
    event.url,
    event.platform,
    event.starts_at,
    event.ends_at,
    event.timezone,
    event.location,
    event.host,
    event.image_url,
    event.description,
    ...(event.tags ?? [])
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanEventUrl(value?: string) {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withProtocol);
    url.hash = "";
    url.searchParams.forEach((_, key) => {
      if (key.startsWith("utm_") || key === "tk") url.searchParams.delete(key);
    });
    return url.toString().replace(/\/$/, "");
  } catch {
    return trimmed;
  }
}

export function fallbackEventFromUrl(url: string, title?: string): EventRecord {
  const cleanUrl = cleanEventUrl(url);
  return normalizeEvent({
    title: title || "Luma event",
    url: cleanUrl,
    platform: cleanUrl.includes("luma.com") ? "luma" : "web",
    tags: ["event"],
    raw_payload: { source: "fallback" }
  });
}

function cleanDate(value: unknown) {
  const text = toCleanString(value);
  if (!text) return "";
  const timestamp = Date.parse(text);
  return Number.isNaN(timestamp) ? "" : new Date(timestamp).toISOString();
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
