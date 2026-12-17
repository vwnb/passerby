# Passerby

A private reachability directory built around explicit communication relationships.

Passerby is not a global people-search engine, public identity registry, or open routing table. A directory grows only when its owner makes the assertion: **“this person is mine.”** That assertion records a legitimate communication relationship; it does not prove identity, grant consent, or authorize anyone to act on another person's behalf.

## Current MVP

- Email/password accounts with salted scrypt password hashes and opaque, hashed, HTTP-only session tokens.
- Private per-account directory entries.
- One account-owned calling card, separate from the address book. It is not publicly discoverable and is not automatically inserted into anyone else's directory.
- Explicit relationship assertion required to add an entry.
- Mutual recognition through private, single-use invitation codes: an entry owner invites the person they know; the signed-in recipient confirms that the entry represents them. Only then is the entry linked to that account.
- Owner-scoped listing and deletion; every directory query derives its owner from the authenticated server session.
- Local lexical matching against only the signed-in owner's entries.
- No embedding provider or external API key required.

To recognize an account behind an existing entry, its owner creates a private invitation code (valid for seven days) and shares it out of band. The recipient must sign in and submit the code with the explicit confirmation “This person is me.” Codes are stored as hashes, expire, and can be used once. Creating a new invitation invalidates any older unclaimed invitation for that entry. If both accounts have entries for one another, each side can issue and claim an invitation for its own entry so both private books record the recognition. No calling card, email address, or account directory is exposed through lookup.

The matching endpoint is deliberately labelled `local-keyword-baseline`. It is not the planned embedding-based intent classifier or semantic matcher. A match is a suggestion, not authorization or proof of relevance.

## Deploy on Vercel

1. Create a Neon Postgres database.
2. Run [db/schema.sql](db/schema.sql) against it.
3. Import this repository into Vercel.
4. Set `DATABASE_URL` to the Neon connection string (use the pooled connection string for serverless deployment).
5. Deploy.

The app fails closed if `DATABASE_URL` is missing. No seed data or external model key is required.

For an existing database, run [db/migrations/002_calling_cards.sql](db/migrations/002_calling_cards.sql) and [db/migrations/003_mutual_recognition.sql](db/migrations/003_mutual_recognition.sql) once before deploying. New databases get the tables and columns from `db/schema.sql`.

## Security boundary

The server derives account identity from a random session token stored as a SHA-256 hash in the database. Directory API operations never accept an owner ID from the browser. Queries scope reads, inserts, and deletes to the authenticated user. Passwords use Node's scrypt KDF.

Postgres RLS is intentionally not enabled in this first Neon HTTP implementation: setting a session variable in a separate stateless HTTP query would not protect the following query. Add RLS only alongside a transaction-capable adapter that sets a transaction-local tenant ID on the same connection. Application-level tenant scoping remains mandatory.

## Not implemented yet

No public membership discovery, node registry, endpoint resolution, embedding model, message transport, mailbox, relay, delivery acknowledgement, or federation. The architecture is intended to keep those concerns separate as they are introduced.
