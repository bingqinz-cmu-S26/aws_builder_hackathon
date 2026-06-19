# RecallMe

RecallMe is a voice-first event memory copilot for builders. It turns a quick note after meeting someone into a structured, searchable relationship memory.

## Runtime Shape

1. The browser imports a Luma event URL into a structured event record.
2. The browser captures LinkedIn URL, QR scan result, current event, and a raw memory note.
3. `/api/ai/extract` calls Nebius to turn the note into a structured `MemoryCard`.
4. `/api/memories` saves the card to the InsForge `contact_memories` table with `event_id`.
5. `/api/ai/search` answers natural-language questions over the loaded memories.
6. `/api/ai/follow-up` generates a short follow-up message for a selected person.

## Integrations

- InsForge stores events and relationship memories in Postgres.
- Nebius uses an OpenAI-compatible chat completions endpoint.
- Vapi is wired through the Web SDK when `VAPI_ASSISTANT_ID` is present.
- Vapi voice recall receives a compact memory context at call start and after new saves.
- Browser speech recognition and deterministic AI fallbacks keep the demo usable when optional services are missing.

## Data Model

`events` stores:

- source: `url`, `platform`, `raw_payload`
- event facts: `title`, `starts_at`, `ends_at`, `timezone`, `location`, `host`, `image_url`, `description`
- retrieval: `tags`, `search_text`

`contact_memories` stores:

- identity: `name`, `linkedin_url`
- context: `event_id`, `event_name`, `raw_note`, `created_at`
- extracted memory: `role`, `company`, `project`, `background`, `relevance`
- actions: `follow_up`, `follow_up_date`
- retrieval: `tags`, `search_text`, `raw_payload`

## Demo Flow

1. Import a Luma link into the event store.
2. Add or dictate a note about someone just met.
3. Optionally paste or scan their LinkedIn URL.
4. Click `Extract`, then `Save`.
5. Ask a question such as `Who could help AutoByteus?`.
6. Start `Voice recall` or use `Women Builder Night` to ask for invite recommendations.
7. Generate a follow-up message for the selected card.
