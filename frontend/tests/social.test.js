import test from "node:test";
import assert from "node:assert/strict";
import {
    SOCIAL_PREVIEW_VERSION, blankProfile, normalizeHandle, parseAvailability, parseOwnProfile,
    parseProfileView, parseProfilePage, profileInput, appendPage, createSocialClient,
    socialError, SocialSessionChanged, reportReasons, socialLists,
} from "../src/api/social.js";

const own = { handle: "sample_style", displayName: "Style Test", bio: "Synthetic bio",
    visibility: "PRIVATE", discoverable: false, followers: 0, following: 2 };
const privateCard = { handle: "other_style", displayName: "Member Test", visibility: "PRIVATE",
    relationship: "NONE", bio: null, followers: null, following: null };
const row = handle => ({ handle, displayName: "Synthetic member" });
const response = (data, status = 200) => ({ data, status });
const failure = status => Object.assign(new Error("sensitive backend text"), { response: { status } });
const fixture = request => {
    let generation = 8;
    return { client: createSocialClient({ request, generation: () => generation, expectedGeneration: 8 }),
        changeSession: () => { generation++; } };
};

test("availability is accepted only for explicit recognized server version", () => {
    assert.equal(parseAvailability({ preview: SOCIAL_PREVIEW_VERSION }), true);
    for (const value of [null, {}, [], { enabled: true }, { preview: "SOCIAL_V2" }, "SOCIAL_V1"])
        assert.ok(!parseAvailability(value));
});

test("profile creation starts private and not discoverable; validation whitelists fields", () => {
    assert.deepEqual(blankProfile(), { handle: "", displayName: "", bio: "", visibility: "PRIVATE", discoverable: false });
    const requested = { ...own, handle: "SAMPLE_STYLE", displayName: " Style Test ", email: "sample@example.invalid", id: 9 };
    assert.deepEqual(profileInput(requested), { handle: own.handle, displayName: own.displayName,
        bio: own.bio, visibility: "PRIVATE", discoverable: false });
    for (const input of [null, {}, { ...own, displayName: 1 }, { ...own, handle: "../other" },
        { ...own, bio: "control\nchar" }, { ...own, discoverable: undefined }, { ...own, visibility: "OPEN" }])
        assert.equal(profileInput(input), null);
});

test("valid handles normalize casing but reject path traversal, spaces and bad length", () => {
    assert.equal(normalizeHandle("STYLE_123"), "style_123");
    assert.equal(normalizeHandle("a".repeat(24)), "a".repeat(24));
    for (const input of [null, 3, "", "a", "a".repeat(25), "a/b", "a.b", "a?b", "a#b", "name%2f", "abc def", "çalış"])
        assert.equal(normalizeHandle(input), null);
});

test("own profile accepts real safe counts including zero and removes surplus identity data", () => {
    assert.deepEqual(parseOwnProfile({ ...own, email: "secret@example.invalid", userId: 100 }), own);
    for (const value of [null, { ...own, handle: "BAD" }, { ...own, displayName: "" }, { ...own, bio: null },
        { ...own, followers: -1 }, { ...own, following: 1.5 }, { ...own, followers: "3" },
        { ...own, followers: Number.MAX_SAFE_INTEGER + 1 }, { ...own, discoverable: "false" }])
        assert.equal(parseOwnProfile(value), null);
});

test("private nonfollowers see no biography or counts, malformed secret-bearing response rejected", () => {
    assert.deepEqual(parseProfileView({ ...privateCard, accountId: 42, email: "secret@example.invalid" }), privateCard);
    assert.deepEqual(parseProfileView({ ...privateCard, relationship: "PENDING" }), { ...privateCard, relationship: "PENDING" });
    for (const field of ["bio", "followers", "following"]) assert.equal(parseProfileView({ ...privateCard, [field]: field === "bio" ? "secret" : 0 }), null);
    assert.equal(parseProfileView({ ...privateCard, visibility: "PUBLIC" }), null);
    assert.equal(parseProfileView({ ...privateCard, relationship: "FOLLOWING" }), null);
    assert.equal(parseProfileView({ ...privateCard, relationship: "UNKNOWN" }), null);
    const visible = { ...privateCard, relationship: "FOLLOWING", bio: "", followers: 4, following: 2 };
    assert.deepEqual(parseProfileView(visible), visible);
    assert.deepEqual(parseProfileView({ ...visible, visibility: "PUBLIC", relationship: "NONE" }), { ...visible, visibility: "PUBLIC", relationship: "NONE" });
});

test("cursor response validates uniqueness, final row cursor and muted-name redaction", () => {
    const items = [row("aaa"), row("bbb")];
    for (const kind of socialLists.map(x => x.key)) assert.deepEqual(parseProfilePage({ items, nextAfter: "bbb" }, kind), { items, nextAfter: "bbb" });
    assert.deepEqual(parseProfilePage({ items: [], nextAfter: null }, "followers"), { items: [], nextAfter: null });
    assert.deepEqual(parseProfilePage({ items: [{ handle: "aaa", displayName: null }], nextAfter: null }, "mutes"),
        { items: [{ handle: "aaa", displayName: null }], nextAfter: null });
    for (const value of [{ items: [row("aaa"), row("aaa")] }, { items, nextAfter: "aaa" },
        { items: [], nextAfter: "aaa" }, { items: [{ handle: "aaa", displayName: null }] },
        { items: Array.from({ length: 101 }, (_,i) => row("x_" + i)) }, { items: null }])
        assert.equal(parseProfilePage(value, "followers"), null);
    assert.equal(parseProfilePage({ items }, "other"), null);
    assert.deepEqual(appendPage(items, [{ handle: "bbb", displayName: "Updated" }, row("ccc")]),
        [row("aaa"), { handle: "bbb", displayName: "Updated" }, row("ccc")]);
});

test("a missing profile requires a second authenticated availability confirmation", async () => {
    const seen = [];
    const { client } = fixture(async config => {
        seen.push(config.url);
        if (config.url.endsWith("/profile")) throw failure(404);
        return response({ preview: SOCIAL_PREVIEW_VERSION });
    });
    assert.equal(await client.own(), null);
    assert.deepEqual(seen, ["/social/me/profile", "/social/availability"]);
    const unavailable = fixture(async () => { throw failure(404); }).client;
    await assert.rejects(unavailable.own(), error => error.response.status === 404);
    const wrong = fixture(async config => config.url.endsWith("/profile") ? Promise.reject(failure(404)) : response({ enabled: true })).client;
    await assert.rejects(wrong.own(), /Unverified/);
});

test("get/save/view/list use exact routes and session lease, malformed responses fail closed", async () => {
    const calls = [];
    const { client } = fixture(async config => {
        calls.push(config);
        if (config.url === "/social/availability") return response({ preview: SOCIAL_PREVIEW_VERSION });
        if (config.url === "/social/me/profile") return response(own);
        if (config.url === "/social/profiles/other_style") return response(privateCard);
        if (config.url === "/social/me/followers/page") return response({ items: [row("other_style")], nextAfter: null });
        throw Error("unexpected path");
    });
    assert.equal(await client.available(), true);
    assert.deepEqual(await client.own(), own);
    assert.deepEqual(await client.save({ ...own, userId: 9 }), own);
    assert.deepEqual(await client.view("OTHER_STYLE"), privateCard);
    assert.deepEqual(await client.list("followers", "aaa"), { items: [row("other_style")], nextAfter: null });
    for (const config of calls) {
        assert.equal(config._cartwiseRetryGeneration, 8);
        assert.equal(config.timeout, 15000);
    }
    assert.deepEqual(calls[2].data, profileInput(own));
    assert.deepEqual(calls[4].params, { limit: 25, after: "aaa" });
    const invalid = fixture(async () => response({ ...privateCard, handle: "wrong_style" })).client;
    await assert.rejects(invalid.view("other_style"), /Unverified/);
    await assert.rejects(client.view("bad/path"), /Unverified/);
    await assert.rejects(client.list("unknown"), /Unverified/);
});

test("relationship and safety mutations are explicit and validated", async () => {
    const calls = [];
    const { client } = fixture(async config => {
        calls.push(config);
        return config.method === "POST" && config.url.endsWith("/follow") ? response({ relationship: "PENDING" }) : response(null, 204);
    });
    await client.follow("OTHER_STYLE"); await client.unfollow("other_style");
    await client.block("other_style"); await client.unblock("other_style");
    await client.mute("other_style"); await client.unmute("other_style");
    await client.report("other_style", reportReasons[0].value);
    await client.decideRequest("other_style", true); await client.decideRequest("other_style", false);
    await client.removeFollower("other_style");
    assert.deepEqual(calls.map(x => [x.method, x.url]), [
        ["POST","/social/profiles/other_style/follow"], ["DELETE","/social/profiles/other_style/follow"],
        ["POST","/social/profiles/other_style/block"], ["DELETE","/social/profiles/other_style/block"],
        ["POST","/social/profiles/other_style/mute"], ["DELETE","/social/profiles/other_style/mute"],
        ["POST","/social/profiles/other_style/report"], ["POST","/social/me/follow-requests/other_style/accept"],
        ["DELETE","/social/me/follow-requests/other_style"], ["DELETE","/social/me/followers/other_style"],
    ]);
    assert.deepEqual(calls[6].data, { reason: "SPAM" });
    assert.throws(() => client.report("other_style", "FAKE"), /Unverified/);
    assert.throws(() => client.decideRequest("other_style", "true"), /Unverified/);
    assert.equal(calls.length, 10);
    const invalid = fixture(async () => response({ relationship: "NONE" })).client;
    await assert.rejects(invalid.follow("other_style"), /Unverified/);
    await assert.rejects(invalid.mute("other_style"), /Unverified/);
});

test("no request dispatch or late data commit after session changed or abort", async () => {
    let calls = 0;
    const old = fixture(async () => { calls++; return response(own); });
    old.changeSession();
    await assert.rejects(old.client.own(), SocialSessionChanged);
    assert.equal(calls, 0);
    let finish;
    const late = fixture(() => new Promise(resolve => { finish = resolve; }));
    const inFlight = late.client.own();
    late.changeSession(); finish(response(own));
    await assert.rejects(inFlight, SocialSessionChanged);
    const abort = new AbortController(); abort.abort();
    const available = fixture(async () => { calls++; return response({ preview: SOCIAL_PREVIEW_VERSION }); });
    await assert.rejects(available.client.available(abort.signal), SocialSessionChanged);
    assert.equal(calls, 0);
});

test("safe error messages never reflect backend text", () => {
    assert.match(socialError(failure(429)), /Action limit/);
    assert.match(socialError(failure(409)), /handle/);
    assert.match(socialError(failure(404)), /no longer available/);
    assert.ok(!socialError(failure(500)).includes("sensitive"));
});
