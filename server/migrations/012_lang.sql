-- the language a shop writes in: its customer pages, Wallet passes and default texts follow it
ALTER TABLE merchants ADD COLUMN IF NOT EXISTS lang text NOT NULL DEFAULT 'ar';
DO $$ BEGIN
  ALTER TABLE merchants ADD CONSTRAINT merchants_lang_chk CHECK (lang IN ('ar', 'en'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
