import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };

function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

export async function POST(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { id } = await context.params;
  const entries = await sql`
    SELECT id FROM directory_entries
    WHERE id = ${id} AND owner_id = ${user.id} AND claimed_user_id IS NULL
    LIMIT 1
  `;
  if (!entries.length) {
    return NextResponse.json({ error: "Entry not found or already mutually recognized." }, { status: 404 });
  }

  const code = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  try {
    await sql`
      DELETE FROM entry_claim_invitations
      WHERE entry_id = ${id} AND owner_id = ${user.id} AND claimed_at IS NULL
    `;
    await sql`
      INSERT INTO entry_claim_invitations (entry_id, owner_id, code_hash, expires_at)
      VALUES (${id}, ${user.id}, ${hashCode(code)}, ${expiresAt.toISOString()})
    `;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "23505") {
      return NextResponse.json({ error: "An invitation was just created for this entry. Please try again." }, { status: 409 });
    }
    throw error;
  }

  return NextResponse.json({ code, expiresAt: expiresAt.toISOString() }, { status: 201 });
}
