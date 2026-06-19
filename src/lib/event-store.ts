import { cleanEventUrl, normalizeEvent, type EventRecord } from "./event";
import { assertInsforge, getInsforgeClient, toEventDbPayload } from "./insforge";

const TABLE = "events";

export async function listEvents() {
  const client = getInsforgeClient();
  const result = await client.database
    .from(TABLE)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(40);
  return assertInsforge<EventRecord[]>(result, "select events").map((row) => normalizeEvent(row));
}

export async function findEventByUrl(url: string) {
  const cleanUrl = cleanEventUrl(url);
  if (!cleanUrl) return null;
  const client = getInsforgeClient();
  const result = await client.database.from(TABLE).select("*").eq("url", cleanUrl).maybeSingle();
  if (result.error) throw new Error(`InsForge find event failed: ${result.error.message}`);
  return result.data ? normalizeEvent(result.data as EventRecord) : null;
}

export async function saveEvent(event: EventRecord) {
  const client = getInsforgeClient();
  if (event.url) {
    const existing = await client.database.from(TABLE).select("*").eq("url", event.url).maybeSingle();
    if (existing.data?.id) {
      const updated = await client.database
        .from(TABLE)
        .update(toEventDbPayload(event))
        .eq("id", existing.data.id)
        .select()
        .single();
      return normalizeEvent(assertInsforge<EventRecord>(updated, "update event"));
    }
  }

  const inserted = await client.database.from(TABLE).insert([toEventDbPayload(event)]).select().single();
  return normalizeEvent(assertInsforge<EventRecord>(inserted, "insert event"));
}
