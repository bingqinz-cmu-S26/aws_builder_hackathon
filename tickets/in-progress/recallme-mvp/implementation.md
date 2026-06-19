# Implementation Plan

## Solution Sketch

RecallMe will be a Next.js app with one main dashboard screen. The app owns three boundaries:

- UI boundary: capture panel, memory cards, search results, and follow-up composer.
- API boundary: Next.js route handlers for Nebius extraction/search/follow-up and InsForge CRUD.
- Backend boundary: InsForge table `contact_memories` as the durable store.

## Files To Add

| File | Responsibility |
| --- | --- |
| `package.json` | Scripts and dependencies. |
| `src/app/page.tsx` | Main RecallMe experience. |
| `src/app/api/ai/extract/route.ts` | Nebius structured extraction with fallback. |
| `src/app/api/ai/search/route.ts` | Natural-language memory search answer. |
| `src/app/api/ai/follow-up/route.ts` | Follow-up message generation. |
| `src/app/api/memories/route.ts` | List/create InsForge contact memories. |
| `src/app/api/memories/[id]/route.ts` | Update/delete individual memories. |
| `src/lib/insforge.ts` | Server-side InsForge client helpers. |
| `src/lib/nebius.ts` | Server-side Nebius client helpers. |
| `src/lib/memory.ts` | Shared memory types and fallback extract/search helpers. |

## Implementation Tracking

| Task | Status |
| --- | --- |
| Scaffold Next.js app | Completed |
| Create InsForge migration/table | Completed |
| Implement API routes | Completed |
| Implement UI | Completed |
| Validate build and API | Completed |

## Implementation Results

- Added Next.js app with RecallMe dashboard.
- Added InsForge migration `migrations/20260619185252_create-contact-memories.sql`.
- Added Nebius-backed extraction, search synthesis, and follow-up generation with deterministic fallback.
- Added Vapi Web SDK entry point; current env has public key but no assistant id, so browser dictation remains the active fallback.
- Added LinkedIn URL capture and browser QR scan path through `BarcodeDetector` where supported.

## Verification Plan

- `npm run lint`: Passed.
- `npm run build`: Passed.
- API smoke test: Passed for extract, InsForge save/list, search, and follow-up.
- Browser check: Passed with Playwright/Chrome at `artifacts/recallme-interaction.png`.
