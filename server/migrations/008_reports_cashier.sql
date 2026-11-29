-- Reports and cashier: reward cost for ROI, monthly goals, undo with a full audit trail.
ALTER TABLE programs ADD COLUMN reward_cost_omr NUMERIC(10,3) NOT NULL DEFAULT 0.5 CHECK (reward_cost_omr >= 0);
ALTER TABLE merchants ADD COLUMN goals JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE transactions ADD COLUMN snapshot JSONB;

CREATE TABLE audit_log (
  id          TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  actor_kind  TEXT NOT NULL,
  actor_id    TEXT,
  actor_name  TEXT,
  action      TEXT NOT NULL,
  customer_id TEXT,
  detail      JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_merchant ON audit_log(merchant_id, created_at DESC);
