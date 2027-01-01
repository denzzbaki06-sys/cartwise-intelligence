# Phase 2B.2 — private native media and Android internal preview

The existing CartWise Intelligence name, web design, Java API and web capabilities remain unchanged. This is an incremental native app change.

## Privacy and implementation

- View private garment photos only through canonical authenticated wardrobe media endpoints. Do not forward credentials to arbitrary media URLs. Downloads check MIME type, file signature and a bounded 5 MB stream. The app renders a data URI rather than persisting a separate downloaded file; native image caches and memory behavior still need device review.
- Open the system single-photo picker or request camera access only after the corresponding action. No broad media-library, microphone, location or notification permission. Prepare a JPEG (long edge at most 1800 pixels) on device, check size/type, and preview before explicitly replacing the server photo. No third-party AI or image processing service. Re-encoding is not a verified metadata/EXIF scrub guarantee.
- Selected image is tied to the current account-session generation. Abandoned Android picker results are discarded, not uploaded. SDK-generated temporary files are removed best effort after cancellation, completion or failure; application termination can leave files in the system-managed cache. Original gallery files are never deliberately deleted.
- Scope refresh credentials to the exact normalized API base; delete the old unscoped credential locally instead of migrating it to a potentially different host. A previously installed preview may need to sign in again. Old server-side refresh credentials are not remotely revoked by this local migration.
- Android preview build has a separate application ID, an ephemeral debug key, an embedded release JS bundle, a manual HTTPS server setup screen and short-lived GitHub artifact. It is not App Store/Play Store distribution, and no public backend, production signing or billing is configured.

## Acceptance gates

- Automated media/path/signature/size/credential-isolation and session-generation tests.
- TypeScript, Expo bundled dependency compatibility, Android/iOS Hermes export and generated permission checks.
- Isolated backend smoke with actual multipart upload, owner download and other-account denial.
- PR-only Android release-format ARM64 APK build, signature/package/architecture/embedded bundle validation, checksum and temporary artifact.
- Still required: real Android device installation, sign-in with a reachable trusted HTTPS server, permissions, gallery/camera previews, replacement/download/logout, slow network and process interruption; iOS Xcode build/signing and device checks. No claim of native device validation based solely on CI.
