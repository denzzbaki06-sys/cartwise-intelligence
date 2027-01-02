import { test } from "node:test";
import assert from "node:assert/strict";
import { createSessionManager, SessionChangedError, StorageError, type RefreshStorage } from "../src/api/session.ts";
import { HttpError, type SessionTransport } from "../src/api/transport.ts";
import type { AuthPayload, User } from "../src/api/contracts.ts";

const user: User = { id: 1, firstName: "Synthetic", lastName: "Tester", email: "synthetic@example.invalid", role: "CUSTOMER" };
const credentials = (version: number, account = user): AuthPayload => ({
    accessToken: "synthetic-access-" + version, refreshToken: "synthetic-refresh-" + version, tokenType: "Bearer", user: account,
});
const deferred = <T>() => {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(done => { resolve = done; });
    return { promise, resolve };
};
const tick = () => new Promise<void>(resolve => setImmediate(resolve));
function fixture(initial: string | null = null, overrides: Partial<SessionTransport> = {}) {
    let stored = initial;
    const revoked: string[] = [];
    const persisted: string[] = [];
    const storage: RefreshStorage = {
        read: async () => stored,
        write: async value => { stored = value; persisted.push(value); },
        remove: async () => { stored = null; },
    };
    const transport: SessionTransport = {
        login: async () => credentials(1),
        refresh: async () => credentials(2),
        register: async () => user,
        revoke: async token => { revoked.push(token); },
        request: async <T>() => ({ ok: true }) as T,
        privateImage: async () => "data:image/png;base64,synthetic",
        uploadPhoto: async () => { throw new Error("Unexpected upload"); },
        ...overrides,
    };
    return { manager: createSessionManager(storage, transport), storage, transport, persisted, revoked, stored: () => stored };
}
async function signIn(f: ReturnType<typeof fixture>) {
    await f.manager.restore();
    assert.equal(f.manager.getSnapshot().phase, "signedOut");
    await f.manager.signIn(user.email, "synthetic-password");
}

test("login stores only the refresh credential, and logout removes and revokes it", async () => {
    const f = fixture();
    await signIn(f);
    assert.deepEqual(f.persisted, ["synthetic-refresh-1"]);
    assert.deepEqual(f.manager.getSnapshot(), { phase: "signedIn", user });
    await f.manager.signOut();
    assert.equal(f.stored(), null);
    assert.deepEqual(f.revoked, ["synthetic-refresh-1"]);
    assert.equal(f.manager.getSnapshot().phase, "signedOut");
});

test("concurrent startup restores the saved session only once and persists its rotation", async () => {
    const gate = deferred<AuthPayload>();
    let calls = 0;
    const f = fixture("synthetic-refresh-1", { refresh: async token => { calls++; assert.equal(token, "synthetic-refresh-1"); return gate.promise; } });
    const a = f.manager.restore();
    const b = f.manager.restore();
    await tick();
    assert.equal(calls, 1);
    gate.resolve(credentials(2));
    await Promise.all([a, b]);
    assert.equal(f.stored(), "synthetic-refresh-2");
    assert.equal(f.manager.getSnapshot().phase, "signedIn");
});

test("transient restoration failure keeps the credential and can retry", async () => {
    let first = true;
    const f = fixture("synthetic-refresh-1", { refresh: async () => {
        if (first) { first = false; throw new HttpError(503); }
        return credentials(2);
    } });
    await f.manager.restore();
    assert.equal(f.manager.getSnapshot().phase, "restoreError");
    assert.equal(f.stored(), "synthetic-refresh-1");
    await f.manager.restore();
    assert.equal(f.manager.getSnapshot().phase, "signedIn");
});

test("invalid saved credential is cleared without unlocking private data", async () => {
    const f = fixture("synthetic-invalid-refresh", { refresh: async () => { throw new HttpError(401); } });
    await f.manager.restore();
    assert.equal(f.stored(), null);
    assert.equal(f.manager.getSnapshot().phase, "signedOut");
    await assert.rejects(f.manager.request("/dashboard"), SessionChangedError);
});

test("simultaneous protected 401s share one refresh and retry each request once", async () => {
    const gate = deferred<AuthPayload>();
    let refreshes = 0;
    let requests = 0;
    const f = fixture(null, {
        refresh: async () => { refreshes++; return gate.promise; },
        request: async <T>(_path: string, token: string) => {
            requests++;
            if (token === "synthetic-access-1") throw new HttpError(401);
            return { ok: true } as T;
        },
    });
    await signIn(f);
    const first = f.manager.request("/dashboard");
    const second = f.manager.request("/wardrobe");
    await tick();
    assert.equal(refreshes, 1);
    gate.resolve(credentials(2));
    assert.deepEqual(await Promise.all([first, second]), [{ ok: true }, { ok: true }]);
    assert.equal(requests, 4);
    assert.equal(f.stored(), "synthetic-refresh-2");
});

test("transient refresh failure leaves the current session available for retry", async () => {
    const f = fixture(null, { refresh: async () => { throw new HttpError(503); }, request: async () => { throw new HttpError(401); } });
    await signIn(f);
    await assert.rejects(f.manager.request("/dashboard"), HttpError);
    assert.equal(f.manager.getSnapshot().phase, "signedIn");
    assert.equal(f.stored(), "synthetic-refresh-1");
});

test("second protected 401 expires session rather than creating a refresh loop", async () => {
    let refreshes = 0;
    const f = fixture(null, { refresh: async () => { refreshes++; return credentials(2); }, request: async () => { throw new HttpError(401); } });
    await signIn(f);
    await assert.rejects(f.manager.request("/dashboard"), HttpError);
    assert.equal(refreshes, 1);
    assert.equal(f.manager.getSnapshot().phase, "signedOut");
    assert.equal(f.stored(), null);
});

test("logout while refresh is pending revokes late token and prevents session resurrection", async () => {
    const gate = deferred<AuthPayload>();
    const f = fixture(null, { refresh: async () => gate.promise, request: async () => { throw new HttpError(401); } });
    await signIn(f);
    const pending = f.manager.request("/dashboard");
    const rejection = assert.rejects(pending, SessionChangedError);
    await tick();
    await f.manager.signOut();
    gate.resolve(credentials(2));
    await rejection;
    await tick();
    assert.equal(f.manager.getSnapshot().phase, "signedOut");
    assert.equal(f.stored(), null);
    assert.deepEqual(f.persisted, ["synthetic-refresh-1"]);
    assert.ok(f.revoked.includes("synthetic-refresh-2"));
});

test("old user's in-flight API result is rejected after logout", async () => {
    const gate = deferred<{ privateData: string }>();
    const f = fixture(null, { request: async <T>() => await gate.promise as T });
    await signIn(f);
    const request = f.manager.request("/wardrobe");
    const rejection = assert.rejects(request, SessionChangedError);
    await f.manager.signOut();
    gate.resolve({ privateData: "synthetic-data" });
    await rejection;
});

test("storage write failure blocks access rather than keeping a non-persisted session", async () => {
    const f = fixture();
    f.storage.write = async () => { throw new Error("storage unavailable"); };
    await f.manager.restore();
    await assert.rejects(f.manager.signIn(user.email, "synthetic-password"), StorageError);
    assert.equal(f.manager.getSnapshot().phase, "storageError");
    assert.ok(f.revoked.includes("synthetic-refresh-1"));
    await assert.rejects(f.manager.request("/dashboard"), SessionChangedError);
});

test("storage deletion failure locks the shell until the saved credential can be cleared", async () => {
    const f = fixture();
    await signIn(f);
    const original = f.storage.remove;
    f.storage.remove = async () => { throw new Error("storage unavailable"); };
    await f.manager.signOut();
    assert.equal(f.manager.getSnapshot().phase, "storageError");
    await assert.rejects(f.manager.request("/dashboard"), SessionChangedError);
    f.storage.remove = original;
    await f.manager.signOut();
    assert.equal(f.manager.getSnapshot().phase, "signedOut");
    assert.equal(f.stored(), null);
});

test("a refresh for a different account cannot replace the authenticated user", async () => {
    const other = { ...user, id: 2 };
    const f = fixture(null, { request: async () => { throw new HttpError(401); }, refresh: async () => credentials(2, other) });
    await signIn(f);
    await assert.rejects(f.manager.request("/dashboard"), SessionChangedError);
    assert.equal(f.manager.getSnapshot().phase, "signedOut");
    assert.equal(f.stored(), null);
    assert.ok(f.revoked.includes("synthetic-refresh-2"));
});

test("a selected wardrobe photo cannot upload under a later login", async () => {
    let calls = 0;
    const f = fixture(null, { uploadPhoto: async () => { calls++; throw new Error("Unexpected upload"); } });
    await signIn(f);
    const lease = f.manager.captureSession();
    await f.manager.signOut();
    await f.manager.signIn(user.email, "synthetic-password");
    await assert.rejects(f.manager.uploadPhoto(1, new FormData(), lease), SessionChangedError);
    assert.equal(calls, 0);
});

test("an in-flight private photo is discarded after logout", async () => {
    const gate = deferred<string>();
    const f = fixture(null, { privateImage: async () => gate.promise });
    await signIn(f);
    const pending = f.manager.privateImage("/wardrobe/images/synthetic");
    const rejected = assert.rejects(pending, SessionChangedError);
    await f.manager.signOut();
    gate.resolve("data:image/png;base64,synthetic");
    await rejected;
});

test("private photo retrieval uses the shared refresh path, and retries only for 401", async () => {
    let refreshes = 0;
    const f = fixture(null, {
        refresh: async () => { refreshes++; return credentials(2); },
        privateImage: async (_, token) => {
            if (token === credentials(1).accessToken) throw new HttpError(401);
            return "data:image/png;base64,synthetic";
        },
    });
    await signIn(f);
    await Promise.all([f.manager.privateImage("/a"), f.manager.privateImage("/b")]);
    assert.equal(refreshes, 1);
});

test("upload with an uncertain network outcome is not repeated automatically", async () => {
    let calls = 0;
    const f = fixture(null, { uploadPhoto: async () => { calls++; throw new Error("network failure"); } });
    await signIn(f);
    await assert.rejects(f.manager.uploadPhoto(1, new FormData(), f.manager.captureSession()), /network failure/);
    assert.equal(calls, 1);
});

test("a captured request epoch cannot dispatch under a later session", async () => {
    let requests = 0;
    const f = fixture(null, { request: async <T>() => { requests++; return { ok: true } as T; } });
    await signIn(f);
    const epoch = f.manager.captureSession();
    await f.manager.signOut();
    await signIn(f);
    await assert.rejects(f.manager.request("/social/availability", undefined, epoch), SessionChangedError);
    assert.equal(requests, 0);
    assert.deepEqual(await f.manager.request("/social/availability"), { ok: true });
    assert.equal(requests, 1);
});
