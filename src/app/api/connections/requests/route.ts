import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";

const schema = z.object({
  entryId: z.string().uuid().optional(),
  recipientHandle: z.string().trim().min(3).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const incoming = await sql`
    SELECT r.id, r.entry_id AS "entryId", r.status, r.created_at AS "createdAt",
      c.handle AS "senderHandle", c.display_name AS "senderName",
      c.descriptors AS "senderDescriptors", c.context AS "senderContext"
    FROM connection_requests r
    JOIN calling_cards c ON c.user_id = r.sender_id
    WHERE r.recipient_id = ${user.id} AND r.status = 'pending' AND r.expires_at > NOW()
    ORDER BY r.created_at DESC
  `;
  const outgoing = await sql`
    SELECT r.id, r.entry_id AS "entryId", r.status, r.created_at AS "createdAt",
      c.handle AS "recipientHandle", c.display_name AS "recipientName"
    FROM connection_requests r
    JOIN calling_cards c ON c.user_id = r.recipient_id
    WHERE r.sender_id = ${user.id} AND r.status IN ('pending', 'accepted', 'declined')
    ORDER BY r.created_at DESC
  `;
  return NextResponse.json({ incoming, outgoing });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a person and use their calling-card phrase." }, { status: 400 });

  const { entryId, recipientHandle } = parsed.data;
  if (!entryId) {
    const targets = await sql`
      SELECT target.user_id AS "recipientId"
      FROM calling_cards target
      JOIN calling_cards sender ON sender.user_id = ${user.id}
      WHERE target.handle = ${recipientHandle}
        AND target.user_id <> ${user.id}
        AND target.discoverable = TRUE
      LIMIT 1
    `;
    if (!targets.length) {
      return NextResponse.json({ error: "No discoverable calling card was found, or you need to save your own calling card first." }, { status: 404 });
    }
    try {
      const created = await sql`
        INSERT INTO connection_requests (entry_id, sender_id, recipient_id, status, expires_at)
        VALUES (NULL, ${user.id}, ${targets[0].recipientId}, 'pending', NOW() + INTERVAL '14 days')
        RETURNING id, expires_at AS "expiresAt"
      `;
      return NextResponse.json({ request: created[0] }, { status: 201 });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "23505") {
        return NextResponse.json({ error: "A connection request is already pending for this person." }, { status: 409 });
      }
      throw error;
    }
  }

  const rows = await sql`
    SELECT e.id, e.claimed_user_id AS "claimedUserId", target.user_id AS "recipientId"
    FROM directory_entries e
    JOIN calling_cards target ON target.handle = ${recipientHandle}
    JOIN calling_cards sender ON sender.user_id = ${user.id}
    WHERE e.id = ${entryId} AND e.owner_id = ${user.id}
      AND target.user_id <> ${user.id}
      AND (e.claimed_user_id IS NULL OR e.claimed_user_id = target.user_id)
    LIMIT 1
  `;
  if (!rows.length) {
    return NextResponse.json({ error: "No matching calling card was found, you need to save your own calling card first, or the entry is already linked to another account." }, { status: 404 });
  }

  const reverse = await sql`
    SELECT id FROM directory_entries
    WHERE owner_id = ${rows[0].recipientId} AND claimed_user_id = ${user.id}
    LIMIT 1
  `;
  if (reverse.length) {
    await sql`
      UPDATE directory_entries SET claimed_user_id = ${rows[0].recipientId}, claimed_at = COALESCE(claimed_at, NOW())
      WHERE id = ${entryId} AND owner_id = ${user.id}
        AND (claimed_user_id IS NULL OR claimed_user_id = ${rows[0].recipientId})
    `;
    return NextResponse.json({ ok: true, alreadyConnected: true, message: "Both address books already contain a recognized entry for one another." });
  }

  try {
    const created = await sql`
      INSERT INTO connection_requests (entry_id, sender_id, recipient_id, status, expires_at)
      VALUES (${entryId}, ${user.id}, ${rows[0].recipientId}, 'pending', NOW() + INTERVAL '14 days')
      RETURNING id, expires_at AS "expiresAt"
    `;
    return NextResponse.json({ request: created[0] }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "23505") {
      return NextResponse.json({ error: "A connection request is already pending for this entry and calling card." }, { status: 409 });
    }
    throw error;
  }
}
