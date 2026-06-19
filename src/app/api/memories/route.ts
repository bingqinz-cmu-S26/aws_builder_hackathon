import { NextResponse } from "next/server";
import { listEvents } from "@/lib/event-store";
import { assertInsforge, getInsforgeClient, toDbPayload } from "@/lib/insforge";
import { normalizeMemory, type MemoryCard } from "@/lib/memory";

const TABLE = "contact_memories";

export async function GET() {
  try {
    const client = getInsforgeClient();
    const result = await client.database
      .from(TABLE)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(80);
    const rows = assertInsforge<MemoryCard[]>(result, "select");
    return NextResponse.json({ memories: await withEvents(rows) });
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as Partial<MemoryCard>;
    const memory = normalizeMemory(input);
    if (!memory.raw_note) {
      return NextResponse.json({ error: "raw_note is required" }, { status: 400 });
    }

    const client = getInsforgeClient();
    if (memory.linkedin_url) {
      const existing = await client.database
        .from(TABLE)
        .select("*")
        .eq("linkedin_url", memory.linkedin_url)
        .maybeSingle();
      if (existing.data?.id) {
        const updated = await client.database
          .from(TABLE)
          .update(toDbPayload(memory))
          .eq("id", existing.data.id)
          .select()
          .single();
        return NextResponse.json({ memory: (await withEvents([assertInsforge<MemoryCard>(updated, "update")]))[0] });
      }
    }

    const inserted = await client.database.from(TABLE).insert([toDbPayload(memory)]).select().single();
    return NextResponse.json({ memory: (await withEvents([assertInsforge<MemoryCard>(inserted, "insert")]))[0] });
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const input = (await request.json()) as Partial<MemoryCard> & { id?: string };
    if (!input.id) return NextResponse.json({ error: "id is required" }, { status: 400 });
    const memory = normalizeMemory(input);
    const client = getInsforgeClient();
    const updated = await client.database
      .from(TABLE)
      .update(toDbPayload(memory))
      .eq("id", input.id)
      .select()
      .single();
    return NextResponse.json({ memory: (await withEvents([assertInsforge<MemoryCard>(updated, "update")]))[0] });
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = (await request.json()) as { id?: string };
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
    const client = getInsforgeClient();
    const deleted = await client.database.from(TABLE).delete().eq("id", id).select();
    assertInsforge<MemoryCard[]>(deleted, "delete");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

async function withEvents(rows: MemoryCard[]) {
  const events = await listEvents();
  const byId = new Map(events.map((event) => [event.id, event]));
  return rows.map((row) => normalizeMemory({ ...row, event: row.event_id ? byId.get(row.event_id) : undefined }));
}
