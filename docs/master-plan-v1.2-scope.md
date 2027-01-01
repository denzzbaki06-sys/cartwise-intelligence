# CartWise Intelligence — current engineering scope (Master Plan v1.2)

Status: approved product direction, not a release claim. Effective 2027-01-01. The private product plan remains authoritative for commercial terms; this public engineering register intentionally excludes prices, projections and draft commercial details. For current code and evidence see [CW-MP-0 inventory](cw-mp-0-repo-inventory.md). The [original expansion roadmap](product-roadmap.md) remains historical context, not authorization to expand the current scope.

## Invariants

- Preserve the exact name CartWise Intelligence, original C mark, black/cream/champagne editorial design, Playfair Display and DM Sans direction, graceful motion with accessibility, existing web/mobile clients, API contracts, data and Git history. No rewrite.
- WORLD is the signature experience; human social interaction, content, collections and digital living are central, AI is supporting technology. Do not rename or remove working functionality to fit the new roadmap.
- The four plans are Essential (free), Plus, Elite and Black. Basic social interaction, account safety, reporting, blocking and privacy must not require a paid plan. Authorization belongs on the server, not the client; staff roles are independent of subscriptions.
- Approved active personal-world counts are Essential 1, Plus 2, Elite 5, Black no fixed count cap. Count created, non-deleted personal worlds, not DISTRICT cities. Downgrades preserve existing worlds; no new creation above the limit. Black still has transparent technical limits for scene complexity, storage and computation. No other quota/access matrix is final.
- Monthly prices are fixed in the owner's private plan. Annual pricing, country/payment channels, resource limits, advanced commercial tools and additional charges require separate decisions; do not invent or expose unapproved prices or initiate payment. No real billing, provider spend, public production deployment or store publishing without approval.

## Active features (17)

| Area | Features |
| --- | --- |
| Digital living | WORLD, UNIVERSE, LIVE, DIMENSION, DISTRICT |
| Social core | SOCIAL, REELS, CONNECT, BATTLE, STORIES, TREND |
| Community & discovery | CHALLENGE, JOURNAL, MOODBOARD, WISHLIST, CLOSET TOUR, FIRST LOOK |

LIVE is world atmosphere/time/season/events, **not** live streaming. WISHLIST extends the existing owner-only wishlist; do not rebuild it. UNIVERSE starts with digital collections, not real-money trading.

## Deferred (15)

CREATOR, SCAN, GENESIS, ROOMS, CIRCLES, LIVE STREAM, COLLAB, SWAP, DUO, VOTE, STATUS, DROPS, REMIX, CONFESS, PASSPORT.

No new work, entitlement promises, provider infrastructure or new public routes for these features until explicitly approved. Existing related code and working features retain support; deferral does not authorize deletion. Voting inside BATTLE is part of BATTLE, not a standalone VOTE module.

## WORLD product decisions

1. First-person movement and customizable avatar modes; template selection and manual from-scratch construction, including multiple rooms, independent of GENESIS or SCAN.
2. Visits with explicit owner authorization while owners are online or offline; synchronous meetings and avatar interactions later. Never infer permission from following someone.
3. Decor through membership rights, achievements and optional purchases only when commercially approved; no real payment in prototype.
4. Realistic 3D base with selectable aesthetics, original or licensed assets, physically plausible lighting/materials, accessibility and lower-power 2D fallback.
5. Start a real, navigable, editable, persistable early prototype before advanced polish. Test save/load, authorization, deletion and performance; no mock scene or video presented as interactive WORLD.

## Staged engineering gates

Order is a dependency proposal; validate each next slice against current repo first. Keep branches and PRs small.

| Phase | Intended gate |
| --- | --- |
| CW-MP-0 | Evidence-based repository baseline and scope map, docs only. |
| CW-MP-1 | Tier/entitlement and quota foundations, owner/staff authorization separation, safe UI locks, test-only payment adapter; allow/deny and migration tests. |
| CW-MP-2 | SOCIAL, CONNECT, REELS, STORIES, TREND and early interactive WORLD prototype; moderation, permissions and media limits. |
| CW-MP-3 | BATTLE, CHALLENGE, JOURNAL, MOODBOARD, WISHLIST, CLOSET TOUR, FIRST LOOK; link collections to profiles/worlds. |
| CW-MP-4 | WORLD quality, manual multi-room editor and avatar; LIVE, DIMENSION and DISTRICT; permission-controlled visiting, low-device fallback; synchronous visits later. |
| CW-MP-5 | UNIVERSE safe digital catalog, ownership and collections; real commerce separately approved. |
| CW-MP-6 | Integration, moderation, recovery, load, security, cost measurement and controlled beta; actual device testing. |

New social features must have private-by-default controls, consistent blocking, reporting, rate limits, moderation and authorized media serving. Keep original wardrobe photos private; opt-in sharing is a new explicit grant, not reuse of a private URL. No new feature may be advertised as functioning until its acceptance tests and implementation are present. Use feature flags and meaningful empty/error/locked states, not invented activity or AI.
