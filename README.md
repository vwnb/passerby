# Passerby

A decentralized reachability directory built around explicit, private communication relationships.

Passerby helps people route requests toward others with whom they have a legitimate communication relationship. It is not a global people-search engine, public identity registry, or open routing table.

## Core principle

A directory membership begins with an owner's assertion:

> This person is mine.

"Mine" means someone with whom I have a legitimate communication relationship. It does not mean ownership of that person, control over their identity, proof of identity, consent to receive a particular message, or authority to act on their behalf.

Directories are private and grow through legitimate use. Joining Passerby does not automatically make a participant globally discoverable.

## Architecture

1. **Descriptive identity** — human-readable identity initially based on a few randomly generated descriptive words.
2. **Private directory** — relationship assertions maintained by each owner.
3. **Intent classification** — an embedding model classifies what a sender needs.
4. **Person matching** — a separate semantic matching step ranks existing directory entries.
5. **Node discovery** — resolves whether a recipient has a reachable node or endpoint.
6. **Delivery coordination** — bounded delivery attempts with configurable deadlines.
7. **Mailbox and relay fallback** — persistent storage and forwarding when recipients are offline.
8. **Human acknowledgement** — acknowledgement by the intended recipient, distinct from delivery.

Classification is not authorization. Matching does not create relationships. A relay does not become the recipient.

## Reachability

A dead node should not be a dead end.

When a recipient is unavailable, Passerby should preserve the message in a persistent mailbox or use an available intermediary.

Delivery states must distinguish:

- Endpoint reachable
- Delivery pending
- Stored for later delivery
- Delivered to endpoint
- Acknowledged by intended human
- Expired or failed

Retries must be bounded. Messages must have explicit expiry. Intermediaries cannot acknowledge on behalf of recipients.

## Trust boundaries

Passerby separates five questions:

- **Relationship:** Has an owner asserted a legitimate communication relationship?
- **Identity:** Is a node associated with its claimed identity?
- **Authorization:** Is this sender permitted to make this request?
- **Reachability:** Can the recipient or an authorized intermediary be reached?
- **Acknowledgement:** Has the intended human acknowledged the message?

A positive answer to one does not imply a positive answer to another.

## Development status

This repository is the starting point for implementation. The architecture describes the intended system, not a claim that every component is already operational.

## Name

**Passerby** — a person encountered along a route; someone who may help you reach the next person.