import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";

const schema = z.object({ request: z.string().trim().min(3).max(2000) });

function terms(value: string) {
  return new Set(value.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((word) => word.length > 2));
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Describe who or what kind of person you need to reach." }, { status: 400 });

  const [localRows, discoverableRows] = await Promise.all([
    sql`SELECT id, display_name AS "displayName", descriptors, context FROM directory_entries WHERE owner_id = ${user.id}`,
    sql`SELECT c.user_id AS id, c.handle, c.display_name AS "displayName", c.descriptors, c.context
      FROM calling_cards c
      WHERE c.discoverable = TRUE AND c.user_id <> ${user.id}
        AND NOT EXISTS (
          SELECT 1 FROM directory_entries e
          WHERE e.owner_id = ${user.id} AND e.claimed_user_id = c.user_id
        )`,
  ]);

  const queryTerms = terms(parsed.data.request);
  const rank = (person: { id: string; displayName: string; descriptors: string; context: string; handle?: string }, source: "address-book" | "discovery") => {
    const profileTerms = terms(`${person.displayName} ${person.descriptors} ${person.context}`);
    const overlap = [...queryTerms].filter((term) => profileTerms.has(term));
    const score = queryTerms.size ? overlap.length / queryTerms.size : 0;
    return { id: person.id, displayName: person.displayName, descriptors: person.descriptors, score: Number(score.toFixed(2)), matchedTerms: overlap, source, ...(source === "discovery" ? { handle: person.handle } : {}) };
  };

  const localMatches = (localRows as Array<{ id: string; displayName: string; descriptors: string; context: string }>)
    .map((person) => rank(person, "address-book"));
  const newMatches = (discoverableRows as Array<{ id: string; handle: string; displayName: string; descriptors: string; context: string }>)
    .map((person) => rank(person, "discovery"));

  const matches = [...localMatches, ...newMatches]
    .filter((person) => person.score >= 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  return NextResponse.json({
    matches,
    method: "local-keyword-baseline",
    note: "Matches are suggestions only. Discoverable calling cards are opt-in; a match does not authorize contact or create a relationship.",
  });
}
