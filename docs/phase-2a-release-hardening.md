# Phase 2A.3 — Release hardening

## Scope

- The existing local Compose setup, project name, app identity, data migrations and style sheets are unchanged.
- The existing shared product catalogue remains readable by signed-in users. ADMIN and STORE_MANAGER can manage it; CUSTOMER cannot alter shared records. The product screen uses the current server-reported role, hides management controls for customers, and enables the existing add-product button for authorised staff using the existing luxury form styles. Backend security is authoritative, including when a staff role has been revoked since token issuance. The catalogue is shared, not a store-tenant or personal data boundary; personal tracking belongs in the wishlist, purchases and wardrobe modules.
- The production profile requires explicit credentials, HTTPS-only cross-origin settings, and an absolute persistent upload path. It disables SQL logging and OpenAPI UI. The secret checks reject obvious mistakes but cannot prove randomness; use generated, separate secrets.
- Minimal GET /api/health/live and /api/health/ready expose only UP/DOWN; readiness checks PostgreSQL, not every external dependency. The nginx proxy and request envelope accept the existing 5 MB image limit.

## Isolated release template (not a deployed service)

1. Copy the tracked placeholder file to a gitignored environment file:
   `cp .env.production.example .env.production && chmod 600 .env.production`.
2. Generate independent secrets with `openssl rand -hex 32` (JWT) and `openssl rand -hex 24` (database password). Set the real HTTPS origin and a unique database username in the environment file. Never commit those values.
3. Validate: `docker compose --env-file .env.production -f compose.prod.yaml config --quiet`.
4. Start: `docker compose --env-file .env.production -f compose.prod.yaml up --build -d`.
5. Verify locally at `http://127.0.0.1:5173/api/health/ready` (or configured WEB_PORT). Only the frontend binds to loopback; database and backend stay inside the Compose network.
6. Configure a host-side **HTTPS** reverse proxy forwarding the real Host and routing to the loopback frontend. Set CORS_ALLOWED_ORIGINS to the exact public HTTPS origin(s). Native apps use bearer tokens and are not restricted by browser CORS. Do not publish the backend or PostgreSQL ports. Do not make the local Compose configuration publicly accessible.

The new standalone project uses separate named volumes by default. It does not copy or replace existing data; arrange a verified backup/restore migration before a real launch. Do not use `down -v` on a deployment with data. The CI workflow removes only its isolated ephemeral test volumes. Credentials in Compose environment variables remain visible to highly privileged container operators; use a managed secret store for hosted production.

## Checks and exit criteria

- Unit validation of origins, release credentials, and minimized readiness responses.
- HTTP integration for staff/customer catalogue reads and mutations, revoked staff authority, exact CORS and health.
- Production container smoke in CI: isolated generated credentials, config validation, container start, readiness through nginx, non-published backend/database, anonymous protected endpoint rejection, allowlisted/denied CORS and unsafe-key boot failure.
- Existing backend/frontend suites, lint and build continue running.

Actual hosting/TLS, managed secrets, backups and restore drills, rate limiting, abuse monitoring, image re-encoding/EXIF removal, tenant-level store management, and platform-specific secure token storage remain separate work. No production data or hosting environment is modified in this phase.
