# RecallMe MVP Requirements

## Status

Design-ready

## Goal

Build RecallMe, a voice-first personal relationship memory app for hackathons and startup events. Users can capture someone they just met, attach a LinkedIn URL or QR result, turn a messy note into a structured contact memory, save it to InsForge, search memories naturally, and generate a follow-up message.

## In-Scope Requirements

| ID | Requirement | Expected Outcome |
| --- | --- | --- |
| R-001 | Capture memory input | User can enter or dictate a messy note and optional LinkedIn URL/event name. |
| R-002 | Structure memory with AI | Nebius extracts name, role, company, project, background, relevance, tags, and follow-up details from the note. |
| R-003 | Persist relationship memories | Contact cards are saved to InsForge and listed after reload. |
| R-004 | Search relationship memory | User can ask natural-language questions and receive ranked relevant people. |
| R-005 | Generate follow-up | User can generate a tailored follow-up message from a saved contact. |
| R-006 | Demo resilience | If Vapi assistant id or AI calls are unavailable, the app remains demoable with manual text/fallback logic. |

## Acceptance Criteria

| ID | Maps To | Criteria |
| --- | --- | --- |
| AC-001 | R-001 | User can create a card from a typed or dictated note without page navigation. |
| AC-002 | R-002 | Extract action returns structured JSON fields and visible tags from a messy note. |
| AC-003 | R-003 | Saved cards persist in InsForge table `contact_memories` and reload into the UI. |
| AC-004 | R-004 | Search query returns contacts whose structured fields or raw note match the intent. |
| AC-005 | R-005 | Follow-up generator produces a copyable message referencing event/context. |
| AC-006 | R-006 | Missing `VAPI_ASSISTANT_ID` does not block demo; browser speech/manual text remain available. |

## Constraints And Dependencies

- Use InsForge for backend storage.
- Use Nebius server-side for structured extraction, search answer synthesis, and follow-up generation.
- Use Vapi public key/client path when assistant id is configured; otherwise provide browser speech fallback.
- Do not hardcode API keys in source.
- UI should be immediately usable as the first screen, not a landing page.

## Assumptions

- Single-user hackathon demo; authentication is out of scope.
- LinkedIn API scraping is out of scope; the app stores a pasted/scanned LinkedIn URL as identity anchor.
- QR scanning can be represented by a paste/open camera workflow if browser support is constrained.

## Risk

- Nebius model availability may vary; provide deterministic fallback extraction and follow-up.
- Vapi assistant id is currently empty; Vapi integration must be optional.

## Coverage Map

| Requirement | Use Cases |
| --- | --- |
| R-001 | UC-001 |
| R-002 | UC-001 |
| R-003 | UC-001, UC-004 |
| R-004 | UC-002 |
| R-005 | UC-003 |
| R-006 | UC-001, UC-003 |

| Acceptance Criteria | Stage 7 Scenario |
| --- | --- |
| AC-001 | SC-001 |
| AC-002 | SC-001 |
| AC-003 | SC-002 |
| AC-004 | SC-003 |
| AC-005 | SC-004 |
| AC-006 | SC-005 |
