# CartWise Intelligence — engineering instructions

## Product identity (non-negotiable)

- Continue this repository and its existing Git history. Keep the exact name **CartWise Intelligence**, original C brand mark, existing dark editorial identity, and working features. No rebrand, clean-slate rewrite, destructive migration, or unrelated redesign.
- The product goal is an iOS and Android luxury fashion intelligence application, not just a closet catalog. Keep the React web application working while extending the shared backend and adding mobile capabilities.
- Follow `docs/master-plan-v1.2-scope.md` and `docs/cw-mp-0-repo-inventory.md` for current scope and verified baseline. Consult `docs/product-roadmap.md` and `docs/phase-1-audit.md` as historical context. Unimplemented roadmap items are planned features, not release claims. Do not start deferred work or publish private commercial terms.
- Preserve the current black/cream/champagne visual language, Playfair Display and DM Sans typography, and animated fashion-orbit motifs. Improve richness and accessibility incrementally. Respect reduced-motion settings; use meaningful haptics and opt-in sound. Never clone another app's visual identity.

## Repository and delivery

- Read source before editing. Java 21 / Spring Boot, PostgreSQL / Flyway, React / Vite, Docker Compose. Prefer clear modular boundaries and existing conventions over heavy infrastructure.
- Keep current API contracts compatible. Add new endpoints and new Flyway migrations rather than rewriting historical V1–V10 migrations. Test both new databases and upgrade paths.
- Work on a dedicated branch per phase; keep a focused diff, reviewable commits and a draft PR against main. Never push directly to main or merge a PR before required checks and review. Never force-push.
- Before claiming completion, run relevant backend, frontend and mobile checks. The existing CI runs `./mvnw test` and `npm ci && npm run build` in frontend; also run lint and feature-specific tests when available. Clearly report unavailable checks and actual failures. Do not disable tests to make a build green.
- Use additive feature flags for incomplete or provider-dependent features. Show genuine empty, loading, success and error states; no fabricated AI results, sample metrics presented as real, or unsupported commerce claims.
- No secret or user data in commits, screenshots, logs, test fixtures or prompts to external services. Provider keys remain server-side and production configuration must fail safely if required values are missing. Use synthetic data for evaluation.
- Privacy-by-design: authenticated owner access, role and tenant isolation, secure token storage/rotation/revocation, explicit camera/photo/location and AI processing consent, private media, retention/deletion/export, rate limits and abuse protections. Keep user purchases under user control.
- Record scope, implementation, changed files, test results, CI links, risks and the next bounded task in each PR. Paid integrations, production deployments and store publishing require a separately validated budget/configuration; avoid surprise charges.
