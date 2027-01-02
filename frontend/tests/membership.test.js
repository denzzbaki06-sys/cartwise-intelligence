import test from "node:test";
import assert from "node:assert/strict";
import { parseMembership, featureGroups, tiers, planCapacityLabel, canReadWishlist } from "../src/api/membership.js";
function fixture(plan = "ESSENTIAL") {
    const planCatalog = tiers.map((tier, index) => ({
        tier: String(tier), worldLimit: [1, 2, 5, null][index], unlimitedWorldCount: tier === "BLACK",
    }));
    const selected = planCatalog.find(tier => tier.tier === plan);
    return {
        plan, planCatalog,
        worldCountPolicy: { limit: selected.worldLimit, unlimitedCount: selected.unlimitedWorldCount, enforced: false },
        features: featureGroups.flatMap(group => [...group.ids].map(feature => ({
            feature: String(feature), availability: feature === "WISHLIST" ? "PARTIAL" : "PLANNED",
            actions: [{ action: feature === "WISHLIST" ? "WISHLIST_READ_ITEMS" : feature + "_EXAMPLE",
                    decision: feature === "WISHLIST" ? "ALLOWED" : "NOT_RELEASED" }],
        }))),
    };
}
test("all four server tiers and world limits parse without implying enforcement", () => {
    for (const plan of tiers) {
        const actual = parseMembership(fixture(plan));
        assert.ok(actual);
        assert.equal(actual.plan, plan);
        assert.equal(actual.features.length, 17);
        assert.equal(actual.worldCountPolicy.enforced, false);
        assert.equal(actual.planCatalog.length, 4);
        assert.equal(planCapacityLabel(actual.planCatalog.find(tier => tier.tier === "BLACK")), "No fixed count cap");
    }
});
test("only current private wishlist read access opens a web route", () => {
    const actual = parseMembership(fixture());
    assert.equal(actual.features.filter(canReadWishlist).length, 1);
    const denied = fixture();
    denied.features.find(feature => feature.feature === "WISHLIST").actions[0].decision = "NOT_RELEASED";
    assert.equal(parseMembership(denied)?.features.filter(canReadWishlist).length, 0);
});
test("reject missing, unknown and duplicate tiers or contradictory quotas", () => {
    const missing = fixture();
    missing.planCatalog.pop();
    const duplicated = fixture();
    duplicated.planCatalog[1] = { ...duplicated.planCatalog[0] };
    const conflict = fixture();
    conflict.worldCountPolicy.limit = 2;
    const wrongCap = fixture();
    wrongCap.planCatalog[3].worldLimit = 99;
    const falseEnforcement = fixture();
    falseEnforcement.worldCountPolicy.enforced = true;
    const fractional = fixture();
    fractional.planCatalog[2].worldLimit = 2.5;
    const unknown = fixture();
    unknown.plan = "DIAMOND";
    for (const value of [null, {}, missing, duplicated, conflict, wrongCap, falseEnforcement, fractional, unknown]) {
        assert.equal(parseMembership(value), null);
    }
});
test("reject incomplete, duplicated, deferred and inconsistent feature access", () => {
    const missing = fixture();
    missing.features.pop();
    const duplicate = fixture();
    duplicate.features[1] = { ...duplicate.features[0] };
    const deferred = fixture();
    deferred.features[0].feature = "LIVE_STREAM";
    const unsafe = fixture();
    unsafe.features[0].actions[0].decision = "ALLOWED";
    const invalid = fixture();
    invalid.features[0].availability = "RELEASED";
    const wrongAction = fixture();
    wrongAction.features.find(feature => feature.feature === "WISHLIST").actions[0].action = "WISHLIST_SHARE";
    for (const value of [missing, duplicate, deferred, unsafe, invalid, wrongAction]) {
        assert.equal(parseMembership(value), null);
    }
});
