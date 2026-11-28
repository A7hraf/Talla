-- Card designer: full design per program (with per-tier overrides), shop info for the card back, uploaded images.
ALTER TABLE programs ADD COLUMN design JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE merchants ADD COLUMN info JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE assets (
  id          TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('logo', 'banner', 'stamp_bg', 'reward')),
  mime        TEXT NOT NULL CHECK (mime IN ('image/png', 'image/jpeg')),
  data        BYTEA NOT NULL,
  width       INTEGER,
  height      INTEGER,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX assets_merchant ON assets(merchant_id, kind, created_at DESC);
