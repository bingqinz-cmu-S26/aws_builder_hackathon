# Future-State Runtime Call Stack

## UC-001 Capture And Structure Memory

1. `src/app/page.tsx:handleExtract(...)` collects raw note, event, and LinkedIn URL.
2. `src/app/api/ai/extract/route.ts:POST(...)` validates body and calls Nebius.
3. `src/lib/nebius.ts:generateJson(...)` calls OpenAI-compatible Nebius endpoint.
4. `src/lib/memory.ts:normalizeExtractedMemory(...)` fills missing fields and creates searchable text.
5. `src/app/page.tsx:handleSave(...)` posts structured memory.
6. `src/app/api/memories/route.ts:POST(...)` inserts one array item into InsForge table `contact_memories`.
7. UI prepends saved card and clears capture state.

Fallback: if Nebius fails, `fallbackExtractMemory(...)` produces a deterministic card from the note.

## UC-002 Search Memory

1. `src/app/page.tsx:handleSearch(...)` sends query and loaded memories.
2. `src/app/api/ai/search/route.ts:POST(...)` calls Nebius for answer synthesis.
3. Fallback branch ranks memories by token overlap against `search_text`.
4. UI displays answer and matched cards.

## UC-003 Generate Follow-Up

1. `src/app/page.tsx:handleFollowUp(...)` sends selected memory.
2. `src/app/api/ai/follow-up/route.ts:POST(...)` calls Nebius.
3. Fallback branch generates a concise message from name, event, project, and relevance.
4. UI shows copyable message.

## UC-004 Reload Memories

1. `src/app/page.tsx:loadMemories(...)` calls `/api/memories`.
2. `src/app/api/memories/route.ts:GET(...)` fetches latest InsForge records ordered by creation.
3. UI renders persisted cards.
