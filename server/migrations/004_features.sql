-- Rewards menu, coupons, visit challenge, anti-fraud limits, points expiry, CRM fields.
CREATE TABLE rewards (
  id          TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  description TEXT,
  points      INTEGER NOT NULL CHECK (points > 0),
  icon        TEXT NOT NULL DEFAULT 'gift',
  active      BOOLEAN NOT NULL DEFAULT true,
  sort        INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX rewards_merchant ON rewards(merchant_id, active, points);

CREATE TABLE coupons (
  id             TEXT PRIMARY KEY,
  merchant_id    TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  customer_id    TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  title          TEXT NOT NULL,
  kind           TEXT NOT NULL CHECK (kind IN ('percent', 'amount', 'item')),
  value          NUMERIC(10,3) NOT NULL DEFAULT 0,
  min_bill       NUMERIC(10,3) NOT NULL DEFAULT 0,
  batch          TEXT,
  source         TEXT NOT NULL DEFAULT 'manual',
  expires_at     TIMESTAMPTZ,
  used_at        TIMESTAMPTZ,
  used_branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
  used_staff_id  TEXT REFERENCES staff(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX coupons_customer ON coupons(customer_id, used_at, expires_at);
CREATE INDEX coupons_batch ON coupons(merchant_id, batch);

ALTER TABLE programs
  ADD COLUMN stamp_cooldown_min INTEGER NOT NULL DEFAULT 0 CHECK (stamp_cooldown_min BETWEEN 0 AND 1440),
  ADD COLUMN daily_stamp_limit  INTEGER NOT NULL DEFAULT 0 CHECK (daily_stamp_limit BETWEEN 0 AND 20),
  ADD COLUMN points_expiry_days INTEGER NOT NULL DEFAULT 0 CHECK (points_expiry_days BETWEEN 0 AND 1095),
  ADD COLUMN challenge          JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE customers
  ADD COLUMN tags  TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN notes TEXT;
CREATE INDEX customers_tags ON customers USING gin(tags);

ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_type_check;
ALTER TABLE transactions ADD CONSTRAINT transactions_type_check CHECK (type IN
  ('join', 'visit', 'purchase', 'reward_redeem', 'points_redeem', 'cashback_redeem', 'adjust', 'tier_up', 'referral_bonus', 'birthday_gift',
   'catalog_redeem', 'coupon_redeem', 'challenge_bonus', 'points_expire'));
