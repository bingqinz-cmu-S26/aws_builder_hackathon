import { NextResponse } from "next/server";
import { fallbackEventFromUrl, normalizeEvent, type EventRecord } from "@/lib/event";
import { findEventByUrl, saveEvent } from "@/lib/event-store";
import { nebiusChat, parseJsonObject } from "@/lib/nebius";

type PageMetadata = {
  title?: string;
  description?: string;
  canonicalUrl?: string;
  imageUrl?: string;
  jsonLd?: unknown[];
  text?: string;
};

export async function POST(request: Request) {
  const body = (await request.json()) as { url?: string };
  const url = body.url?.trim() || "";
  if (!url) return NextResponse.json({ error: "url is required" }, { status: 400 });

  try {
    const cached = await findEventByUrl(url);
    if (cached && hasPreviewReadyEvent(cached)) {
      return NextResponse.json({ event: cached, source: "cache" });
    }

    const metadata = await fetchEventMetadata(url);
    const metadataEvent = normalizeEvent({
      ...metadataToEvent(metadata, url),
      url: metadata.canonicalUrl || url,
      platform: url.includes("luma.com") ? "luma" : "web",
      raw_payload: { source: "metadata", source_url: url, metadata }
    });
    if (hasPreviewReadyEvent(metadataEvent)) {
      return NextResponse.json({ event: await saveEvent(metadataEvent), source: "metadata" });
    }

    const content = await nebiusChat(
      [
        {
          role: "system",
          content:
            "Extract an event from a Luma or event page. Return strict JSON only with keys: title, url, platform, starts_at, ends_at, timezone, location, host, image_url, description, tags. Use ISO dates when available. tags must be short lowercase labels. Do not invent facts. For location and host, return human-readable names only. Do not include schema type names, coordinates, URLs, image URLs, or raw JSON fields."
        },
        {
          role: "user",
          content: JSON.stringify({ source_url: url, page: metadata })
        }
      ],
      { json: true, temperature: 0.15, maxTokens: 650 }
    );
    const extracted = parseJsonObject<Partial<EventRecord>>(content);
    const event = normalizeEvent({
      ...metadataToEvent(metadata, url),
      ...extracted,
      url: extracted.url || metadata.canonicalUrl || url,
      image_url: extracted.image_url || metadata.imageUrl,
      platform: extracted.platform || (url.includes("luma.com") ? "luma" : "web"),
      raw_payload: { source: "nebius", source_url: url, metadata, extracted }
    });
    return NextResponse.json({ event: await saveEvent(event), source: "nebius" });
  } catch (error) {
    const event = fallbackEventFromUrl(url);
    return NextResponse.json({
      event: await saveEvent(event),
      source: "fallback",
      warning: error instanceof Error ? error.message : "Event extraction failed"
    });
  }
}

async function fetchEventMetadata(url: string): Promise<PageMetadata> {
  const response = await fetch(url, {
    headers: {
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "en-US,en;q=0.9",
      "User-Agent": "RecallMeBot/1.0 (+https://recallme.local)"
    },
    redirect: "follow",
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error(`Could not fetch event page: ${response.status}`);
  const html = (await response.text()).slice(0, 220_000);
  return {
    title: getMeta(html, "og:title") || getTitle(html),
    description: getMeta(html, "og:description") || getMeta(html, "description"),
    canonicalUrl: getMeta(html, "og:url") || getCanonical(html) || response.url,
    imageUrl: getMeta(html, "og:image") || getMeta(html, "twitter:image"),
    jsonLd: extractJsonLd(html),
    text: extractPageText(html).slice(0, 8000)
  };
}

function metadataToEvent(metadata: PageMetadata, url: string): Partial<EventRecord> {
  const eventJson = metadata.jsonLd?.map(findEventJson).find(Boolean) as Record<string, unknown> | undefined;
  return {
    title: toText(eventJson?.name) || metadata.title,
    url: toText(eventJson?.url) || metadata.canonicalUrl || url,
    platform: url.includes("luma.com") ? "luma" : "web",
    starts_at: toText(eventJson?.startDate),
    ends_at: toText(eventJson?.endDate),
    location: eventLocation(eventJson?.location),
    host: eventOrganizer(eventJson?.organizer),
    image_url: firstImage(eventJson?.image) || metadata.imageUrl,
    description: toText(eventJson?.description) || metadata.description
  };
}

function hasPreviewReadyEvent(event: EventRecord) {
  return Boolean(event.title && event.url && event.image_url && (event.starts_at || event.location));
}

function extractJsonLd(html: string) {
  return [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => tryJson(decodeHtml(match[1])))
    .filter(Boolean);
}

function findEventJson(value: unknown): unknown {
  if (!value || typeof value !== "object") return null;
  if (Array.isArray(value)) return value.map(findEventJson).find(Boolean) ?? null;
  const record = value as Record<string, unknown>;
  const type = toText(record["@type"]).toLowerCase();
  if (type.includes("event")) return record;
  return findEventJson(record["@graph"]);
}

function getMeta(html: string, name: string) {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const key = getAttr(tag, "property") || getAttr(tag, "name");
    if (key === name) return decodeHtml(getAttr(tag, "content"));
  }
  return "";
}

function getTitle(html: string) {
  return decodeHtml(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "");
}

function getCanonical(html: string) {
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    if (getAttr(tag, "rel").toLowerCase() === "canonical") return decodeHtml(getAttr(tag, "href"));
  }
  return "";
}

function extractPageText(html: string) {
  return decodeHtml(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
  ).trim();
}

function decodeHtml(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function tryJson(value: string) {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

function getAttr(tag: string, name: string) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i"));
  return match?.[1] || "";
}

function firstImage(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map(firstImage).find(Boolean) || "";
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return firstImage(record.url) || firstImage(record.contentUrl) || firstImage(record["@id"]);
  }
  return "";
}

function eventLocation(value: unknown): string {
  if (!value) return "";
  if (Array.isArray(value)) return value.map(eventLocation).find(Boolean) || "";
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const address = record.address as Record<string, unknown> | undefined;
    const place = primitiveText(record.name);
    const addressText = address ? eventAddress(address) : primitiveText(record.address);
    if (place && addressText && !addressText.toLowerCase().includes(place.toLowerCase())) {
      return [place, addressText].join(", ");
    }
    return addressText || place;
  }
  return primitiveText(value);
}

function eventOrganizer(value: unknown): string {
  if (!value) return "";
  if (Array.isArray(value)) return value.map(eventOrganizer).filter(Boolean).join(", ");
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    return primitiveText(record.name) || primitiveText(record.alternateName);
  }
  return primitiveText(value);
}

function eventAddress(address: Record<string, unknown>) {
  const street = primitiveText(address.streetAddress);
  const locality = primitiveText(address.addressLocality);
  const region = primitiveText(address.addressRegion);
  const country = primitiveText(address.addressCountry);
  const cityRegion = [locality, region].filter(Boolean).join(", ");
  const countryText = country && country !== "US" ? country : "";
  return [street, cityRegion, countryText].filter(Boolean).join(", ");
}

function primitiveText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function toText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(toText).filter(Boolean).join(", ");
  if (value && typeof value === "object") return Object.values(value as Record<string, unknown>).map(toText).filter(Boolean).join(" ");
  return "";
}
