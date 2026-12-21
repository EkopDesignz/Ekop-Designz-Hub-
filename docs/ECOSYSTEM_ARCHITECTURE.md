# Ekop Designz Ecosystem Architecture

## The operating model

The ecosystem is one connected system, not a collection of unrelated websites.

- **Ekop Designz Hub — The Factory.** The parent technology and creative company. It conceives, designs, engineers, maintains and launches products, platforms and opportunities.
- **D'EKOPS — The Product and Movement.** The outward-facing product, experience and community movement that brings people together around the work produced by the Hub. The Hub builds; D'EKOPS distributes, activates and connects people to the products.
- **The tools inside D'EKOPS.** OrPath, Sets, Trios and Ekopteach are distinct products/tools in the wider ecosystem. Each should retain its own product identity and roadmap while sharing the parent ecosystem's standards and infrastructure where appropriate.

## Relationship

```text
Ekop Designz Hub
The Factory
    |
    | conceives · designs · builds · launches · maintains
    v
D'EKOPS
The Product / Movement
    |
    +-- OrPath
    +-- Sets
    +-- Trios
    +-- Ekopteach
    +-- D'EKOPS Conference and community experiences
```

This is a conceptual ownership and distribution map, not a claim that every product already shares one codebase, database, login system or deployment.

## Roles in the ecosystem

### Ekop Designz Hub
- Parent company and product studio.
- Owns the shared technology, design, engineering and operational standards.
- Provides product development, platform infrastructure, launch support and governance.
- Maintains the public company website and its content-management system.

### D'EKOPS
- Product and movement layer connecting the Hub's products to people.
- Creates shared experiences, distribution, community, partnerships and public engagement.
- The conference is one expression of this movement—not the whole identity of D'EKOPS.

### D'EKOPS Conference
The conference experience is positioned around food, culture, Gospel-centred engagement, fellowship and practical empowerment for young adults. Its role is to create an in-person social and spiritual experience that complements the digital products and community.

## Product boundaries

Each product should have:
- A clear purpose, audience and value proposition.
- Its own roadmap, release notes and product owner.
- A distinct visual identity that still feels part of the wider ecosystem.
- Explicit decisions about shared authentication, data, APIs, analytics and billing before integration.
- Separate environment variables, secrets, databases and deployment controls unless a documented architecture decision approves sharing.

Do not assume that products share user records or credentials merely because they belong to the same ecosystem.

## Repository structure and ownership

This repository is the **Ekop Designz Hub factory website and operations platform**. It is not the source code repository for every product listed above.

- `public/`: public website, assets and browser-side admin interface.
- `database/`: Hub application schema and database setup.
- `docs/`: operating guides, deployment QA and ecosystem architecture.
- Root server and auth modules: Hub website APIs, sessions and access control.
- Product repositories remain independently maintained; link to them from a future product directory when their canonical repositories are confirmed.

## Governance

- Founder / Super Admin: `favourekop75@gmail.com`.
- Site Admin: `ekopdesignz40@gmail.com`.
- Public contact: `ekopdesignzhub@gmail.com`.
- Only the Founder may grant or revoke Super Admin privileges.
- Site Admin manages routine website content and operations without the ability to elevate privileges.
- Public contact details must never be used as administrator credentials.

## Build and release principles

Use the sequence:

**Plan → Reference → Review → Build → Preview → QA → Production.**

- Keep product and staging environments isolated from production.
- Verify authentication, authorization, data isolation and recovery before release.
- Promote only the exact preview build that passed QA.
- Record the commit, CI result, preview URL, QA outcome and production promotion in the release tracker.
- Never place passwords, setup tokens, API keys or database credentials in this repository.

## Open architecture work

1. Confirm the remaining D'EKOPS product/service lines and their boundaries.
2. Add canonical repository and production links for OrPath, Sets, Trios and Ekopteach when confirmed.
3. Decide which shared capabilities should be platform services versus product-owned services.
4. Document cross-product identity, consent and data-sharing rules before implementing any integration.
