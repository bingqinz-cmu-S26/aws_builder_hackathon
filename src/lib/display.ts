const EVENT_TITLE_OVERRIDES: Array<[RegExp, string]> = [
  [/midsummer multimodal ai hackathon/i, "Midsummer Multimodal AI"],
  [/ai & deeptech startup competition/i, "AI & Deeptech Competition"],
  [/artificially unintelligent/i, "SF Tech Comedy"],
  [/render localhost/i, "localhost:2026 SF"],
  [/hardware pitch night/i, "Hardware Pitch Night"],
  [/humanoids over coffee/i, "Humanoids over Coffee"],
  [/cafe cursor/i, "Cafe Cursor SF"],
  [/clickhouse \+ hex/i, "ClickHouse x Hex"],
  [/next\.js night/i, "Next.js Night SF"]
];

export function compactEventTitle(value?: string) {
  const title = value?.trim() || "";
  if (!title) return "";
  const override = EVENT_TITLE_OVERRIDES.find(([pattern]) => pattern.test(title));
  if (override) return override[1];
  return title
    .replace(/\s+-\s+Over\s+.*/i, "")
    .replace(/\s+\|\s+.*/i, "")
    .replace(/\s+\([^)]*\)\s*$/i, "")
    .trim();
}
