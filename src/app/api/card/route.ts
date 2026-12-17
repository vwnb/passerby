import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";

const schema = z.object({
  handle: z.string().trim().min(3).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  displayName: z.string().trim().min(1).max(120),
  descriptors: z.string().trim().min(2).max(1000),
  context: z.string().trim().max(1000).optional().default(""),
  discoverable: z.boolean().optional().default(false),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const rows = await sql`SELECT handle, display_name AS "displayName", descriptors, context, discoverable FROM calling_cards WHERE user_id = ${user.id} LIMIT 1`;
  return NextResponse.json({ card: rows[0] ?? null });
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Add a valid phrase, name, and useful details." }, { status: 400 });
  const { handle, displayName, descriptors, context, discoverable } = parsed.data;
  try {
    const rows = await sql`INSERT INTO calling_cards (user_id, handle, display_name, descriptors, context, discoverable, updated_at)
      VALUES (${user.id}, ${handle}, ${displayName}, ${descriptors}, ${context}, ${discoverable}, NOW())
      ON CONFLICT (user_id) DO UPDATE SET handle = EXCLUDED.handle, display_name = EXCLUDED.display_name,
        descriptors = EXCLUDED.descriptors, context = EXCLUDED.context, discoverable = EXCLUDED.discoverable, updated_at = NOW()
      RETURNING handle, display_name AS "displayName", descriptors, context, discoverable`;
    return NextResponse.json({ card: rows[0] });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "23505") {
      return NextResponse.json({ error: "That phrase is already in use. Choose another one." }, { status: 409 });
    }
    throw error;
  }
}
