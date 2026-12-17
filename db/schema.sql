CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS directory_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  descriptors TEXT NOT NULL,
  context TEXT NOT NULL DEFAULT '',
  relationship_asserted_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS directory_entries_owner_created_idx ON directory_entries(owner_id, created_at DESC);
ALTER TABLE directory_entries ADD COLUMN IF NOT EXISTS claimed_user_id UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE directory_entries ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS directory_entries_owner_claimed_user_idx
  ON directory_entries(owner_id, claimed_user_id) WHERE claimed_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS entry_claim_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL REFERENCES directory_entries(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  claimed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  claimed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS entry_claim_invitations_entry_idx
  ON entry_claim_invitations(entry_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS entry_claim_invitations_one_pending_per_entry_idx
  ON entry_claim_invitations(entry_id) WHERE claimed_at IS NULL;

CREATE TABLE IF NOT EXISTS calling_cards (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  handle TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  descriptors TEXT NOT NULL,
  context TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tenant isolation is enforced in every API query using the verified session owner.
-- Do not enable RLS until the DB adapter can set a transaction-local app.user_id
-- on the same connection as each query (Neon HTTP queries are stateless).
