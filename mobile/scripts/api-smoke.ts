// Run only against an isolated ephemeral CI stack. Creates synthetic records.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createSessionManager, type RefreshStorage } from "../src/api/session.ts";
import { createTransport, HttpError, resolveApiBase } from "../src/api/transport.ts";
import { itemPath, validateDraft, makeDraft } from "../src/api/wardrobe.ts";
import { privateMediaPath } from "../src/api/media.ts";
import type { Dashboard, Recommendation, WardrobeItem } from "../src/api/contracts.ts";

const base = resolveApiBase(process.env.CARTWISE_SMOKE_API_URL, true, "ios");
if (!process.env.CARTWISE_SMOKE_API_URL || !base.startsWith("http://127.0.0.1:")) {
    throw new Error("Smoke test is restricted to an explicitly configured isolated loopback stack.");
}
const transport = createTransport(base);
const revocations: Promise<void>[] = [];
const observed = { ...transport, revoke(token: string) {
    const promise = transport.revoke(token);
    revocations.push(promise);
    return promise;
} };
let stored: string | null = null;
const storage: RefreshStorage = {
    read: async () => stored,
    write: async token => { stored = token; },
    remove: async () => { stored = null; },
};

const email = "mobile-ci-" + randomUUID() + "@example.invalid";
const password = randomUUID() + "-synthetic";
let manager = createSessionManager(storage, observed);
await manager.restore();
assert.equal(manager.getSnapshot().phase, "signedOut");
await manager.register({ firstName: "Synthetic", lastName: "Mobile", email, password });
await manager.signIn(email, password);
assert.equal(manager.getSnapshot().phase, "signedIn");
assert.ok(stored);
const old = stored;
manager = createSessionManager(storage, observed); // simulate restart with only saved refresh token
await manager.restore();
assert.equal(manager.getSnapshot().phase, "signedIn");
assert.ok(stored && stored !== old);
const created: WardrobeItem[] = [];
for (const category of ["TOP", "BOTTOM", "SHOES"]) {
    created.push(await manager.request<WardrobeItem>("/wardrobe", {
        method: "POST", body: { name: "Synthetic " + category, category, season: "SUMMER", color: "Black" },
    }));
}
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==", "base64");
const form = new FormData();
form.append("file", new Blob([new Uint8Array(png)], { type: "image/png" }), "synthetic.png");
const photoItem = await manager.uploadPhoto(created[0].id, form, manager.captureSession());
assert.equal(photoItem.id, created[0].id);
const photoPath = privateMediaPath(photoItem.imageUrl);
assert.ok(photoPath);
assert.equal(await manager.privateImage(photoPath), "data:image/png;base64," + png.toString("base64"));
const otherEmail = "mobile-other-" + randomUUID() + "@example.invalid";
await transport.register({ firstName: "Other", lastName: "Synthetic", email: otherEmail, password });
const other = await transport.login(otherEmail, password);
await assert.rejects(transport.privateImage(photoPath, other.accessToken), error => error instanceof HttpError && [403, 404].includes(error.status));
const edit = validateDraft({ ...makeDraft(photoItem), name: "Synthetic tailored top", price: "120.00", currency: "EUR", brand: "Synthetic brand", size: "M", purchaseDate: "2026-12-01" });
assert.ok(edit.ok);
const itemRoute = itemPath(photoItem.id);
await assert.rejects(transport.request(itemRoute, other.accessToken, { method: "PUT", body: edit.value }), error => error instanceof HttpError && error.status === 404);
await assert.rejects(transport.request(itemRoute + "/wear", other.accessToken, { method: "POST" }), error => error instanceof HttpError && error.status === 404);
await assert.rejects(manager.request(itemRoute, { method: "PUT", body: { ...edit.value, purchasePrice: -1 } }), error => error instanceof HttpError && error.status === 400);
await assert.rejects(manager.request(itemRoute, { method: "PUT", body: { ...edit.value, currency: null } }), error => error instanceof HttpError && error.status === 400);
const edited = await manager.request<WardrobeItem>(itemRoute, { method: "PUT", body: edit.value });
assert.equal(edited.name, edit.value.name);
assert.equal(edited.imageUrl, photoItem.imageUrl);
assert.equal(edited.wearCount, 0);
assert.equal(edited.purchasePrice, 120);
assert.equal(edited.currency, "EUR");
const wears = await Promise.all([manager.request<WardrobeItem>(itemRoute + "/wear", { method: "POST" }), manager.request<WardrobeItem>(itemRoute + "/wear", { method: "POST" })]);
assert.deepEqual(wears.map(item => item.wearCount).sort((a, b) => a - b), [1, 2]);
const worn = wears.find(item => item.wearCount === 2)!;
assert.equal(worn.costPerWear, 60);
assert.ok(worn.lastWornAt);
const revised = await manager.request<WardrobeItem>(itemRoute, { method: "PUT", body: { ...edit.value, purchasePrice: 150 } });
assert.equal(revised.wearCount, 2);
assert.equal(revised.costPerWear, 75);
assert.equal(revised.imageUrl, photoItem.imageUrl);
assert.equal(revised.lastWornAt, worn.lastWornAt);
assert.equal(await manager.privateImage(photoPath), "data:image/png;base64," + png.toString("base64"));
await transport.revoke(other.refreshToken);
const dashboard = await manager.request<Dashboard>("/dashboard");
assert.equal(dashboard.wardrobeItemCount, 3);
const wardrobe = await manager.request<WardrobeItem[]>("/wardrobe");
assert.equal(wardrobe.length, 3);
const savedPiece = wardrobe.find(item => item.id === photoItem.id)!;
assert.equal(savedPiece.costPerWear, 75);
assert.equal(savedPiece.imageUrl, photoItem.imageUrl);
assert.equal(savedPiece.wearCount, 2);
assert.equal(savedPiece.name, edit.value.name);
const result = await manager.request<Recommendation>("/stylist/recommend", { method: "POST", body: { season: "SUMMER", occasion: "CASUAL" } });
assert.ok(result.items.length >= 3);
assert.ok(result.items.every(item => created.some(entry => entry.id === item.id)));
assert.ok(Number.isFinite(result.score));
assert.ok(result.reasons.length > 0);
const current = stored!;
await manager.signOut();
await Promise.all(revocations);
assert.equal(stored, null);
assert.equal(manager.getSnapshot().phase, "signedOut");
await assert.rejects(transport.refresh(current), error => error instanceof HttpError && [400, 401, 403].includes(error.status));
console.log("Mobile API smoke: register, login, restore/rotate, dashboard, wardrobe create/edit, concurrent wear tracking, price/currency validation, cost per wear, owner-only media upload/download, cross-account denial, stylist and logout verified.");
