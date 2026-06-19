# API And E2E Testing

## Result

Pass

## Scenario Matrix

| Scenario | Acceptance Criteria | Mode | Evidence | Result |
| --- | --- | --- | --- | --- |
| SC-001 Extract memory | AC-001, AC-002, AC-006 | API | `POST /api/ai/extract`; Nebius path passed for Daniel, fallback path passed for Sarah before normalizer fix. | Passed |
| SC-002 Persist memory | AC-003 | API + InsForge CLI | `POST /api/memories`; `npx @insforge/cli db query` showed Sarah Chen and Daniel Park rows. | Passed |
| SC-003 Search memory | AC-004 | API + Browser | `POST /api/ai/search`; Playwright clicked Search and answer mentioned Daniel/Sarah. | Passed |
| SC-004 Generate follow-up | AC-005 | API + Browser | `POST /api/ai/follow-up`; Playwright clicked Follow-up and right panel updated. | Passed |
| SC-005 Vapi fallback | AC-006 | Browser | `/api/config` exposes public key and empty assistant id; UI shows `Vapi fallback` and Dictate remains available. | Passed |

## Commands

```bash
npm run lint
npm run build
npx @insforge/cli db query "select name, linkedin_url, tags, created_at from contact_memories order by created_at desc limit 5;"
```

## Browser Evidence

- `artifacts/recallme-home.png`
- `artifacts/recallme-interaction.png`

## Notes

- Vapi live call was not executed because `VAPI_ASSISTANT_ID` is intentionally empty.
- QR scanning depends on browser `BarcodeDetector`; paste fallback is available.
