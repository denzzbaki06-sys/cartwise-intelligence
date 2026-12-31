import test from "node:test";
import assert from "node:assert/strict";
import { createSessionManager, SessionChangedError } from "../src/api/session.js";

const pair = (suffix) => ({ accessToken: "access-" + suffix, refreshToken: "refresh-" + suffix, user: { firstName: "Test" } });
const rejectStatus = (status) => Object.assign(new Error("request failed"), { response: { status } });

function fixture(options = {}) {
    const values = new Map();
    const storage = {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
        removeItem: (key) => values.delete(key),
    };
    let expirations = 0;
    const revoked = [];
    const session = createSessionManager({
        storage,
        renew: async () => pair("new"),
        revoke: async (token) => { revoked.push(token); },
        onExpired: () => { expirations++; },
        ...options,
    });
    session.begin(pair("old"));
    return { session, storage, revoked, expirations: () => expirations };
}

test("concurrent 401s share one refresh and a late 401 reuses the new access token", async () => {
    let calls = 0;
    const { session, storage } = fixture({ renew: async () => { calls++; return pair("new"); } });
    const old = session.snapshot();
    assert.deepEqual(await Promise.all([session.refreshFor(old), session.refreshFor(old)]), ["access-new", "access-new"]);
    assert.equal(await session.refreshFor(old), "access-new");
    assert.equal(calls, 1);
    assert.equal(storage.getItem("refreshToken"), "refresh-new");
});

test("invalid refresh clears session and notifies once", async () => {
    const { session, storage, expirations } = fixture({ renew: async () => { throw rejectStatus(401); } });
    const old = session.snapshot();
    const results = await Promise.allSettled([session.refreshFor(old), session.refreshFor(old)]);
    assert.ok(results.every((r) => r.status === "rejected"));
    assert.equal(expirations(), 1);
    assert.equal(storage.getItem("accessToken"), null);
    assert.equal(storage.getItem("refreshToken"), null);
    assert.equal(storage.getItem("user"), null);
});

test("network and server failures preserve the session for retry", async () => {
    let fail = true;
    const { session, expirations } = fixture({ renew: async () => {
        if (fail) throw rejectStatus(503);
        return pair("new");
    } });
    const old = session.snapshot();
    await assert.rejects(session.refreshFor(old));
    assert.equal(expirations(), 0);
    assert.equal(session.snapshot().accessToken, "access-old");
    fail = false;
    assert.equal(await session.refreshFor(old), "access-new");
});

test("logout clears locally and revokes the current refresh token", async () => {
    const { session, storage, revoked } = fixture();
    const logout = session.end();
    assert.equal(storage.getItem("accessToken"), null);
    await logout;
    assert.deepEqual(revoked, ["refresh-old"]);
});

test("logout while rotating cannot restore the old session", async () => {
    let finish;
    const { session, storage, revoked } = fixture({ renew: () => new Promise((resolve) => { finish = resolve; }) });
    const refresh = session.refreshFor(session.snapshot());
    const rejected = assert.rejects(refresh, SessionChangedError);
    await session.end();
    finish(pair("rotated"));
    await rejected;
    assert.equal(storage.getItem("accessToken"), null);
    assert.deepEqual(revoked, ["refresh-old", "refresh-rotated"]);
});

test("a new login or another tab invalidates older requests", async () => {
    const { session, storage } = fixture();
    const previous = session.snapshot();
    session.begin(pair("other"));
    await assert.rejects(session.refreshFor(previous), SessionChangedError);
    const current = session.snapshot();
    storage.setItem("accessToken", "access-external");
    storage.setItem("refreshToken", "refresh-external");
    await assert.rejects(session.refreshFor(current), SessionChangedError);
    assert.equal(session.snapshot().accessToken, "access-external");
});

test("a second 401 expires only the matching current session", async () => {
    const { session, expirations } = fixture();
    const old = session.snapshot();
    await session.refreshFor(old);
    assert.equal(session.expireIfCurrent(old), false);
    assert.equal(session.expireIfCurrent(session.snapshot()), true);
    assert.equal(expirations(), 1);
});

test("offline logout clears locally even if revocation fails", async () => {
    const { session, storage } = fixture({ revoke: async () => { throw new Error("offline"); } });
    await session.end();
    assert.equal(storage.getItem("refreshToken"), null);
});

test("invalid refresh payload expires safely and invalid login does not replace a session", async () => {
    const { session, expirations } = fixture({ renew: async () => ({ accessToken: "missing-refresh" }) });
    assert.throws(() => session.begin({ accessToken: "invalid" }));
    assert.equal(session.snapshot().accessToken, "access-old");
    await assert.rejects(session.refreshFor(session.snapshot()));
    assert.equal(expirations(), 1);
    assert.equal(session.snapshot().accessToken, null);
});
