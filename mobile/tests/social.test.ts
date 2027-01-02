import { test } from "node:test";
import assert from "node:assert/strict";
import { appendPage, available, blankProfile, createSocialClient, normalizeHandle, parseOwn, parsePage, parseView,
    profileInput, socialError, socialLists, socialVersion, type ListKind, type OwnProfile, type ProfileView } from "../src/api/social.ts";
import { createTransport, HttpError, requestPath, type RequestOptions } from "../src/api/transport.ts";
import { SessionChangedError } from "../src/api/session.ts";

const own: OwnProfile = { handle: "style_test", displayName: "Synthetic Style", bio: "", visibility: "PRIVATE", discoverable: false, followers: 0, following: 1 };
const card: ProfileView = { handle: "other_style", displayName: "Synthetic Member", visibility: "PRIVATE", relationship: "NONE", bio: null, followers: null, following: null };
const row = (handle: string) => ({ handle, displayName: "Member" });
function fake(handler: (path: string, opts?: RequestOptions) => Promise<unknown>) {
    let epoch = 5;
    const calls: { path: string; options?: RequestOptions; captured?: number }[] = [];
    const manager = {
        assertSession(expected: number) { if (expected !== epoch) throw new SessionChangedError(); },
        async request<T>(path: string, options?: RequestOptions, captured?: number) {
            calls.push({ path, options, captured });
            return await handler(path, options) as T;
        },
    };
    return { client: createSocialClient(manager, 5), change: () => { epoch++; }, calls };
}
test("native social preview requires recognized server version and private profile defaults", () => {
    assert.ok(available({ preview: socialVersion }));
    for (const data of [null, {}, { enabled: true }, { preview: "SOCIAL_V2" }, socialVersion]) assert.ok(!available(data));
    assert.deepEqual(blankProfile(), { handle: "", displayName: "", bio: "", visibility: "PRIVATE", discoverable: false });
});
test("typed profile validation, safe handle normalization and no account field sharing", () => {
    assert.equal(normalizeHandle("STYLE_TEST"), "style_test");
    for (const v of [null, 1, "a", "a".repeat(25), "../a", "a/b", "a?b", "a b", "abç"]) assert.equal(normalizeHandle(v), null);
    assert.deepEqual(profileInput({ ...own, displayName: " Synthetic Style ", userId: 9, email: "test@example.invalid" }),
        { handle: own.handle, displayName: own.displayName, bio: "", visibility: "PRIVATE", discoverable: false });
    for (const v of [null, { ...own, displayName: 1 }, { ...own, bio: "bad\nline" }, { ...own, discoverable: "false" }, { ...own, visibility: "OPEN" }]) assert.equal(profileInput(v), null);
    assert.deepEqual(parseOwn({ ...own, userId: 2 }), own);
    for (const v of [{ ...own, handle: "UPPER" }, { ...own, followers: -1 }, { ...own, following: 1.5 }, { ...own, followers: "2" }, { ...own, bio: null }]) assert.equal(parseOwn(v), null);
});
test("private profile views reject leaked details and preserve intentional nulls", () => {
    assert.deepEqual(parseView({ ...card, accountId: 1, privateEmail: "test@example.invalid" }), card);
    for (const field of ["bio", "followers", "following"]) assert.equal(parseView({ ...card, [field]: field === "bio" ? "secret" : 0 }), null);
    assert.equal(parseView({ ...card, relationship: "FOLLOWING" }), null);
    assert.equal(parseView({ ...card, relationship: { value: "NONE" } }), null);
    const visible = { ...card, relationship: "FOLLOWING", bio: "", followers: 0, following: 0 };
    assert.deepEqual(parseView(visible), visible);
});
test("owner cursor page verifies unique handles, redaction and continuation", () => {
    const items = [row("aaa"), row("bbb")];
    for (const kind of socialLists.map(x=>x.key)) assert.deepEqual(parsePage({ items, nextAfter: "bbb" }, kind), { items, nextAfter: "bbb" });
    assert.deepEqual(parsePage({ items: [{ handle: "aaa", displayName: null }] }, "mutes"), { items: [{ handle: "aaa", displayName: null }], nextAfter: null });
    for (const v of [{ items: [row("aaa"), row("aaa")] }, { items, nextAfter: "aaa" }, { items: [], nextAfter: "aaa" },
        { items: [{ handle: "aaa", displayName: null }] }, { items: Array.from({ length: 101 }, (_, i) => row("x_" + i)) }])
        assert.equal(parsePage(v, "followers"), null);
    assert.equal(parsePage({ items }, "bad" as ListKind), null);
    assert.deepEqual(appendPage(items, [{ handle: "bbb", displayName: "Updated" }, row("ccc")]), [row("aaa"), { handle: "bbb", displayName: "Updated" }, row("ccc")]);
});
test("missing owner profile is not treated as available without rechecking the gated API", async () => {
    const f = fake(async path => { if (path.endsWith("/profile")) throw new HttpError(404); return { preview: socialVersion }; });
    assert.equal(await f.client.own(), null);
    assert.deepEqual(f.calls.map(x => x.path), ["/social/me/profile", "/social/availability"]);
    const disabled = fake(async () => { throw new HttpError(404); });
    await assert.rejects(disabled.client.own(), HttpError);
    const malformed = fake(async path => path.endsWith("/profile") ? Promise.reject(new HttpError(404)) : { enabled: true });
    await assert.rejects(malformed.client.own(), /Unverified/);
});
test("native routes use captured session epoch, page query and whitelisted profile input", async () => {
    const f = fake(async path => {
        if (path === "/social/availability") return { preview: socialVersion };
        if (path === "/social/me/profile") return own;
        if (path === "/social/profiles/other_style") return card;
        if (path === "/social/me/followers/page") return { items: [row("other_style")], nextAfter: null };
        throw Error("unexpected");
    });
    assert.equal(await f.client.checkAvailability(), true);
    assert.deepEqual(await f.client.own(), own);
    assert.deepEqual(await f.client.save(own), own);
    assert.deepEqual(await f.client.view("OTHER_STYLE"), card);
    assert.deepEqual(await f.client.list("followers", "aaa"), { items: [row("other_style")], nextAfter: null });
    assert.ok(f.calls.every(call => call.captured === 5));
    assert.deepEqual(f.calls[2].options, { method: "PUT", body: profileInput(own) });
    assert.deepEqual(f.calls[4].options, { query: { limit: 25, after: "aaa" } });
    await assert.rejects(f.client.view("../other"), /Unverified/);
    await assert.rejects(f.client.list("followers", "bad/path"), /Unverified/);
});
test("follow, block, mute, report and request decisions map to explicit authenticated methods", async () => {
    const f = fake(async (path, opts) => path.endsWith("/follow") && opts?.method === "POST" ? { relationship: "PENDING" } : undefined);
    await f.client.follow("other_style"); await f.client.unfollow("other_style");
    await f.client.block("other_style"); await f.client.unblock("other_style");
    await f.client.mute("other_style"); await f.client.unmute("other_style"); await f.client.report("other_style","SPAM");
    await f.client.decideRequest("other_style", true); await f.client.decideRequest("other_style", false); await f.client.removeFollower("other_style");
    assert.deepEqual(f.calls.map(c => [c.options?.method,c.path]), [
        ["POST","/social/profiles/other_style/follow"], ["DELETE","/social/profiles/other_style/follow"],
        ["POST","/social/profiles/other_style/block"], ["DELETE","/social/profiles/other_style/block"],
        ["POST","/social/profiles/other_style/mute"], ["DELETE","/social/profiles/other_style/mute"],
        ["POST","/social/profiles/other_style/report"], ["POST","/social/me/follow-requests/other_style/accept"],
        ["DELETE","/social/me/follow-requests/other_style"], ["DELETE","/social/me/followers/other_style"],
    ]);
    assert.deepEqual(f.calls[6].options?.body, { reason: "SPAM" });
    const bad = fake(async () => ({ relationship: "NONE" }));
    await assert.rejects(bad.client.follow("other_style"), /Unverified/);
    await assert.rejects(bad.client.mute("other_style"), /Unverified/);
});
test("captured epoch guards both dispatch and late response", async () => {
    const stale = fake(async () => own);
    stale.change(); await assert.rejects(stale.client.own(), SessionChangedError); assert.equal(stale.calls.length, 0);
    let finish!: (data: unknown) => void;
    const late = fake(() => new Promise(resolve => { finish = resolve; }));
    const pending = late.client.own(); late.change(); finish(own);
    await assert.rejects(pending, SessionChangedError);
});
test("query is encoded separately from protected API path and only GET receives query", async () => {
    assert.equal(requestPath("/social/me/followers/page", { query: { limit: 25, after: "a&x=/../b" } }),
        "/social/me/followers/page?limit=25&after=a%26x%3D%2F..%2Fb");
    for (const path of ["https://wrong.invalid/api", "/../users", "/social?after=abc", "/social#x"]) assert.throws(() => requestPath(path, { query: { limit: 25 } }));
    assert.throws(() => requestPath("/social/me/followers/page", { method: "DELETE", query: { limit: 25 } }));
    assert.throws(() => requestPath("/social/me/followers/page", { query: { "a&b": 25 } }));
    assert.throws(() => requestPath("/social/me/followers/page", { query: { limit: NaN } }));
    const calls: { url: string; init?: RequestInit }[] = [];
    const transport = createTransport("https://cartwise.example.invalid/api", async (url, init) => {
        calls.push({ url, init }); return init?.method === "DELETE" ? new Response(null, { status: 204 }) : new Response(JSON.stringify({items: []}));
    });
    await transport.request("/social/me/followers/page", "synthetic-token", { query: { limit: 25, after: "abc" } });
    assert.equal(await transport.request("/social/profiles/abc/follow", "synthetic-token", { method: "DELETE" }), undefined);
    assert.equal(calls[0].url, "https://cartwise.example.invalid/api/social/me/followers/page?limit=25&after=abc");
    assert.equal(calls[1].init?.method, "DELETE");
    assert.ok(calls.every(c => new Headers(c.init?.headers).get("Authorization") === "Bearer synthetic-token" && c.init?.redirect === "error"));
});
test("safe errors identify limit conflict without backend text", () => {
    assert.match(socialError(new HttpError(429)), /limit/);
    assert.match(socialError(new HttpError(409)), /handle/);
    assert.ok(!socialError(new Error("private diagnostic")).includes("private diagnostic"));
});
