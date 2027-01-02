# CW-MP-2A.1 — opt-in social identity and relationship foundation

Master Plan v1.2: SOCIAL core foundation. No posts, videos, messaging, ads, paid access, deferred feature, provider, UI change or production launch in this bounded slice.

## Data and safety

- V13 adds social_profiles, social_follows and social_blocks with unique normalized handles, constrained visibility/status, owner-keyed profiles, relationship uniqueness, no self-links and cascade on actual user deletion. No existing account is backfilled or made discoverable. Historic migrations and memberships, private wardrobe, wishlist, emails and roles unchanged.
- Explicit profile creation requires a chosen handle/display name and explicit visibility/discovery choices. Default schema is PRIVATE / not discoverable. A handle is stable in this initial slice; display name, single-line bio and privacy are editable. No email, account ID, private wardrobe media or actual account name included in other-user views. No free-text HTML interpretation.
- An authenticated profile owner can view by exact handle. Hidden profiles are found only by self or an existing relationship; private bio and counts can be read only by self or an accepted outgoing follower. Discoverable private profiles expose a minimal handle/display-name card so a request is possible. Changing public/private visibility preserves accepted follows, which can be individually revoked. No global search/list, public profile endpoint or auto-discovery.
- Private follows start PENDING; public follows are accepted. Recipient may accept/decline requests; sender may cancel/unfollow; owners may remove accepted followers. Follow, follower and following counts use accepted DB relationships only; requests and owner-only lists do not expose account data. Repeated follow/accept is idempotent; a block removes both follow directions and prevents future lookups/interactions from either side. Unblocking does not restore follows. Caller principals, not client IDs or tiers, determine ownership. Profile and paired mutations take canonical user-row locks with recheck after locking; read views use repeatable-read snapshots.
- Pre-release list endpoints are capped to 100 entries without pagination (future cursor pagination required). Reporting, mute controls, moderation and rate limits, user/profile data deletion/export, handle change/reuse policy and abuse tests must be completed before release. Following alone will never grant wardrobe photo, world visit or DM access.

## Only enabled in non-production

All SOCIAL beans/HTTP routes require explicit `app.social.enabled=true` **and** an environment without the prod profile. Missing flag and prod both disable the entire slice. The authenticated routes have no-store responses; existing security and identity remain intact. No membership tier is required by this test-only feature; the production catalog remains PLANNED and no existing paid/legacy entitlement changes. Do not enable SOCIAL in production until safety, policy and client availability are reviewed together.

Endpoint summary (all relative to /api/social): PUT/GET /me/profile, GET /profiles/{handle}, POST/DELETE /profiles/{handle}/follow, GET /me/follow-requests, POST /me/follow-requests/{handle}/accept, DELETE /me/follow-requests/{handle}, GET /me/followers and /me/following, DELETE /me/followers/{handle}, POST/DELETE /profiles/{handle}/block, GET /me/blocks.

## Verification and next

Local Java 21 pure privacy harness, all Java source syntax, migration shape checks; exact results recorded in PR. JUnit covers privacy, flags, real HTTP auth/owner isolation, private/public request lifecycle, handle collision, follower revocation, blocking and concurrent follow/block; isolated populated V12 upgrade verifies migrated records/defaults/constraints/cascades. Actual PostgreSQL/Spring tests require CI. No device UI or external service claims. Roll back code only; retain additive V13 if already applied and do not drop user data. Next small slice: SOCIAL reporting/mute/rate-limit and cursor pagination, then connect existing dark native/web design without making unfinished modules visible in production.
