-- Staff sign in with a username and password (no more shared shop code + 4-digit PIN).
ALTER TABLE staff ALTER COLUMN pin_hash DROP NOT NULL;
ALTER TABLE staff ALTER COLUMN pin_lookup DROP NOT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS password_hash text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS must_change boolean NOT NULL DEFAULT false;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS failed_logins int NOT NULL DEFAULT 0;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS locked_until timestamptz;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS pw_version int NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS staff_username_uq ON staff (lower(username)) WHERE username IS NOT NULL;
-- Old PINs stop working: every PIN session and PIN is retired.
UPDATE staff SET pin_hash = NULL, pin_lookup = NULL, pw_version = pw_version + 1;

-- Shop owners are created by the platform admin; they set their own password at first sign-in.
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_logins int NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS pw_version int NOT NULL DEFAULT 0;
ALTER TABLE platform_admins ADD COLUMN IF NOT EXISTS failed_logins int NOT NULL DEFAULT 0;
ALTER TABLE platform_admins ADD COLUMN IF NOT EXISTS locked_until timestamptz;

-- Shops ask to join from the website; only the admin creates them.
CREATE TABLE IF NOT EXISTS shop_requests (
  id text PRIMARY KEY,
  business_name text NOT NULL,
  business_type text,
  name text NOT NULL,
  phone text NOT NULL,
  email text,
  note text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'done', 'rejected')),
  merchant_id text REFERENCES merchants(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shop_requests_created ON shop_requests (created_at DESC);
