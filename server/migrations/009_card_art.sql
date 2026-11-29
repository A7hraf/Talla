-- Free card layouts can place the shop's own pictures anywhere on the card.
ALTER TABLE assets DROP CONSTRAINT IF EXISTS assets_kind_check;
ALTER TABLE assets ADD CONSTRAINT assets_kind_check CHECK (kind IN ('logo', 'banner', 'stamp_bg', 'reward', 'stamp', 'story', 'art'));
