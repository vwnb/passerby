# Passerby

A private reachability directory built around explicit communication relationships.

Passerby is not a global people-search engine, public identity registry, or open routing table. A directory grows only when its owner makes the assertion: **“this person is mine.”** That assertion records a legitimate communication relationship; it does not prove identity, grant consent, or authorize anyone to act on another person's behalf.

## Current MVP

- Email/password accounts with salted scrypt password hashes and opaque, hashed, HTTP-only session tokens.
- Private per-account directory entries.
- One account-owned calling card, separate from the address book. It is not discoverable unless its owner explicitly opts in; opting in shares its name and descriptive details with signed-in members, but does not add anyone to the owner's address book.
- Explicit relationship assertion required to add an entry.
- Mutual recognition through private connection requests: an owner selects an existing entry and enters the exact calling-card phrase shared by the other person. The recipient accepts or declines. Acceptance links the sender's entry to the recipient and creates a reciprocal private entry for the sender.
- Owner-scoped listing and deletion; every directory query derives its owner from the authenticated server session.
- Local lexical matching against the signed-in owner's entries plus calling cards whose owners explicitly opted into discovery.
- Introduction requests can be sent directly from discovery without first creating an address-book entry. Acceptance creates reciprocal private entries; declining creates none.
- No embedding provider or external API key required.

A calling-card phrase is an exact, out-of-band address for a connection request, not a public lookup key. Only the intended account can accept the request. Requests expire after 14 days. Acceptance completes both sides of the handshake; neither person's address book is exposed.

The matching endpoint is deliberately labelled `local-keyword-baseline`. It is not the planned embedding-based intent classifier or semantic matcher. A match is a suggestion, not authorization or proof of relevance.

## Deploy on Vercel

1. Create a Neon Postgres database.
2. Run [db/schema.sql](db/schema.sql) against it.
3. Import this repository into Vercel.
4. Set `DATABASE_URL` to the Neon connection string (use the pooled connection string for serverless deployment).
5. Deploy.

The app fails closed if `DATABASE_URL` is missing. No seed data or external model key is required.

For an existing database, run [db/migrations/002_calling_cards.sql](db/migrations/002_calling_cards.sql), [db/migrations/004_connection_requests.sql](db/migrations/004_connection_requests.sql), and [db/migrations/005_discoverable_introductions.sql](db/migrations/005_discoverable_introductions.sql) once before deploying. Migration 004 also adds the recognition columns if migration 003 was never run, and removes the obsolete invitation-code table. New databases get the current schema from `db/schema.sql`.

## Security boundary

The server derives account identity from a random session token stored as a SHA-256 hash in the database. Directory API operations never accept an owner ID from the browser. Queries scope reads, inserts, and deletes to the authenticated user. Passwords use Node's scrypt KDF.

Postgres RLS is intentionally not enabled in this first Neon HTTP implementation: setting a session variable in a separate stateless HTTP query would not protect the following query. Add RLS only alongside a transaction-capable adapter that sets a transaction-local tenant ID on the same connection. Application-level tenant scoping remains mandatory.

## Not implemented yet

No public membership registry, node registry, endpoint resolution, embedding model, message transport, mailbox, relay, delivery acknowledgement, or federation. Discovery is limited to calling cards explicitly marked discoverable. The architecture is intended to keep those concerns separate as they are introduced.
