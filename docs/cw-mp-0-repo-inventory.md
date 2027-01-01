# CW-MP-0 — repository inventory and transition

Date: 2027-01-01. Documentation only. Scope source: owner-approved Master Plan v1.2, summarized in [current scope](master-plan-v1.2-scope.md). This is a point-in-time source audit, not a new product implementation or certification.

## Repository baseline and branch review

- Repository `denzzbaki06-sys/cartwise-intelligence`, public, default branch `main`. Reviewed `AGENTS.md`, README, existing roadmap/phase records, source files, migrations, tests, package declarations and CI workflow.
- Main baseline [5d308a6](https://github.com/denzzbaki06-sys/cartwise-intelligence/commit/5d308a694b0b70988fa664cb725fbc8d61d53204), after merge of [PR #7](https://github.com/denzzbaki06-sys/cartwise-intelligence/pull/7). Its recursive Git tree `8935c1180c3ca16832d3eaa60553232cb9dcbb59` returned all tracked paths (not truncated). Reviewed PR #7 head `488324a165454ff1fc2fd46d8ba7160a532cb792` has that same tree. No pending PRs at the audit snapshot, historical branches retained.
- Merged PRs #1 audit, #2 secure sessions, #3 private media, #4 release hardening, #5 native foundation, #6 native private photos/Android preview, #7 native wardrobe management. All seven historical branches remain; none needs resetting, rebasing or deletion to start the new scope. New CW-MP branch starts after #7. No obsolete Phase 3B implementation is automatic: assess dependencies for active features first.

## Existing working foundation (preserve)

In tables, Java paths below are relative to `src/main/java/com/cartwise/intelligence/`; Java test paths relative to `src/test/java/com/cartwise/intelligence/`; SQL paths relative to `src/main/resources/db/migration/`.

| Layer | Verified source and existing behavior |
| --- | --- |
| Backend | `pom.xml`: Java 21, Spring Boot 4.1.1, WebMVC, Spring Data JPA, Security, validation, JWT, PostgreSQL/Flyway. Single modular backend. |
| Identity/security | `user/AuthController.java`, `user/User.java`, `user/Role.java`, `security/token/RefreshTokenService.java`, `config/SecurityConfig.java`: login/register, user identity and roles, rotating/revocable refresh tokens; staff/customer rights. No subscription plan on User or membership module. |
| Wardrobe | `wardrobe/WardrobeController.java`, `wardrobe/WardrobeService.java`, `wardrobe/WardrobeImageController.java` plus `wardrobe/WardrobeImageStorageService.java`: owner create/list/metadata edit, filter, wear history/count and private images. Metadata updates preserve photo/history, serialize edits/wear per owner; no deletion endpoint. |
| Shopping and collections | `product/ProductController.java`, `product/ProductService.java`, `wishlist/WishlistController.java`, `wishlist/WishlistService.java`, `shopping/ShoppingIntelligenceService.java`, `purchase/PurchaseService.java`, `budget/BudgetService.java`, `analytics/SpendingAnalyticsService.java`, `analytics/WardrobeAnalyticsService.java`, `dashboard/DashboardService.java`. Shared catalog authenticated reads and staff-only writes; private personal wishlist, purchases, budget, shopping evaluation and analytics. |
| Recommendations | `outfit/OutfitRecommendationService.java`, `outfit/StylistRecommendationController.java`: explainable rule-based suggestions from the wardrobe, **not** external LLM/computer vision, social trending or generation. |
| Web | `frontend/src/App.jsx`, `frontend/src/pages/`: dashboard, analytics, wardrobe, outfit intelligence, stylist, product catalog, shopping, purchases, wishlist, budget, auth. React/Vite, original brand and layout, session and authenticated media flows. |
| Native | `mobile/package.json`: Expo 58.1.5, React Native 0.88.2, React 19.3.0, TypeScript; `mobile/src/App.tsx`, `screens/Workspace.tsx` under mobile/src: Home, Wardrobe, Stylist, Account; create/edit/detail/filter/sort, actual metrics and private photo picker/camera. `mobile/src/api/session.ts`, `mobile/src/api/native.ts` and `mobile/src/api/media.ts` provide scoped secure storage, authenticated requests and media. Web has more features: native wishlist and the other web shopping screens are not yet implemented. |
| Design | `frontend/src/App.css`, `frontend/src/index.css`, `frontend/src/App.jsx`, `mobile/src/theme.ts`, `mobile/src/components/Design.tsx`, `mobile/src/App.tsx`: C mark, #080808 black, cream #f3eee5, champagne #cfad78, editorial typography, FashionOrbit motif. Preserve these bases and test reduced motion/contrast on real devices. No UI changed in MP-0. |
| Data | Flyway V1–V11 (historic paired users, refresh tokens and wardrobe migrations retained): users, refresh_tokens, products, wardrobe_items, wishlist_items, monthly_budgets, purchases, wardrobe_image_ownership. V11 canonical ownership backfill excludes ambiguous media. No plan, subscription, entitlement, follow, post, DM, video, world, room or digital inventory schema. Future additive V12+; test populated upgrades as well as clean DB. |
| Operations | `compose.yaml`, `compose.prod.yaml`, Dockerfiles, `frontend/nginx.conf`, production config and templates, `config/HealthController.java`, `.github/workflows/ci.yml`. Production-profile template uses private DB/backend, frontend loopback, explicit credentials, persistent uploads and external trusted HTTPS reverse proxy. Isolated CI smoke is not a live deployment; no reachable deployed backend established. |

## Active scope mapping (17 rows)

**Partial** means directly implemented subset of the defined feature; **missing / dependency only** means adjacent foundation exists but the feature itself does not. The complete recursive tree and inspected contracts contain no other new active feature module/schema/client routes. Tests listed as adjacent do not prove the target feature works.

| Feature | Status | Source evidence and test coverage/gap | Next gate |
| --- | --- | --- | --- |
| WORLD | Missing – dependency only | Wardrobe and private media controllers can provide owned collection data; `wardrobe/PrivateWardrobeMediaIntegrationTest.java` tests owner-only images, not visits. No scene/room model, editor, native 3D engine dependency or visitor ACL. | MP-2 prototype, MP-4 full quality |
| UNIVERSE | Missing – dependency only | `product/ProductService.java`, `purchase/PurchaseService.java`; `config/ReleaseSecurityIntegrationTest.java`, `purchase/PurchaseServiceTest.java` cover physical catalog/purchase tracking, not digital asset ownership or transactions. | MP-5 |
| LIVE | Missing | Native `mobile/src/components/Design.tsx` FashionOrbit is UI motion, not world atmosphere. No scene clock/weather/season state or tests. | MP-4 |
| DIMENSION | Missing | `mobile/package.json` uses camera/photo selection, not AR scene tracking. `mobile/tests/media.test.ts` is media transport, not AR. No AR implementation/device test. | MP-4 |
| DISTRICT | Missing | No shared world/city schema, membership/visitor policy, client route or tests. | MP-4 |
| SOCIAL | Missing – dependency only | User/Auth and JWT identity; `security/SessionLifecycleIntegrationTest.java` covers sessions only. No social profile/follows/posts/comments/likes/blocks/visibility tables or UI. | MP-2 |
| REELS | Missing – dependency only | `wardrobe/WardrobeImageStorageService.java` and `mobile/src/api/nativePhoto.ts` support bounded private garment images, not video uploads/feed; image/media tests only. | MP-2 after social safety and media |
| CONNECT | Missing – dependency only | Auth/session exists; `security/SessionLifecycleIntegrationTest.java`. No conversations/messages/group membership/realtime transport, message requests or tests. | MP-2 |
| BATTLE | Missing | `outfit/OutfitRecommendationService.java` and its test score outfit recommendations, not competitions or votes. No battle schema/routes/tests. | MP-3 |
| STORIES | Missing | Private image delivery only; no post expiry, audience, stories UI or expiry/visibility tests. | MP-2 |
| TREND | Missing – dependency only | Product filters and `shopping/ShoppingIntelligenceService.java` (its service tests cover purchase recommendations, not popularity). No social discovery/ranking signals or tests. | MP-2 |
| CHALLENGE | Missing | Wear logging/analytics are personal tracking, not challenges. `wardrobe/WardrobeMetadataTest.java` covers metadata, not task/reward state. No challenge tables or tests. | MP-3 |
| JOURNAL | Missing | No author/editor, article model, privacy or publishing tests. Existing wear history is not a journal. | MP-3 |
| MOODBOARD | Missing – dependency only | Private media and product catalog can supply references; no board/board-entry or permissions model. Media tests do not test boards. | MP-3 |
| WISHLIST | Partial | `wishlist/WishlistController.java` GET/POST, `wishlist/WishlistService.java` user-scoped create/list, target-price comparison; V8; `frontend/src/pages/Wishlist.jsx`. `dashboard/DashboardServiceTest.java` and `shopping/ShoppingIntelligenceServiceTest.java` verify related counts and target-price rules. No dedicated wishlist integration test in tree; no multi-list entities, opt-in share/visibility, native screen, or tier quotas. Preserve original list and migrate only additively. | MP-3 |
| CLOSET TOUR | Missing – dependency only | Owner wardrobe/photos and native detail via `mobile/src/screens/WardrobeDetail.tsx`, `wardrobe/PrivateWardrobeMediaIntegrationTest.java`, `mobile/tests/wardrobe.test.ts`. No consented tour creation/viewing; private photos must stay private. | MP-3 |
| FIRST LOOK | Missing – dependency only | `product/ProductController.java` supports catalog/category/brand/name filtering; `frontend/src/pages/Products.jsx`, `config/ReleaseSecurityIntegrationTest.java` cover existing catalog, not new-brand discovery or verified sources. No external feed/source attribution integration or dedicated tests. | MP-3 |

Summary: 1 partial, 16 missing as scoped (several with reusable foundations), 0 complete new-scope features. Existing original functionality remains real and is not counted as missing legacy functionality.

## Deferred scope mapping (15 rows)

All are out of scope for new development. No dedicated implementation or feature test was identified for these target modules in this tree; adjacent code remains unchanged. The absence of a standalone package is corroborated by checked schema, navigation and dependencies, not a declaration that all original capabilities must be removed.

| Feature | Existing evidence / boundary |
| --- | --- |
| CREATOR | No creator studio/product-production module; existing product CRUD is a staff catalog, keep it. |
| SCAN | Native camera and private photo upload in `mobile/src/screens/WardrobePhoto.tsx`; not scanning/recognition. Keep it. |
| GENESIS | Rule-based outfit recommendation service, no AI environment generation. Manual WORLD editor must not depend on it. |
| ROOMS | No standalone social room module. WORLD may still contain multiple physical rooms. |
| CIRCLES | No group/social-circle schema or privacy contract. |
| LIVE STREAM | No streaming dependencies or broadcast service. LIVE atmosphere is active and distinct. |
| COLLAB | No collaborative content/project workflow; CONNECT and world visits can be implemented independently. |
| SWAP | No barter/listing/settlement module; existing purchase tracking is not a marketplace. |
| DUO | No paired creator/relationship feature; stylist is unrelated. |
| VOTE | No standalone voting module; only scoped BATTLE participation is allowed later. |
| STATUS | No social status publishing; technical health and auth status are unrelated. |
| DROPS | No limited-release commerce; FIRST LOOK discovery does not imply drops/checkout. |
| REMIX | No derivative-content/attribution workflow. |
| CONFESS | No anonymous confession module. |
| PASSPORT | No fashion passport or cross-world identity/achievement passport. |

## Actual tests and deployment evidence

- [PR #7 CI run 53187659230](https://github.com/denzzbaki06-sys/cartwise-intelligence/actions/runs/53187659230): all five jobs successful on the exact reviewed head. Backend 30 tests; mobile 35 tests and TypeScript, dependency compatibility, native project generation and Android/iOS Hermes export; web tests/lint/build; isolated production smoke; Android internal preview build. Tests cover session rotation, role and owner isolation, privacy, media types and caps, wardrobe editing and wear increments, dashboard/recommendations/purchases/shopping. The container smoke used a real isolated PostgreSQL database, cross-account edit/wear/image denial, two concurrent wear events, photo preservation and logout. No MP-1+ features tested because not implemented.
- Backend tests include `security/SessionLifecycleIntegrationTest.java`, `config/ReleaseSecurityIntegrationTest.java`, `config/ReleaseSettingsTest.java`, `wardrobe/PrivateWardrobeMediaIntegrationTest.java`, `wardrobe/WardrobeImageOwnershipMigrationTest.java`, `wardrobe/WardrobeImageStorageServiceTest.java`, `wardrobe/WardrobeImageUploadServiceTest.java`, `wardrobe/WardrobeMetadataTest.java`.
- Web Node tests `frontend/tests/session.test.js`, `cataloguePermissions.test.js`, `wardrobeImage.test.js` under frontend/tests; mobile Node tests `mobile/tests/session.test.ts`, `media.test.ts`, `transport.test.ts`, `wardrobe.test.ts` under mobile/tests. Native production contract smoke `mobile/scripts/api-smoke.ts`.
- [Android internal preview artifact](https://github.com/denzzbaki06-sys/cartwise-intelligence/actions/runs/53187659230/artifacts/18419933758) verified signature, package, ARM64 architecture, embedded JS, uploaded and expires 2027-01-08. Separate preview ID and ephemeral signing; not production/store release. Requires trusted HTTPS API URL; real device installation/permission/cache/accessibility and iOS physical-device signing/build remain unverified. Main [post-merge CI](https://github.com/denzzbaki06-sys/cartwise-intelligence/actions/runs/53202965644) was in progress during inventory.
- Existing moderate Expo dependency findings require review before production; no claims that an audit or CI proves all security risks resolved. Browser token storage/cross-tab coordination, rate limits, consent, data deletion/export, moderation, metadata sanitization and backup/restore are remaining release work. No external providers, live billing or public backend provisioned here.

## MP-1 recommended first bounded slice (proposal, not implementation)

After this documentation PR passes checks, start a separate branch on updated main. Use the existing Spring modular app, user IDs and migrations. Keep production subscriptions and unreleased advanced features disabled.

1. Plan/feature/action catalog with stable tier IDs Essential/Plus/Elite/Black and explicit active/deferred feature classifications. Keep legacy role checks and existing feature access intact. Existing and new customers should resolve to Essential until legitimate server-side entitlement changes; distinguish staff role from paid plan.
2. Additive migration(s) only if needed for membership state; no historical migration rewrite and no mass role updates. Read-only authenticated entitlement endpoint following existing /api conventions; server authority. Use private approved price specification for later configuration in integer minor currency units; do not publish draft prices, charge or collect payment.
3. Policy tests: all four plans, unauthenticated/direct API and stale/client-supplied tier denied, owner/tenant and staff-role isolation, existing free routes preserved; planned/deferred features disabled. Model approved active-world count policy (1/2/5/no fixed cap) without pretending actual WORLD creation or counting exists. Implement atomic persisted quota enforcement alongside actual resource creation later; over-limit downgrades never delete data. Other quotas and provider details await approval.
4. Separate later small PRs: UI plan/lock display sourced from server, test-only payment adapter/state transitions, and concurrency/idempotency design. No working UI replaced, no real checkout, no misleading upgrade button. Measure before enabling costly features.
5. Acceptance: run existing and targeted backend/web/mobile tests and CI, clean plus populated PostgreSQL migration tests where new schema is introduced, review exact diff, record limitations and rollback. This PR has no runtime/migration changes; rollback is a documentation revert.

No paid provider, deployment, external service, price publication, application code, schema, design or existing feature change is part of CW-MP-0.
