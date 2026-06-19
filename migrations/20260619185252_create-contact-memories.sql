CREATE TABLE IF NOT EXISTS contact_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL DEFAULT 'Unknown person',
  role TEXT,
  company TEXT,
  project TEXT,
  background TEXT,
  relevance TEXT,
  follow_up TEXT,
  follow_up_date TEXT,
  linkedin_url TEXT,
  event_name TEXT NOT NULL DEFAULT 'Multimodal AI Hackathon',
  raw_note TEXT NOT NULL,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  search_text TEXT NOT NULL DEFAULT '',
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS contact_memories_linkedin_url_unique
  ON contact_memories (linkedin_url)
  WHERE linkedin_url IS NOT NULL AND linkedin_url <> '';

CREATE INDEX IF NOT EXISTS contact_memories_created_at_idx
  ON contact_memories (created_at DESC);

CREATE INDEX IF NOT EXISTS contact_memories_search_text_idx
  ON contact_memories USING gin (to_tsvector('english', search_text));

CREATE OR REPLACE FUNCTION set_contact_memories_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS contact_memories_set_updated_at ON contact_memories;
CREATE TRIGGER contact_memories_set_updated_at
  BEFORE UPDATE ON contact_memories
  FOR EACH ROW
  EXECUTE FUNCTION set_contact_memories_updated_at();
