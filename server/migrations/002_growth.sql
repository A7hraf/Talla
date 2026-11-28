-- Growth features: refer-a-friend, birthday gift, visit ratings.
ALTER TABLE programs
  ADD COLUMN referral_stamps  INTEGER NOT NULL DEFAULT 1 CHECK (referral_stamps BETWEEN 0 AND 5),
  ADD COLUMN birthday_stamps  INTEGER NOT NULL DEFAULT 2 CHECK (birthday_stamps BETWEEN 0 AND 10),
  ADD COLUMN feedback_enabled BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE customers
  ADD COLUMN referred_by    TEXT REFERENCES customers(id) ON DELETE SET NULL,
  ADD COLUMN referral_code  TEXT,
  ADD COLUMN referral_paid  BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN birthday_year  INTEGER;

UPDATE customers SET referral_code = upper(substr(md5(id || random()::text), 1, 8)) WHERE referral_code IS NULL;
ALTER TABLE customers ALTER COLUMN referral_code SET NOT NULL;
CREATE UNIQUE INDEX customers_referral_code ON customers(merchant_id, referral_code);
CREATE INDEX customers_referred_by ON customers(referred_by);

ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_type_check;
ALTER TABLE transactions ADD CONSTRAINT transactions_type_check CHECK (type IN
  ('join', 'visit', 'purchase', 'reward_redeem', 'points_redeem', 'cashback_redeem', 'adjust', 'tier_up', 'referral_bonus', 'birthday_gift'));

CREATE TABLE feedback (
  id             TEXT PRIMARY KEY,
  merchant_id    TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  customer_id    TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  transaction_id TEXT UNIQUE REFERENCES transactions(id) ON DELETE SET NULL,
  branch_id      TEXT REFERENCES branches(id) ON DELETE SET NULL,
  staff_id       TEXT REFERENCES staff(id) ON DELETE SET NULL,
  rating         INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment        TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX feedback_merchant ON feedback(merchant_id, created_at DESC);
