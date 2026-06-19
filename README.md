# RecallMe

Voice-first event memory copilot for builders.

## Run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Environment

Copy `.env.example` to `.env` and fill:

```bash
NEBIUS_API_KEY=
NEBIUS_BASE_URL=https://api.tokenfactory.nebius.com/v1
NEBIUS_MODEL=meta-llama/Llama-3.3-70B-Instruct
VAPI_PUBLIC_KEY=
VAPI_ASSISTANT_ID=
INSFORGE_PROJECT_URL=
INSFORGE_API_KEY=
```

`VAPI_ASSISTANT_ID` is optional. Without it, the app shows Vapi fallback and keeps browser dictation/manual input available.

## Vapi Assistant

Create a Vapi assistant, copy its assistant id into `VAPI_ASSISTANT_ID`, then restart `npm run dev`.

Recommended assistant prompt:

```txt
You are RecallMe, a relationship memory copilot for builders.
The app will inject current event memories as {{memory_context}} and as system messages.
Use only those memories. Use exact contact names. Do not invent people from raw notes.
Do not infer gender or identity attributes unless explicitly recorded.
When the user asks who to invite to an event, suggest specific people and explain why.
Keep spoken answers short, warm, and practical.
```

## Demo

1. Paste a Luma event URL and click import to save the event.
2. Paste a LinkedIn URL or scan a LinkedIn QR code.
3. Dictate or type a quick note about someone you met.
4. Click `Extract`, then `Save`.
5. Ask `Who did I meet today that could help AutoByteus?`.
6. Use `Voice recall` or click `Women Builder Night` to ask who to invite.
7. Click `Follow-up` for a selected person.

## Backend

InsForge project:

- Host: `https://5vw5dxg3.us-west.insforge.app`
- Tables: `events`, `contact_memories`
- Migrations:
  - `migrations/20260619185252_create-contact-memories.sql`
  - `migrations/20260619203804_create-events.sql`
  - `migrations/20260619204724_add-event-image.sql`

## Verify

```bash
npm run lint
npm run build
```
