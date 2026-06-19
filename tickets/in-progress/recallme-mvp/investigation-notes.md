# Investigation Notes

## Questions

- What is already in the repo?
- How should InsForge be accessed for database work?
- What MVP feature set is realistic for a live hackathon demo?

## Source Log

- Local files: `AGENTS.md`, `.env`, `.insforge/project.json`.
- Commands:
  - `rg --files` found only `AGENTS.md` before implementation.
  - `npx @insforge/cli current` confirmed project `AWS_Builder_Hackathon`, app key `5vw5dxg3`, host `https://5vw5dxg3.us-west.insforge.app`.
  - `npx @insforge/cli metadata` showed no database tables.
  - `npx @insforge/cli docs instructions`, `docs db typescript`, and `docs db rest-api` documented SDK creation, array inserts, and REST endpoints.
  - `npx @insforge/cli db migrations --help` documented local migration flow.
- External constraints from earlier product discussion:
  - LinkedIn API profile reads are not reliable for 4-hour MVP; store LinkedIn URL only.
  - Vapi assistant id is not configured yet.

## Findings

- Repo is effectively empty and can be scaffolded cleanly.
- InsForge should be used through CLI for schema and SDK/REST from app code for CRUD.
- InsForge inserts require array bodies.
- Single table is enough for demo because event, LinkedIn, tags, relevance, and follow-up metadata all belong to the captured memory card.
- Next.js API routes are a good boundary for Nebius calls because `NEBIUS_API_KEY` must remain server-only.

## Triage

Scope: Small. Although it touches frontend, API routes, and storage, this is a greenfield hackathon MVP with one domain entity and limited flows.
