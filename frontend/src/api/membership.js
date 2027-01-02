// Presentation validation only. Server decisions and object authorization remain authoritative.
export const tiers = ["ESSENTIAL", "PLUS", "ELITE", "BLACK"];
export const featureGroups = [
    { title: "Digital living", ids: ["WORLD", "UNIVERSE", "LIVE", "DIMENSION", "DISTRICT"] },
    { title: "Social", ids: ["SOCIAL", "REELS", "CONNECT", "BATTLE", "STORIES", "TREND"] },
    { title: "Community & discovery", ids: ["CHALLENGE", "JOURNAL", "MOODBOARD", "WISHLIST", "CLOSET_TOUR", "FIRST_LOOK"] },
];
const ids = new Set(featureGroups.flatMap(group => [...group.ids]));
const record = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const isTier = (v) => typeof v === "string" && tiers.includes(v);
const count = (v, unlimited) => unlimited === true ? v === null :
    unlimited === false && typeof v === "number" && Number.isSafeInteger(v) && v > 0;
export function parseMembership(value) {
    if (!record(value) || !isTier(value.plan) || !record(value.worldCountPolicy) ||
        !Array.isArray(value.planCatalog) || !Array.isArray(value.features))
        return null;
    const policy = value.worldCountPolicy;
    if (policy.enforced !== false || !count(policy.limit, policy.unlimitedCount))
        return null;
    const seenTiers = new Set();
    for (const item of value.planCatalog) {
        if (!record(item) || !isTier(item.tier) || seenTiers.has(item.tier) ||
            !count(item.worldLimit, item.unlimitedWorldCount)
            || (item.tier === "BLACK") !== item.unlimitedWorldCount)
            return null;
        seenTiers.add(item.tier);
    }
    if (seenTiers.size !== tiers.length)
        return null;
    const selected = value.planCatalog.find(item => item.tier === value.plan);
    if (!selected || selected.worldLimit !== policy.limit || selected.unlimitedWorldCount !== policy.unlimitedCount)
        return null;
    const seenFeatures = new Set();
    for (const item of value.features) {
        if (!record(item) || typeof item.feature !== "string" || !ids.has(item.feature) ||
            seenFeatures.has(item.feature) || (item.availability !== "PLANNED" && item.availability !== "PARTIAL") ||
            !Array.isArray(item.actions) || item.actions.length === 0)
            return null;
        if (item.availability === "PARTIAL" && item.feature !== "WISHLIST")
            return null;
        const seenActions = new Set();
        for (const a of item.actions) {
            if (!record(a) || typeof a.action !== "string" || !a.action || seenActions.has(a.action)
                || (a.decision !== "ALLOWED" && a.decision !== "NOT_RELEASED" && a.decision !== "DEFERRED"))
                return null;
            if (a.decision === "ALLOWED" && (item.availability !== "PARTIAL" ||
                item.feature !== "WISHLIST" || !["WISHLIST_READ_ITEMS", "WISHLIST_ADD_ITEM"].includes(a.action)))
                return null;
            seenActions.add(a.action);
        }
        seenFeatures.add(item.feature);
    }
    if (seenFeatures.size !== ids.size)
        return null;
    return value;
}
export const tierLabel = (tier) => tier[0] + tier.slice(1).toLowerCase();
export const featureLabel = (id) => id.replaceAll("_", " ");
export function canReadWishlist(feature) {
    return feature.feature === "WISHLIST" && feature.availability === "PARTIAL" &&
        feature.actions.some(a => a.action === "WISHLIST_READ_ITEMS" && a.decision === "ALLOWED");
}
export const planCapacityLabel = (plan) => plan.unlimitedWorldCount ? "No fixed count cap" : String(plan.worldLimit);
