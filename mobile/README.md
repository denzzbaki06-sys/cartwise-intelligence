# CartWise Intelligence — mobile

Native iOS and Android client in the existing CartWise repository. Expo SDK 58 / React Native 0.88 / TypeScript; the Java API and React web client remain unchanged.

## Local development

Requirements: Node 22.13+, npm, running CartWise backend, Expo-compatible device/development client or emulator. Native Android builds need Android SDK and Java tooling; iOS native builds require macOS and Xcode.

```sh
cd mobile
npm ci
npm start
```

The development default is `http://10.0.2.2:8080/api` on Android emulator, `http://localhost:8080/api` on iOS simulator; adjust to port 8081 for the Docker backend published on that port. On a physical device, use a reachable HTTPS server or local private development address where its native transport policy permits HTTP. An actual HTTPS backend is required in release, and the runtime refuses non-HTTPS release URLs. Copy `.env.example` to `.env` and replace the placeholder with your own URL. The API address is public bundler configuration, not a credential. Do not point the release to a placeholder or include secrets.

```sh
npm test
npm run typecheck
npm run check:dependencies
EXPO_PUBLIC_API_URL=https://cartwise.example.invalid/api npm run export:native
npx expo prebuild --no-install --platform android
# On macOS, generate and build native iOS:
npx expo prebuild --no-install --platform ios
npm run android
npm run ios
```

Export creates JavaScript/Hermes bundles for each platform, **not** signed APK/IPA binaries or a published app. The synthetic CI URL is not a working backend. Generated native directories and exports are ignored; source of truth is app.json and the pinned dependency lockfile. The provisional native identifiers are `com.cartwise.intelligence`; verify availability/ownership before distribution. No store accounts or signing credentials are configured.

## Implemented now

- Native email login and registration, secure refresh-token persistence and memory-only access token, single-flight rotation, local-first logout, guarded session restoration.
- Home dashboard counts and wardrobe rotation from the existing server, wardrobe browsing/search, native item creation and metadata editing, category/season filters, sorting, wear logging and per-piece cost per wear, rule-based Stylist season/occasion recommendations from actual wardrobe items, account and logout.
- Native safe-area layout, original C-in-circle identity and Playfair Display/DM Sans, restrained black/cream/champagne editorial theme, responsive flexible cards, motion respecting reduced-motion preference and foreground state.
- Private wardrobe photo inspection and replacement: owner-authorized downloads, one-photo camera or system gallery selection, on-device resizing to JPEG, explicit preview and upload confirmation, 5 MB transfer limit, best-effort temporary cache cleanup. No broad photo-library, microphone, location or notification permission requested. External image URLs are not loaded. Existing web functionality remains available.

## Verification and limitations

The TypeScript session/transport tests use synthetic data. The CI container smoke exercises the same mobile API client against an isolated real backend with generated accounts and garments, not a native UI. Native export checks both platforms. The PR-only Android preview job attempts to assemble and verify a release-format ARM64 APK using a per-run disposable debug key. The APK is an internal preview, not a production or store build. Native device behavior, iOS signing/build, secure-storage lifecycle, camera/picker/cache lifecycle, accessibility and screen layouts still need real-device testing. No public release, paid provider, real AI model, real payment, or production data migration is part of this workspace.

## Internal preview (Android)

Open the PR CI run and, after a successful Android preview job, download the zip artifact `CartWise-Intelligence-Android-preview`. Extract the APK and SHA256SUMS file; verify the SHA-256 checksum before installing on a trusted internal ARM64 device. The preview package ID is `com.cartwise.intelligence.preview`, and the per-run disposable signing key requires uninstalling older preview builds before installing a newer one signed with a different key (this clears preview local data). The artifact expires after seven days. No production credentials or service accounts are involved.

The preview setup screen asks for the exact HTTPS `/api` URL of a trusted, reachable CartWise backend; no hosted backend is supplied. The preview does not save the URL, and refresh tokens are scoped to the normalized API base. Sign out before changing servers. Previously stored unscoped mobile tokens are cleared locally and require a fresh login. See [Phase 2B private media notes](../docs/phase-2b-private-native-media.md) for verification scope.

## Phase 3A — Wardrobe management

The mobile wardrobe supports creating a piece, editing its metadata, viewing private photo actions, recording a confirmed additional wear, filtering by category/season/search and sorting by recency, name or wear count. Statistics use the loaded account's actual pieces and logged wear counts; missing cost/currency is displayed as unavailable. Price and currency must be supplied together, with a non-negative price and two decimal places at most. Use the HTTPS API running Phase 3A or newer for editing.

The metadata update endpoint does not accept an owner, photo URL or wear counter as editable fields. Existing web flows remain intact. No new storage migration is needed. If a mutation has an uncertain network outcome, close and refresh before trying again; no automatic retry on network failure. Concurrent wear events are serialized by owner-scoped row lock. Two devices editing the same field still use last-committed value semantics; real device and accessibility checks remain outstanding.

Deletion, favorites, combination collections, calendar, vision-based tagging and other planned features remain subsequent phases.
