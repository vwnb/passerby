ALTER TABLE calling_cards
  ADD COLUMN IF NOT EXISTS discoverable BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE connection_requests
  ALTER COLUMN entry_id DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS connection_requests_one_direct_pending_idx
  ON connection_requests(sender_id, recipient_id)
  WHERE entry_id IS NULL AND status = 'pending';
