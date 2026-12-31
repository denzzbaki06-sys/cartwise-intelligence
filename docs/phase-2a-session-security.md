# Phase 2A.1 — Session lifecycle foundation

This focused PR is the first runtime change after Phase 1. Keep the current web UI, token response DTOs, auth endpoints, and Flyway history unchanged. It is a step toward secure mobile readiness, not an iOS or Android build.

- Each newly issued access/refresh JWT has a unique identifier; repeated rapid logins/rotations no longer generate identical tokens.
- Refresh-token lookup uses a transactional row lock so rotation/revocation of the same token is serialized. Historical tokens and the database schema remain compatible.
- Web API requests retry once after a 401 using a single shared in-flight refresh; transient refresh failures do not automatically erase the user session. Auth endpoints do not recurse into the refresh interceptor.
- Login and logout share a session coordinator. Local logout is immediate and server-side refresh revocation is attempted. A late refresh response cannot restore a superseded local session; its replacement token is revoked on a best-effort basis.
- New PostgreSQL-backed integration tests cover rapid issuance, replay, logout, independent sessions, and concurrent rotation. Dependency-free Node tests cover the web session coordinator. Existing CI checks remain in place.
- Existing browser token storage is retained for compatibility in this bounded PR; secure browser and mobile storage strategy, cross-tab refresh synchronization, role/ownership policy, private media, rate limiting, production configuration and real-device testing remain follow-ups. Local logout while offline does not guarantee remote revocation; access tokens remain valid until expiry.
