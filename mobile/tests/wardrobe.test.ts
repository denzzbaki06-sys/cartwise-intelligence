import { test } from "node:test";
import assert from "node:assert/strict";
import { validateDraft, makeDraft, validCalendarDate, filterWardrobe, wardrobeStats, costPerWearLabel, isWardrobeItem, itemPath } from "../src/api/wardrobe.ts";
import type { WardrobeItem } from "../src/api/contracts.ts";
import { createTransport } from "../src/api/transport.ts";

const piece = (overrides: Partial<WardrobeItem> = {}): WardrobeItem => ({
    id: 1, name: "Black blazer", brand: "Synthetic", category: "OUTERWEAR", color: "Black", season: "ALL_SEASON",
    size: "M", purchasePrice: 120, currency: "EUR", purchaseDate: "2026-12-01", wearCount: 2, costPerWear: 60,
    imageUrl: null, lastWornAt: "2026-12-31", createdAt: "2026-12-01T10:00:00", ...overrides,
});

test("new piece metadata contains no image URL or ownership/history fields", () => {
    const result = validateDraft({ ...makeDraft(), name: "  Silk top  ", brand: " ", color: " Black ", price: "12,50", currency: "try", purchaseDate: "2024-02-29" });
    assert.deepEqual(result, { ok: true, value: { name: "Silk top", brand: null, category: "TOP", color: "Black", size: null,
        season: "ALL_SEASON", purchasePrice: 12.5, currency: "TRY", purchaseDate: "2024-02-29" } });
});
test("metadata validation rejects missing names, malformed prices and incomplete currencies", () => {
    const valid = { ...makeDraft(), name: "Synthetic" };
    for (const draft of [{ ...valid, name: " " }, { ...valid, name: "x".repeat(201) }, { ...valid, price: "1e9", currency: "EUR" },
        { ...valid, price: "-1", currency: "EUR" }, { ...valid, price: "10.999", currency: "EUR" },
        { ...valid, price: "10000000000", currency: "EUR" }, { ...valid, price: "10" },
        { ...valid, currency: "EUR" }, { ...valid, price: "10", currency: "123" }, { ...valid, purchaseDate: "2025-02-29" }])
        assert.equal(validateDraft(draft).ok, false);
    assert.equal(validateDraft({ ...valid, price: "0", currency: "TRY" }).ok, true);
    assert.equal(validateDraft(valid).ok, true);
});
test("dates are checked as civil dates, without timezone conversions", () => {
    assert.equal(validCalendarDate("2024-02-29"), true);
    assert.equal(validCalendarDate("2000-02-29"), true);
    for (const value of ["1900-02-29", "2025-02-29", "2026-13-01", "2026-04-31", "2026-00-01", "0000-01-01", "2026-1-01", "2026-01-01T00:00:00"]) assert.equal(validCalendarDate(value), false);
});
test("edit pre-populates metadata without rewriting photo or wear data", () => {
    const draft = makeDraft(piece({ imageUrl: "/private", wearCount: 4 }));
    assert.equal(draft.name, "Black blazer");
    assert.equal(draft.price, "120");
    const result = validateDraft(draft);
    assert.equal(result.ok, true);
    if (result.ok) {
        assert.equal("imageUrl" in result.value, false);
        assert.equal("wearCount" in result.value, false);
        assert.equal("id" in result.value, false);
    }
});
test("combined category, season and text filters plus stable sorting do not mutate original list", () => {
    const items = [piece(), piece({ id: 2, name: "Black dress", category: "DRESS", season: "WINTER", wearCount: 0 }),
        piece({ id: 3, name: "Black coat", wearCount: 8, createdAt: "2026-12-02T10:00:00" })];
    assert.deepEqual(filterWardrobe(items, "black", "OUTERWEAR", "ALL_SEASON", "Most worn").map(x => x.id), [3,1]);
    assert.deepEqual(filterWardrobe(items, "", "ALL", "ALL", "Least worn").map(x => x.id), [2,1,3]);
    assert.deepEqual(filterWardrobe(items, "", "ALL", "WINTER", "Name").map(x => x.id), [2]);
    assert.deepEqual(filterWardrobe(items, "not present", "ALL", "ALL", "Recent"), []);
    assert.deepEqual(items.map(x => x.id), [1,2,3]);
});
test("wardrobe statistics use actual counts and never invent empty percentages", () => {
    assert.deepEqual(wardrobeStats([]), { total: 0, unworn: 0, loggedWears: 0, usedPercent: null });
    assert.deepEqual(wardrobeStats([piece(),piece({ id: 2, wearCount: 0 })]), { total: 2, unworn: 1, loggedWears: 2, usedPercent: 50 });
});
test("cost per wear uses server value and explicit currency; zero and missing data are distinguished", () => {
    assert.equal(costPerWearLabel(piece()), "EUR 60.00");
    assert.equal(costPerWearLabel(piece({ costPerWear: 0 })), "EUR 0.00");
    assert.equal(costPerWearLabel(piece({ currency: null })), null);
    assert.equal(costPerWearLabel(piece({ wearCount: 0 })), null);
    assert.equal(costPerWearLabel(piece({ costPerWear: null })), null);
});
test("malformed wardrobe records and item paths are rejected", () => {
    assert.equal(isWardrobeItem(piece()), true);
    assert.equal(isWardrobeItem(piece({ wearCount: -1 })), false);
    assert.equal(isWardrobeItem(piece({ category: "UNKNOWN" })), false);
    assert.equal(isWardrobeItem(piece({ costPerWear: Number.NaN })), false);
    assert.equal(isWardrobeItem({ id: 4 }), false);
    assert.equal(itemPath(3), "/wardrobe/3");
    for (const id of [0, -1, 1.3, NaN, Infinity]) assert.throws(() => itemPath(id));
});
test("metadata PUT and usage POST use only app-relative routes and authenticated JSON", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const api = createTransport("https://cartwise.example.invalid/api", async (url, init) => {
        calls.push({ url, init }); return Response.json(piece());
    });
    const metadata = validateDraft(makeDraft(piece()));
    if (!metadata.ok) throw Error(metadata.message);
    await api.request(itemPath(1), "synthetic", { method: "PUT", body: metadata.value });
    await api.request(itemPath(1) + "/wear", "synthetic", { method: "POST" });
    assert.deepEqual(calls.map(c => [c.url, c.init?.method]), [["https://cartwise.example.invalid/api/wardrobe/1","PUT"],["https://cartwise.example.invalid/api/wardrobe/1/wear","POST"]]);
    assert.equal(new Headers(calls[0].init?.headers).get("Authorization"), "Bearer synthetic");
    assert.equal(new Headers(calls[0].init?.headers).get("Content-Type"), "application/json");
    assert.deepEqual(JSON.parse(String(calls[0].init?.body)), metadata.value);
});
