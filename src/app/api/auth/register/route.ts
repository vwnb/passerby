import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, hashPassword } from "@/lib/auth";
import { sql } from "@/lib/db";

const schema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(12).max(128),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Use a valid email and a password of at least 12 characters." }, { status: 400 });

  const email = parsed.data.email.trim().toLowerCase();
  try {
    const passwordHash = await hashPassword(parsed.data.password);
    const rows = await sql`INSERT INTO users (email, password_hash) VALUES (${email}, ${passwordHash}) RETURNING id, email`;
    const user = rows[0] as { id: string; email: string };
    await createSession(user.id);
    return NextResponse.json({ user }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not create account. The email may already be registered." }, { status: 409 });
  }
}
