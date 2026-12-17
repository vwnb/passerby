import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";

const schema = z.object({
  displayName: z.string().trim().min(1).max(120),
  descriptors: z.string().trim().min(2).max(1000),
  context: z.string().trim().max(1000).optional().default(""),
  relationshipConfirmed: z.literal(true),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const people = await sql`
    SELECT id, display_name AS "displayName", descriptors, context, EXISTS (
      SELECT 1 FROM directory_entries reverse
      WHERE reverse.owner_id = directory_entries.claimed_user_id
        AND reverse.claimed_user_id = directory_entries.owner_id
    ) AS "mutuallyRecognized",
    CASE WHEN EXISTS (
      SELECT 1 FROM directory_entries reverse
      WHERE reverse.owner_id = directory_entries.claimed_user_id
        AND reverse.claimed_user_id = directory_entries.owner_id
    ) THEN recognized_card.display_name ELSE NULL END AS "recognizedName",
    claimed_at AS "recognizedAt", relationship_asserted_at AS "relationshipAssertedAt", created_at AS "createdAt"
    FROM directory_entries
    LEFT JOIN calling_cards recognized_card ON recognized_card.user_id = directory_entries.claimed_user_id
    WHERE owner_id = ${user.id} ORDER BY created_at DESC
  `;
  return NextResponse.json({ people });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Add a name, useful descriptors, and confirm the relationship." }, { status: 400 });
  const { displayName, descriptors, context } = parsed.data;
  const rows = await sql`
    INSERT INTO directory_entries (owner_id, display_name, descriptors, context, relationship_asserted_at)
    VALUES (${user.id}, ${displayName}, ${descriptors}, ${context}, NOW())
    RETURNING id, display_name AS "displayName", descriptors, context, relationship_asserted_at AS "relationshipAssertedAt", created_at AS "createdAt"
  `;
  return NextResponse.json({ person: rows[0] }, { status: 201 });
}
