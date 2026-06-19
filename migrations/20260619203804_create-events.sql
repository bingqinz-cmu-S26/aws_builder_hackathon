CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL DEFAULT 'Untitled event',
  url TEXT,
  platform TEXT NOT NULL DEFAULT 'manual',
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  timezone TEXT,
  location TEXT,
  host TEXT,
  description TEXT,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  search_text TEXT NOT NULL DEFAULT '',
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS events_url_unique
  ON events (url)
  WHERE url IS NOT NULL AND url <> '';

CREATE INDEX IF NOT EXISTS events_created_at_idx
  ON events (created_at DESC);

CREATE INDEX IF NOT EXISTS events_starts_at_idx
  ON events (starts_at DESC);

CREATE INDEX IF NOT EXISTS events_search_text_idx
  ON events USING gin (to_tsvector('english', search_text));

CREATE OR REPLACE FUNCTION set_events_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS events_set_updated_at ON events;
CREATE TRIGGER events_set_updated_at
  BEFORE UPDATE ON events
  FOR EACH ROW
  EXECUTE FUNCTION set_events_updated_at();

ALTER TABLE contact_memories
  ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS contact_memories_event_id_idx
  ON contact_memories (event_id);

INSERT INTO events (title, platform, search_text, raw_payload)
SELECT DISTINCT
  contact_memories.event_name,
  'legacy',
  contact_memories.event_name,
  jsonb_build_object('source', 'legacy_event_name')
FROM contact_memories
WHERE contact_memories.event_name IS NOT NULL
  AND contact_memories.event_name <> ''
  AND NOT EXISTS (
    SELECT 1 FROM events WHERE events.title = contact_memories.event_name
  );

UPDATE contact_memories
SET event_id = events.id
FROM events
WHERE contact_memories.event_id IS NULL
  AND events.title = contact_memories.event_name;
