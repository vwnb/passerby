ALTER TABLE directory_entries
  ADD COLUMN IF NOT EXISTS claimed_user_id UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE directory_entries
  ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS directory_entries_owner_claimed_user_idx
  ON directory_entries(owner_id, claimed_user_id)
  WHERE claimed_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS connection_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL REFERENCES directory_entries(id) ON DELETE CASCADE,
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

-- Invitation codes are replaced by account-to-account connection requests.
DROP TABLE IF EXISTS entry_claim_invitations;
