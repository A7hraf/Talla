-- Talla schema v1. Every business table carries merchant_id (multi-tenant).

CREATE TABLE merchants (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  business_type TEXT NOT NULL DEFAULT 'cafe',
  logo_letter   TEXT NOT NULL DEFAULT 'ط',
  logo_color    TEXT NOT NULL DEFAULT '#FF6B5B',
  phone         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id            TEXT PRIMARY KEY,
  merchant_id   TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'manager')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE branches (
  id            TEXT PRIMARY KEY,
  merchant_id   TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  address       TEXT,
  lat           DOUBLE PRECISION,
  lng           DOUBLE PRECISION,
  notify_radius INTEGER NOT NULL DEFAULT 150,
  notify_text   TEXT,
  active        BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX branches_merchant ON branches(merchant_id);

CREATE TABLE staff (
  id           TEXT PRIMARY KEY,
  merchant_id  TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  branch_id    TEXT REFERENCES branches(id) ON DELETE SET NULL,
  name         TEXT NOT NULL,
  phone        TEXT,
  role         TEXT NOT NULL DEFAULT 'cashier' CHECK (role IN ('cashier', 'manager')),
  pin_hash     TEXT NOT NULL,
  pin_lookup   TEXT NOT NULL,
  active       BOOLEAN NOT NULL DEFAULT true,
  last_seen_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (merchant_id, pin_lookup)
);
CREATE INDEX staff_merchant ON staff(merchant_id);

CREATE TABLE programs (
  merchant_id     TEXT PRIMARY KEY REFERENCES merchants(id) ON DELETE CASCADE,
  theme           TEXT NOT NULL DEFAULT 'house',
  color           TEXT NOT NULL DEFAULT 'teal',
  stamps_required INTEGER NOT NULL DEFAULT 10 CHECK (stamps_required BETWEEN 4 AND 20),
  reward_text     TEXT NOT NULL DEFAULT 'مشروب مجاني',
  points_per_omr  INTEGER NOT NULL DEFAULT 10,
  redeem_points   INTEGER NOT NULL DEFAULT 100,
  redeem_value    NUMERIC(10,3) NOT NULL DEFAULT 0.5,
  cashback_pct    NUMERIC(5,2) NOT NULL DEFAULT 0,
  welcome_stamps  INTEGER NOT NULL DEFAULT 0,
  tiers           JSONB NOT NULL,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE customers (
  id              TEXT PRIMARY KEY,
  merchant_id     TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  phone           TEXT NOT NULL,
  birthday        DATE,
  tier            TEXT NOT NULL DEFAULT 'regular',
  points          INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
  lifetime_points INTEGER NOT NULL DEFAULT 0,
  stamps          INTEGER NOT NULL DEFAULT 0 CHECK (stamps >= 0),
  rewards         INTEGER NOT NULL DEFAULT 0 CHECK (rewards >= 0),
  cashback        NUMERIC(10,3) NOT NULL DEFAULT 0 CHECK (cashback >= 0),
  total_spent     NUMERIC(12,3) NOT NULL DEFAULT 0,
  visits          INTEGER NOT NULL DEFAULT 0,
  last_visit_at   TIMESTAMPTZ,
  joined_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  card_token      TEXT NOT NULL UNIQUE,
  code            TEXT NOT NULL,
  whatsapp_opt_in BOOLEAN NOT NULL DEFAULT true,
  source          TEXT NOT NULL DEFAULT 'link',
  UNIQUE (merchant_id, phone),
  UNIQUE (merchant_id, code)
);
CREATE INDEX customers_last_visit ON customers(merchant_id, last_visit_at);

CREATE TABLE campaigns (
  id            TEXT PRIMARY KEY,
  merchant_id   TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  kind          TEXT NOT NULL DEFAULT 'multiplier' CHECK (kind IN ('multiplier', 'bonus_stamp', 'message')),
  multiplier    DOUBLE PRECISION NOT NULL DEFAULT 2,
  bonus_stamps  INTEGER NOT NULL DEFAULT 0,
  audience      TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'premium', 'at_risk', 'new')),
  weekdays      INTEGER[] NOT NULL DEFAULT '{}',
  start_hour    INTEGER,
  end_hour      INTEGER,
  starts_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at       TIMESTAMPTZ,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'ended')),
  message       TEXT,
  send_wallet   BOOLEAN NOT NULL DEFAULT true,
  send_whatsapp BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX campaigns_merchant ON campaigns(merchant_id, status);

CREATE TABLE transactions (
  id             TEXT PRIMARY KEY,
  merchant_id    TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  customer_id    TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  branch_id      TEXT REFERENCES branches(id) ON DELETE SET NULL,
  staff_id       TEXT REFERENCES staff(id) ON DELETE SET NULL,
  campaign_id    TEXT REFERENCES campaigns(id) ON DELETE SET NULL,
  type           TEXT NOT NULL CHECK (type IN ('join', 'visit', 'purchase', 'reward_redeem', 'points_redeem', 'cashback_redeem', 'adjust', 'tier_up')),
  amount_omr     NUMERIC(10,3),
  discount_omr   NUMERIC(10,3),
  points_delta   INTEGER NOT NULL DEFAULT 0,
  stamps_delta   INTEGER NOT NULL DEFAULT 0,
  rewards_delta  INTEGER NOT NULL DEFAULT 0,
  cashback_delta NUMERIC(10,3) NOT NULL DEFAULT 0,
  note           TEXT,
  flagged        BOOLEAN NOT NULL DEFAULT false,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX tx_merchant_time ON transactions(merchant_id, created_at);
CREATE INDEX tx_customer_time ON transactions(customer_id, created_at);
CREATE INDEX tx_staff_time ON transactions(staff_id, created_at);

CREATE TABLE messages (
  id          TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  campaign_id TEXT REFERENCES campaigns(id) ON DELETE SET NULL,
  channel     TEXT NOT NULL CHECK (channel IN ('whatsapp', 'wallet')),
  body        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'queued',
  link        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX messages_merchant ON messages(merchant_id, created_at);
