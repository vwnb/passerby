import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";

const schema = z.object({ action: z.enum(["accept", "decline"]) });
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose accept or decline." }, { status: 400 });

  if (parsed.data.action === "decline") {
    const rows = await sql`
      UPDATE connection_requests SET status = 'declined', responded_at = NOW()
      WHERE id = ${id} AND recipient_id = ${user.id} AND status = 'pending' AND expires_at > NOW()
      RETURNING id
    `;
    if (!rows.length) return NextResponse.json({ error: "Request not found or no longer pending." }, { status: 404 });
    return NextResponse.json({ ok: true, status: "declined" });
  }

  const direct = await sql`
    WITH pending AS (
      SELECT r.id, r.sender_id, r.recipient_id,
        sender.handle AS sender_handle, sender.display_name AS sender_name,
        sender.descriptors AS sender_descriptors, sender.context AS sender_context,
        recipient.handle AS recipient_handle, recipient.display_name AS recipient_name,
        recipient.descriptors AS recipient_descriptors, recipient.context AS recipient_context
      FROM connection_requests r
      JOIN calling_cards sender ON sender.user_id = r.sender_id
      JOIN calling_cards recipient ON recipient.user_id = r.recipient_id
      WHERE r.id = ${id} AND r.entry_id IS NULL AND r.recipient_id = ${user.id}
        AND r.status = 'pending' AND r.expires_at > NOW()
      FOR UPDATE OF r
    ),
    recipient_entry AS (
      INSERT INTO directory_entries
        (owner_id, display_name, descriptors, context, relationship_asserted_at, claimed_user_id, claimed_at)
      SELECT p.recipient_id, p.sender_name, p.sender_descriptors, p.sender_context, NOW(), p.sender_id, NOW()
      FROM pending p
      ON CONFLICT (owner_id, claimed_user_id) WHERE claimed_user_id IS NOT NULL DO NOTHING
      RETURNING id
    ),
    sender_entry AS (
      INSERT INTO directory_entries
        (owner_id, display_name, descriptors, context, relationship_asserted_at, claimed_user_id, claimed_at)
      SELECT p.sender_id, p.recipient_name, p.recipient_descriptors, p.recipient_context, NOW(), p.recipient_id, NOW()
      FROM pending p
      ON CONFLICT (owner_id, claimed_user_id) WHERE claimed_user_id IS NOT NULL DO NOTHING
      RETURNING id
    ),
    accepted AS (
      UPDATE connection_requests r SET status = 'accepted', responded_at = NOW()
      FROM pending p
      WHERE r.id = p.id
      RETURNING r.id
    )
    SELECT id FROM accepted
  `;
  if (direct.length) {
    return NextResponse.json({ ok: true, status: "accepted", message: "You are now mutually recognized. A private entry has been added to each address book." });
  }

  const rows = await sql`
    WITH pending AS (
      SELECT r.id, r.entry_id, r.sender_id, r.recipient_id,
        c.display_name AS sender_name, c.descriptors AS sender_descriptors, c.context AS sender_context
      FROM connection_requests r
      JOIN calling_cards c ON c.user_id = r.sender_id
      WHERE r.id = ${id} AND r.entry_id IS NOT NULL AND r.recipient_id = ${user.id}
        AND r.status = 'pending' AND r.expires_at > NOW()
      FOR UPDATE OF r
    ),
    claimed AS (
      UPDATE directory_entries e
      SET claimed_user_id = p.recipient_id, claimed_at = COALESCE(e.claimed_at, NOW())
      FROM pending p
      WHERE e.id = p.entry_id AND e.owner_id = p.sender_id
        AND (e.claimed_user_id IS NULL OR e.claimed_user_id = p.recipient_id)
      RETURNING e.id
    ),
    reciprocal AS (
      INSERT INTO directory_entries
        (owner_id, display_name, descriptors, context, relationship_asserted_at, claimed_user_id, claimed_at)
      SELECT p.recipient_id, p.sender_name, p.sender_descriptors, p.sender_context, NOW(), p.sender_id, NOW()
      FROM pending p JOIN claimed ON TRUE
      ON CONFLICT (owner_id, claimed_user_id) WHERE claimed_user_id IS NOT NULL DO NOTHING
      RETURNING id
    ),
    accepted AS (
      UPDATE connection_requests r SET status = 'accepted', responded_at = NOW()
      FROM pending p JOIN claimed ON TRUE
      WHERE r.id = p.id
      RETURNING r.id
    )
    SELECT id FROM accepted
  `;
  if (!rows.length) {
    return NextResponse.json({ error: "Request not found, expired, or its directory entry is no longer available." }, { status: 409 });
  }
  return NextResponse.json({ ok: true, status: "accepted", message: "You are now mutually recognized. A private entry has been added to each address book." });
}
