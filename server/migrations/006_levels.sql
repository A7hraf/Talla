-- Flexible levels: each shop picks what moves members up; completed stamp cards are counted.
ALTER TABLE programs ADD COLUMN tier_metric TEXT NOT NULL DEFAULT 'points' CHECK (tier_metric IN ('points', 'visits', 'spend', 'cards'));
ALTER TABLE customers ADD COLUMN cards_completed INTEGER NOT NULL DEFAULT 0;
UPDATE customers c SET cards_completed = coalesce((SELECT sum(t.rewards_delta) FROM transactions t WHERE t.customer_id = c.id AND t.rewards_delta > 0
  AND t.type IN ('visit', 'purchase', 'birthday_gift', 'referral_bonus', 'challenge_bonus')), 0);
