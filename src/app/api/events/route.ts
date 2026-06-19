import { NextResponse } from "next/server";
import { normalizeEvent, type EventRecord } from "@/lib/event";
import { listEvents, saveEvent } from "@/lib/event-store";

export async function GET() {
  try {
    return NextResponse.json({ events: await listEvents() });
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const event = normalizeEvent((await request.json()) as Partial<EventRecord>);
    return NextResponse.json({ event: await saveEvent(event) });
  } catch (error) {
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}
