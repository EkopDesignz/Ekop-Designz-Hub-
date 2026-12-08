
CREATE TABLE IF NOT EXISTS hub_members (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  password_hash TEXT,
  google_sub TEXT UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT hub_members_auth_method CHECK (password_hash IS NOT NULL OR google_sub IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS hub_members_created_idx ON hub_members(created_at DESC);
