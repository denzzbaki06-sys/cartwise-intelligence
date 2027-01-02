# CW-MP-2A.5 — block list metadata redaction

Final privacy correction for the opt-in SOCIAL profile foundation. The blocker still needs a stable known handle to report or unblock a member, but their block list must not reveal a blocked member's updated display name or biography. Both existing legacy array and newer cursor endpoints now use the stable handle in the existing non-null displayName field, preserving response shape and client compatibility. Web and native label the row "Blocked profile" and retain the known handle for intentional actions. No current name is inferred. No migration, account data changes, production enablement or unrelated UI changes.

Added a real HTTP regression assertion that editing a blocked profile's display name/bio does not expose either through legacy or cursor block lists, while the stable handle remains and direct profile lookup remains denied. Java/JS syntax and native typecheck/Node tests run locally; full backend and frontend CI required. No public release or device verification. Existing social profile deletion, handle reuse, report evidence and broader abuse requirements remain future release gates.

## Private verification checklist for the completed 2A foundation (manual, not yet executed)

Use an isolated development database and a trusted test backend with explicit SOCIAL flag, never a production/customer dataset. For web opt in with VITE_SOCIAL_PREVIEW=true; for a native dev build EXPO_PUBLIC_SOCIAL_PREVIEW=1; signed internal preview uses its existing trusted HTTPS API address setup. With flag off or server prod profile, the SOCIAL entry must stay unavailable. Use two synthetic accounts only.

1. Before profile opt-in, no account is published. Create A with private and discoverability off; B cannot find A by handle. Turn A discoverability on; B sees minimal card without bio/counts.
2. B sends follow request; A accepts or rejects. Verify actual counts, request removal, private details only after approval, owner-only lists and paging.
3. A mutes B; follows unchanged, mute preference not visible to B. Block B; both follow directions removed, direct lookup denied. B edits display name; A's block list still shows only the known handle. Unblocking does not restore follows.
4. A sends a categorized report for visible/own-blocked B; repeat must not create multiple open reports. Customer and STORE_MANAGER cannot triage; existing ADMIN can manually close one case. No automated punishment.
5. Switch accounts during in-flight request, background/foreground the app, disable preview server or client flag, and check that old account state and production routes are not exposed. Verify on small iOS and Android displays, large text and reduced motion. Inspect focus/selection and actual network/error feedback.

This checklist is a controlled test plan, not evidence of manual execution, public availability, or release approval. Use the incremental PRs #12–#15 and the redaction correction as the expected starting point.
