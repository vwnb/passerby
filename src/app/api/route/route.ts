import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";

const schema = z.object({ request: z.string().trim().min(3).max(2000) });

function terms(value: string) {
  return new Set(value.toLowerCase().normalize("NFKD").replace(/[^\\p{L}\\p{N}\\s]/gu, " ").split(/\\s+/).filter((word) => word.length > 2));
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Describe what kind of person you need to reach." }, { status: 400 });

  const rows = await sql`SELECT id, display_name AS "displayName", descriptors, context FROM directory_entries WHERE owner_id = ${user.id}`;
  const queryTerms = terms(parsed.data.request);
  const ranked = (rows as Array<{ id: string; displayName: string; descriptors: string; context: string }>).map((person) => {
    const profileTerms = terms(`${person.displayName} ${person.descriptors} ${person.context}`);
    const overlap = [...queryTerms].filter((term) => profileTerms.has(term));
    const score = queryTerms.size ? overlap.length / queryTerms.size : 0;
    return { id: person.id, displayName: person.displayName, descriptors: person.descriptors, score: Number(score.toFixed(2)), matchedTerms: overlap };
  }).filter((person) => person.score >= 0.2).sort((a, b) => b.score - a.score).slice(0, 5);

  return NextResponse.json({
    matches: ranked,
    method: "local-keyword-baseline",
    note: "This is a lexical prototype, not embedding-based intent classification. Matches are suggestions only; they do not authorize contact or create relationships.",
  });
}
