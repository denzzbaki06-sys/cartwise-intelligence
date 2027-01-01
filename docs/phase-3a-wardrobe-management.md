# Phase 3A — native wardrobe management

## Scope

Incremental addition to the existing CartWise Intelligence brand and native mobile shell. Keep the web UI, Java application and previous routes. No provider, new permission, payment, database migration or live deployment.

- Native create/editor form: name, brand, category, color, size, season, optional purchase date, price and currency. Explicit validation and no fabricated default purchase price/currency. Preview and privately upload a photo through the existing separate media flow after creating a piece.
- `PUT /api/wardrobe/{id}` replaces editable metadata only for the authenticated owner. Unknown/non-owned item returns 404. The photo reference, owner, wear count and last-worn date are not editable by this route. Requires valid price/currency pair when specified. Existing create, wear and image endpoints remain compatible.
- Explicit, session-bound wear confirmation; account-scoped row lock for edits and wear increments, dirty-column updates preserve unrelated changes (e.g. a concurrent photo replacement). Same-field multi-device edits use last committed value, not a conflict-resolution UI.
- Filters combine category, season, text and sort. Collection metrics count total pieces, unworn pieces and logged wear events. Cost per wear comes from backend and is shown only with a known currency; no mixed-currency totals or invented savings. Never-worn / missing-price data is shown as unavailable.
- Local mutation guards prevent duplicate taps and never repeat uncertain network outcomes automatically. User refreshes before attempting again. Authenticated session generation and existing private photo flow remain unchanged.

## Verification

- Mobile metadata/date/price validation, filtering/sorting, metrics, cost display and authenticated PUT/POST tests.
- Backend unit validation and owner-scoped update denial, preserving photo/history.
- Isolated production API smoke includes create, photo upload, unauthorized edit/wear, invalid price, edit, two parallel wear events, cost per wear, photo preservation, list persistence, recommendation and logout.
- Existing native export and signed internal Android preview workflow remain enabled. Actual results are recorded in PR. Device screenshots, signed iOS build, staging TLS and real-device UX/accessibility are still required.

## Next bounded task

Phase 3B: safe owner deletion with association/media-retention review, persistent favorites, then capsule collections and wardrobe insights. Do not expose computer vision, calendar, social or membership features until their real implementation, entitlements and privacy gates are ready.
