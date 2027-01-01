# Phase 2B.1 — Native mobile foundation

## Architecture decision

Use a separate `mobile/` TypeScript React Native / Expo workspace in the existing repository. Expo SDK 58.1.5, React Native 0.88.2 and React 19.3.0 match the SDK bundled version manifest. The lockfile was generated with npm. This supports a native UI (not a webview), code sharing at the REST/session contract level, platform secure storage, safe areas and eventual camera/gallery support. The existing Java backend, Flyway history and web SPA remain intact. The mobile build pipeline exports both Android and iOS JS/Hermes bundles and generates their native project configurations. Native compilation, installation, and device validation are distinct next gates.

Native navigation is intentionally small: Home, Wardrobe, Stylist and Account. It uses accessible native tabs and Android hardware-back handling without adding a navigation dependency for this first shell. Complex routes/deep links can be introduced in future phases.

## Working scope

- Email registration, login, refresh-on-start, single-flight renewal on 401, one retry, generation fencing against late logins/refresh/data, local-first logout with best-effort remote revocation.
- Only the refresh credential is persisted using Expo SecureStore; access token and user are held in memory. iOS keychain setting WHEN_UNLOCKED_THIS_DEVICE_ONLY; Android encrypted secure storage with backup exclusions and application backup disabled. Storage mutation failures lock the shell until clearing is retried. No browser localStorage, no plaintext credential files.
- Configured API URL must be an exact /api base. Release requires HTTPS, development HTTP restricted to local/private addresses. Bearer requests use validated relative API paths; redirect rejection is requested in fetch, but native redirect behavior is not device-tested.
- Real /dashboard wardrobe/wishlist/purchase counts and rotation, /wardrobe item list and search, /stylist/recommend season/occasion selector using the already implemented explainable engine. Not an LLM. The app does not present fabricated wardrobes, scores or shopping data. Budget figures not presented until currency behavior is addressed.
- Black, cream and champagne, existing C-in-circle Playfair mark adapted to PNG app icon/adaptive icon from the repository's text/CSS design, paired font families, native controls and a foreground/reduced-motion-aware orbit. No web CSS or brand assets changed.

## Permission model for later phases

Explicitly block unnecessary Android template permissions (external storage, overlays, vibration, camera, audio, location, photo/video and notifications); only network access is needed for this first shell. Neither OS camera/gallery/location permission is requested by application code. SecureStore does not request biometric authentication in this phase. New capabilities must remove only relevant manifest blocks and request permission when the user invokes a clear feature:
- camera/gallery: explain why, use platform photo pickers where possible, allow cancellation and manual fallback;
- location: opt-in only for a feature such as weather, travel or events; do not collect background location;
- AI processing: separate consent before sending personal images or wardrobe information to third-party providers; disclose retention/deletion and costs;
- private media: canonical owner-checked backend endpoint, no bearer forwarding to external hosts, bounded native decoding/caching, cleanup on logout/account change, offline and error behavior. Uploaded photos are deliberately not rendered in Phase 2B.1.

## Verification

- Local package compatibility, TypeScript, unit tests, platform JS exports, native Android/iOS project generation. No Android SDK/JDK compiler or Xcode available locally for full native builds.
- CI mobile job runs locked npm install, bundled SDK compatibility, typecheck, tests, dual Metro export and native project generation.
- Existing production container smoke exercises the mobile session manager and transport against the actual isolated backend with synthetic registration/login, saved-session rotation, dashboard, wardrobe, deterministic stylist and logout/revocation. No production data.
- Current sources and app icon inspected, but no rendered desktop/mobile screenshot baseline or real-device UI/accessibility verification. Must validate before claiming a release.
- Provisional bundle/package ID `com.cartwise.intelligence`: verify store ownership and signing before distribution. No app store submission, paid services, production deployment or release credentials.

## Next bounded task

Phase 2B.2: actual Android/iOS build and native runtime/device verification with an HTTPS test backend; extend owner-authenticated wardrobe photo browsing and capture/gallery consent, then Phase 3 wardrobe editing, favorites, wear tracking and intelligence. Keep this PR draft until checks and review.
