import { createClient } from "@insforge/sdk";
import type { EventRecord } from "./event";
import type { MemoryCard } from "./memory";

type InsforgeResponse<T> = {
  data: T | null;
  error: Error | null;
};

let cachedClient: ReturnType<typeof createClient> | null = null;

export function getInsforgeClient() {
  if (cachedClient) return cachedClient;
  const baseUrl = process.env.INSFORGE_PROJECT_URL;
  const anonKey = process.env.INSFORGE_API_KEY;
  if (!baseUrl || !anonKey) {
    throw new Error("Missing INSFORGE_PROJECT_URL or INSFORGE_API_KEY");
  }
  cachedClient = createClient({ baseUrl, anonKey });
  return cachedClient;
}

export function assertInsforge<T>(result: InsforgeResponse<T>, action: string): T {
  if (result.error) throw new Error(`InsForge ${action} failed: ${result.error.message}`);
  return result.data as T;
}

export function toDbPayload(memory: MemoryCard) {
  return {
    name: memory.name,
    role: memory.role || null,
    company: memory.company || null,
    project: memory.project || null,
    background: memory.background || null,
    relevance: memory.relevance || null,
    follow_up: memory.follow_up || null,
    follow_up_date: memory.follow_up_date || null,
    linkedin_url: memory.linkedin_url || null,
    event_id: memory.event_id || null,
    event_name: memory.event_name,
    raw_note: memory.raw_note,
    tags: memory.tags,
    search_text: memory.search_text,
    raw_payload: memory.raw_payload ?? {}
  };
}

export function toEventDbPayload(event: EventRecord) {
  return {
    title: event.title,
    url: event.url || null,
    platform: event.platform,
    starts_at: event.starts_at || null,
    ends_at: event.ends_at || null,
    timezone: event.timezone || null,
    location: event.location || null,
    host: event.host || null,
    image_url: event.image_url || null,
    description: event.description || null,
    tags: event.tags,
    search_text: event.search_text,
    raw_payload: event.raw_payload ?? {}
  };
}
