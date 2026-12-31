# Phase 1 — CartWise Intelligence baseline and readiness audit

**Baseline:** [main @ 90cab285](https://github.com/denzzbaki06-sys/cartwise-intelligence/commit/90cab28506da0cb3d43d160476e0fba55b3f727c) (release preparation for v1.0.0). Audit date: 2026-12-31.

This is a read-only source/CI audit plus product planning. It is not a penetration test, full runtime test, visual regression run or new production release. No application source, package versions, database migrations, original assets or runtime behavior change in this phase.

## Confirmed baseline

| Area | Located in repository | Status |
|---|---|---|
| Backend | `pom.xml`; Java 21, Spring Boot 4.1.1, JPA, Security, validation, Flyway, PostgreSQL, JJWT | Existing modular application |
| Frontend | `frontend/package.json`; React 19, Vite, Axios, React Router, Lucide; `frontend/src/App.jsx` | Existing responsive web app; not native mobile |
| Data | `src/main/resources/db/migration/`; V1–V10 | Existing migration history; retain and extend |
| Local infrastructure | `compose.yaml`, root and frontend Dockerfiles, nginx | PostgreSQL 17, backend, web and upload volumes |
| Authentication | `user/AuthController.java`, `user/UserService.java`, `security/token/RefreshTokenService.java` | Registration, login, access JWT, hashed stored refresh token, rotation and logout API |
| Wardrobe | `wardrobe/WardrobeController.java`, `WardrobeService.java`, `WardrobeImageStorageService.java` | Create/list, filtering, wear count, cost per wear, JPEG/PNG/WEBP upload |
| Stylist/outfit engine | `outfit/StylistRecommendationController.java`, `outfit/OutfitRecommendationService.java` | Existing explainable rule-based recommendations; no LLM or vision service |
| Shopping/finances | `shopping/`, `product/`, `purchase/`, `wishlist/`, `budget/`, `analytics/`, `dashboard/` packages | Existing product catalog, purchase analysis, wishlist, budgets, dashboard and analytics |
| Existing tests | `src/test/java/com/cartwise/intelligence/` | Spring context test and six service-level test classes (dashboard, outfit, purchase, shopping, image storage, image upload) |
| CI | `.github/workflows/ci.yml` | Backend tests with Java 21 and PostgreSQL 17; frontend Node 22 dependency install/build on push and pull request |

Backend subpaths above are relative to `src/main/java/com/cartwise/intelligence/`.

### Existing user interface: preserve the original

Source reviewed: `frontend/src/App.jsx`, `frontend/src/App.css`, `frontend/src/index.css`, `frontend/src/pages/AIStylist.jsx`, `Wardrobe.jsx` and `Login.jsx`.

- Brand: CartWise / INTELLIGENCE, circular C mark. Preserve original wording and artwork.
- Existing root tokens include black `#080808`, black-soft `#101010`, black-card `#131313`, cream `#f3eee5`, cream-soft `#bcb6ac`, muted `#77736d`, green `#a9e86f` and subtle translucent lines. Champagne/gold accent shades already appear in the interface.
- Existing Playfair Display / DM Sans editorial hierarchy, dark navigation, orbit animations, gradient/light effects and responsive media queries must be evolved rather than replaced.
- Current top-level navigation includes Dashboard, Analytics, Wardrobe, Outfit Intelligence, AI Stylist, Products, Smart Shopping, Purchases, Wishlist and Budget. Maintain access to all of these.
- Certain views have reduced-motion CSS; extend coverage consistently when adding motion. Document screenshot baselines at representative mobile and desktop sizes in the next executable environment; actual screens have not been rendered in this audit.

## Baseline verification evidence

[GitHub Actions CI run #5](https://github.com/denzzbaki06-sys/cartwise-intelligence/actions/runs/34647542160) on the baseline commit recorded **success** for both Backend tests (`./mvnw test`) and Frontend build (`npm ci`, `npm run build`). Run #4 on the same baseline also reported success.

Source review confirms that the frontend has a lint command, but the baseline CI does not execute it or a frontend automated test command. Frontend unit, accessibility, visual regression and browser end-to-end tests are not established by this evidence. No local test run, coverage measurement, storefront/provider test, device build, deployment or performance benchmark is claimed.

The Phase 1 PR will exercise the existing CI; record the actual PR results before considering it ready for merge.

## Readiness work before private beta

The next phase should address secure mobile-compatible session handling, server-enforced roles and account ownership, protected image lifecycle, production-only configuration and rate limits, and frontend/backend integration coverage before adding new sensitive data paths. Review token renewal and logout end-to-end; authorization and permitted access must be explicit rather than relying on client-side controls. Preserve development-only behavior while rejecting unsafe production defaults. Do not place exploit details, production secrets or user media in this public repository.

Add a documented permission model for camera, photos, location and third-party AI processing. Plan opt-in consent, deletion/export, and private media storage before processing portraits, avatars, try-on results or social content. Adopt bounded async jobs, retries, quotas and cost ceilings before paying for AI/image generation. Introduce observability, backups, migration/restore tests, incident response and secure staged deployment before real users or payments.

## Mobile decision to validate

The proposed direction is a separate React Native/Expo TypeScript mobile client in this existing repository, reusing existing REST API contracts and the original design language while retaining the React web client. This is an architecture proposal, not an implemented dependency or framework selection. Compare native capabilities, build constraints, navigation, camera/gallery, secure storage, accessibility, device performance and distribution requirements in Phase 2. Prefer a modular shared API client and design tokens when beneficial; mobile screens should feel native, not a webview masquerading as an app. Do not remove the web SPA.

## Phase 1 exit criteria

- [x] Verify repository and exact baseline.
- [x] Review source inventory and core architecture, frontend visual design code, auth and image handling, CI/test configuration.
- [x] Record historical CI evidence and current gaps without claiming a new run.
- [x] Capture scope and engineering guardrails in this PR.
- [ ] Review this PR's CI results.
- [ ] Complete runtime/mobile screenshot validation in Phase 2 before changing user-facing screens.
- [ ] Review and merge only when the PR is ready; maintain main intact until then.

Read [product-roadmap.md](product-roadmap.md) for the complete planned scope and next Codex task.
