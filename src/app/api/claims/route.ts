import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";

const schema = z.object({
  code: z.string().trim().min(20).max(100),
});

function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid invitation code." }, { status: 400 });

  try {
    const rows = await sql`
      WITH claimed AS (
        UPDATE directory_entries AS entry
        SET claimed_user_id = ${user.id}, claimed_at = NOW()
        FROM entry_claim_invitations AS invitation
        WHERE invitation.code_hash = ${hashCode(parsed.data.code)}
          AND invitation.entry_id = entry.id
          AND invitation.owner_id = entry.owner_id
          AND invitation.expires_at > NOW()
          AND invitation.claimed_at IS NULL
          AND entry.claimed_user_id IS NULL
          AND entry.owner_id <> ${user.id}
        RETURNING entry.display_name AS "displayName", invitation.id AS "invitationId"
      )
      UPDATE entry_claim_invitations AS invitation
      SET claimed_by = ${user.id}, claimed_at = NOW()
      FROM claimed
      WHERE invitation.id = claimed."invitationId"
      RETURNING claimed."displayName"
    `;

    if (!rows.length) {
      return NextResponse.json({
        error: "This invitation is invalid, expired, already used, or cannot be claimed by this account.",
      }, { status: 409 });
    }

    return NextResponse.json({
      ok: true,
      displayName: rows[0].displayName,
      message: "You confirmed that this address-book entry represents you. The other person can now see the mutual recognition.",
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "23505") {
      return NextResponse.json({ error: "Your account is already represented in that address book." }, { status: 409 });
    }
    throw error;
  }
}
