# CartWise Intelligence — expansion roadmap

> Historical roadmap. For current scope and dependency order, follow [Master Plan v1.2 engineering scope](master-plan-v1.2-scope.md) and [CW-MP-0 inventory](cw-mp-0-repo-inventory.md). Earlier proposed phases are not automatic authorization to start new work. Existing implemented features remain supported.

## Vision and constraints

Build CartWise Intelligence into a premium, mobile-first fashion intelligence application for iOS and Android that helps people decide what to wear, how to shop, how to plan, how to express their style and how to use their existing clothes. **The name, logo, project, existing features, dark luxury visual identity and Git history stay.** Add capabilities, do not replace the existing application. Continue to maintain the web client and its contracts.

All features below are in the target scope, not promises of current capability. The order is based on dependencies, security, usefulness and cost. A phase may be split into multiple reviewable PRs. A feature requiring external access must use genuine provider data or clearly disclose its unavailable state; never simulate real functionality in production.

## Phased delivery and acceptance criteria

| Phase | Scope (all planned) | Acceptance gates |
|---|---|---|
| 1. Baseline and roadmap | Existing repository audit, design identity, engineering standards, test/CI evidence | Documentation-only PR; no product behavior changes |
| 2. Secure foundation + mobile | Existing auth/session flow, server roles and resource isolation, private media readiness, consent, core API contract, shared mobile client, iOS/Android navigation and secure storage | Regression and isolation tests, fresh CI, actual desktop/mobile screen baselines, a working authenticated mobile shell on both platform builds where available |
| 3. Smart Wardrobe | Camera/gallery upload, item editing/deletion, persistent favorites, computer vision garment tags (category, color, pattern, fabric attributes), background removal, human correction, duplicate candidates, wear tracking, underused pieces, cost per wear, wardrobe efficiency, capsule wardrobe, gap analysis | Consent + private image flow; confidence and corrections; existing wardrobe works; complete ownership tests |
| 4. AI Stylist + Style DNA | Real server-side LLM integration over existing explainable rule engine; chat and opt-in voice; personal profile, fashion memory, preference feedback, occasion/day/weather, school/work/dates/events, outfit evaluation, Outfit Rescue, Dress Code AI, couple styling, AI Fashion Agent | Evidence-grounded recommendations with wardrobe IDs and reasons, rule-based fallback, clear uncertainty, no hidden purchases, privacy and abuse evaluation, quotas |
| 5. Color & Beauty Studio | Seasonal color suggestions, palette creation, clothing/swatch combinations, hair/makeup and accessory color suggestions, lighting-quality guidance | User-controlled photos; calibrated uncertainty and manual correction; style advice not objective bodily judgments |
| 6. Virtual Try-On & Fashion Studio | Photo-based garment/footwear/accessory and alternate-color preview, Smart Mirror, Digital Fashion Twin/avatar, AI Photoshoot, lookbook and runway presentation; supported product 3D preview | Opt-in subject consent, private uploads/results, transparent generated preview vs actual fit, deletion/retention controls, async queue and latency/cost gates |
| 7. Shopping Intelligence | Buy or Skip, wardrobe compatibility, real product discovery/visual search, similar products, affordable alternatives (Luxury for Less), price/stock alerts, price comparisons, verified coupon research (AI Negotiator), Smart Size with brand size charts, Gift Intelligence, affiliate links | Licensed/authorized feeds; price timestamp, currency, availability and affiliate disclosures; no unsupported claims or automatic purchasing |
| 8. Planner + Travel Studio | Calendar-based outfit history, daily/weekly planner, timezone/weather/event context, Packing Planner, destination/date-aware packing, capsule travel combinations, smart opt-in notifications | Manual fallback, offline awareness, weather source/timestamp, user-controlled calendar and notifications |
| 9. Fashion Finance & sustainability | Existing budgets, purchases, spending and wardrobe analytics plus wardrobe value, currency-safe totals, category/brand analysis, savings goals, cost per wear, sustainable use, personal Fashion Journal and Fashion Passport | Accurate currency handling, clear assumptions for estimates, validation, export and user data deletion |
| 10. Trends + community | Trend Radar with authorized sources, personalized trend discovery, celebrity-inspired looks without implying endorsements, style boards and personal collections, outfit sharing, follow/likes/comments, weekly style competitions, creator collections | Optional privacy settings, public/private controls, reporting, blocking, moderation, copyright and impersonation safeguards; no scraping prohibited sources |
| 11. Marketplace + ecosystem | Secondhand listing, brand storefronts/catalog ingestion, professional stylists and creator commerce, vendor roles, order/dispute/returns design, fraud prevention | Verify seller onboarding, privacy, consumer disclosures, moderation, order integrity and payment provider integration in a sandbox |
| 12. Monetization | Free, Plus and Elite options; member visual treatment, entitlements, usage/AI-credit quotas, optional add-on credits, affiliate revenue, brand partnerships and marketplace fees | Pricing not finalized; no charges/test purchases on live users. Validate store rules, receipts, refund/cancellation handling, webhooks, idempotency and entitlement consistency |
| 13. Production + controlled beta | Accessibility, performance, localization, security, monitoring, uptime/health, backup/restore, release automation, private beta, App Store and Google Play submission readiness | Real device checks; security/privacy release checklist; staged rollout, rollback, store requirements; real-user validation before launch |

## Luxury motion & visual experience (cross-phase)

The existing design is the source of truth. Extend the circular CartWise brand mark, near-black background, cream text, restrained champagne highlights, DM Sans body and Playfair Display editorial typography, and existing orbit motion.

- Add rich cinematic opening/hero treatments, subtle metallic reflections and spotlight effects, glass-like cards where contrast allows, high-quality original or authorized fashion photography, personalized daily editorial feed, runway/lookbook transitions, and responsive touch interactions.
- Create consistent component and motion tokens. Premium variants (e.g., Black Diamond, Royal Gold, Midnight Burgundy, Platinum) are optional themes, not a rebrand. Preserve the original as default.
- Support reduced motion, contrast, screen readers, large text, focus, fast startup and battery limits; animations never block task completion. Haptic feedback and sound are opt-in. Use 3D only with supported assets.
- Capture before/after screenshots of affected existing screens. Avoid decorative clutter, generic dashboards, unnecessary text and inconsistent navigation.

## Architecture and service decisions

Preserve the Java/Spring modular backend, PostgreSQL, Flyway and web client. Consider a separate mobile workspace using React Native/Expo and TypeScript after validating the approach. Design modular features with isolated service boundaries (style profile, recommendation, media, catalog, community, commerce, entitlements) before considering microservices.

Provider-dependent integrations must be selected after a technical feasibility, privacy and cost review. Use server-side adapters, configurable providers, secure object storage, background work, bounded retries/timeouts, audit events, rate limits and per-user/global cost control as needed. Keep a deterministic fallback for appropriate features, and never claim a provider call happened if it did not. Provider credentials, commercial agreements, real payments, deployment and distribution account setup require explicit verification. No specific paid vendor or subscription price is committed by this roadmap.

## Definition of done (every phase)

1. One bounded branch and PR with feature flags where appropriate; main stays untouched until review.
2. Compatibility with existing endpoints, user data and UI; migrations additive and upgrade-tested.
3. Backend unit/integration/security coverage, frontend lint/build/tests and mobile/device tests where applicable. Report real results and missing environments.
4. Failure states, accessibility, data ownership, privacy, cost limits and performance reviewed.
5. Actual CI and evidence links, implementation summary and an explicit next task.

## Next Codex task — Phase 2A: secure mobile readiness

After Phase 1 CI and review, create a separate feature branch from updated main. Read AGENTS.md, this roadmap and the baseline audit. Audit the full token lifecycle on web, mobile design, API authorization and user-owned media; write regression tests for the existing API first. Fix verified session/role/privacy gaps using narrowly scoped backward-compatible changes. Keep the rule-based Stylist, existing web UI and original mobile-adaptive CSS functioning. Add production configuration validation without changing local developer defaults. Document mobile client options and secure storage/navigation/API interfaces. Run baseline backend tests, frontend lint/build as available, auth and ownership integration tests, and CI. Capture existing desktop/mobile screens with synthetic data. Defer external AI calls, paid services, provider selection and app-store publication. If essential checks or device environments are unavailable, state that and leave the PR draft. Do not merge or rename anything.
