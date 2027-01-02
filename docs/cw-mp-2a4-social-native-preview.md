# CW-MP-2A.4 — native SOCIAL private preview

Additive React Native/Expo implementation on the existing CartWise Intelligence shell and shared backend. Existing C brand, black/cream/champagne palette, original fonts and reduced-motion-aware FashionOrbit preserved. No new dependencies, payment, media, schema, production release or visual redesign.

## Actual preview

- SOCIAL tab appears only for an explicitly opted-in native build (EXPO_PUBLIC_SOCIAL_PREVIEW=1 or the existing private EXPO_PUBLIC_INTERNAL_PREVIEW=1) AND a recognized authenticated server SOCIAL_V1 availability response. Normal release builds do not show it; existing backend prod hard-disable remains authoritative. Internal APK still requires the owner's trusted HTTPS CartWise backend, not a fictitious hosted server. Background invalidation removes private social state until an active-session server recheck succeeds.
- Real profile hero, verified follower/following counts, profile name and privacy; opt-in creation with PRIVATE and not discoverable defaults, stable handle, editable name/bio/discovery. No invented members, photos or metrics. Handle-only lookup, public/private details, follow/request/cancel/unfollow, accept/decline, remove follower, block confirmation/unblock, mute/unmute, category reports for visible/own-blocked profiles, owner cursor lists and actual empty/loading/failure states. Reports are manual triage; mute is stored but feed not implemented.
- Current native secure-session manager and transport reused. New optional captured epoch for protected requests (legacy signature compatible), separately encoded bounded GET query params and DELETE method; strict app-relative path and HTTPS policy unchanged. Invalid response/fields, malformed handles, redacted counts, cursor and account switches fail closed. No social data persisted. The native client discards unmounted/old-epoch UI responses; existing transport timeout remains, but leaving the screen does not cancel an already dispatched mutation. Re-entering fetches actual state.
- Accessible labels, radio/checkbox state, readable controls, reduced-motion-aware existing orbit, no photos pending consented media. Actual screen/browser/device accessibility verification still required.

## Verification

Local TypeScript typecheck passed. 50 Node tests passed (39 previous plus 11 added: 10 native contract/transport tests and one session-epoch regression). Actual offline Metro export with private preview flag and non-live placeholder HTTPS base successfully generated iOS and Android bundles (no device installation or network session performed). Full GitHub regression, production smoke and signed Android internal preview are subject to CI. No billing or public deployment. Existing backend and web source unchanged by this increment.

Next: gated text-only social posts and follower/visibility/mute/block-aware feed with moderation and scoped deletion; then permissioned user media and private CONNECT. Public SOCIAL still requires broader abuse controls, retention/deletion/export, reporting evidence/operations, real device/browser checks and release approval.
