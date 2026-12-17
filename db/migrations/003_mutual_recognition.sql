ALTER TABLE directory_entries
  ADD COLUMN IF NOT EXISTS claimed_user_id UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE directory_entries
  ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS directory_entries_owner_claimed_user_idx
  ON directory_entries(owner_id, claimed_user_id)
  WHERE claimed_user_id IS NOT NULL;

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
