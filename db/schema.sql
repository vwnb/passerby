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

CREATE TABLE IF NOT EXISTS connection_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID REFERENCES directory_entries(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ,
  CONSTRAINT connection_requests_not_self CHECK (sender_id <> recipient_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS connection_requests_one_pending_idx
  ON connection_requests(entry_id, recipient_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS connection_requests_recipient_pending_idx
  ON connection_requests(recipient_id, created_at DESC) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS connection_requests_sender_idx
  ON connection_requests(sender_id, created_at DESC);


CREATE TABLE IF NOT EXISTS calling_cards (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  handle TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  descriptors TEXT NOT NULL,
  context TEXT NOT NULL DEFAULT '',
  discoverable BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tenant isolation is enforced in every API query using the verified session owner.
-- Do not enable RLS until the DB adapter can set a transaction-local app.user_id
-- on the same connection as each query (Neon HTTP queries are stateless).

CREATE UNIQUE INDEX IF NOT EXISTS connection_requests_one_direct_pending_idx
  ON connection_requests(sender_id, recipient_id)
  WHERE entry_id IS NULL AND status = 'pending';
