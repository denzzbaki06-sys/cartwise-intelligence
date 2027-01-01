import { test } from "node:test";
import assert from "node:assert/strict";
import { apiPath, createTransport, HttpError, resolveApiBase } from "../src/api/transport.ts";
import { isAuthPayload } from "../src/api/contracts.ts";

test("release builds require an exact HTTPS API prefix; emulator defaults remain local", () => {
    assert.equal(resolveApiBase(undefined, true, "android"), "http://10.0.2.2:8080/api");
    assert.equal(resolveApiBase(undefined, true, "ios"), "http://localhost:8080/api");
    assert.equal(resolveApiBase("http://192.168.1.5:8080/api/", true, "android"), "http://192.168.1.5:8080/api");
    assert.equal(resolveApiBase("https://cartwise.example.invalid/api/", false, "ios"), "https://cartwise.example.invalid/api");
    for (const base of [undefined, "", "http://localhost:8080/api", "http://example.invalid/api", "https://a.invalid/", "https://a.invalid/api/other", "https://user:pass@a.invalid/api", "https://a.invalid/api?x=1", "https://a.invalid/api#fragment"]) {
        assert.throws(() => resolveApiBase(base, false, "ios"));
    }
    assert.throws(() => resolveApiBase("http://public.example.invalid/api", true, "ios"));
});

test("protected requests never accept external URLs or path traversal", () => {
    assert.equal(apiPath("/wardrobe/123/wear"), "/wardrobe/123/wear");
    assert.equal(apiPath("/stylist/recommend"), "/stylist/recommend");
    for (const path of ["https://unknown.invalid/data", "//unknown.invalid", "/../auth/login", "/a/../../b", "/%2e%2e", "/foo?token=x", "/foo#fragment", "dashboard"]) {
        assert.throws(() => apiPath(path));
    }
});

test("API transport sends bearer only for protected requests, and rejects redirects", async () => {
    const calls: { url: string; options?: RequestInit }[] = [];
    const fetcher = (async (url: RequestInfo | URL, options?: RequestInit) => {
        calls.push({ url: String(url), options });
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;
    const api = createTransport("https://cartwise.example.invalid/api", fetcher);
    await api.login("synthetic@example.invalid", "synthetic-test");
    await api.refresh("synthetic-refresh");
    await api.revoke("synthetic-refresh");
    await api.request("/dashboard", "synthetic-access");
    assert.equal(calls[0].url, "https://cartwise.example.invalid/api/auth/login");
    for (const call of calls.slice(0, 3)) assert.equal(new Headers(call.options?.headers).get("Authorization"), null);
    assert.equal(calls[3].url, "https://cartwise.example.invalid/api/dashboard");
    assert.equal(new Headers(calls[3].options?.headers).get("Authorization"), "Bearer synthetic-access");
    assert.equal(calls[3].options?.redirect, "error");
});

test("HTTP errors expose status without returning sensitive server error text", async () => {
    const fetcher = (async () => new Response("private diagnostic", { status: 401 })) as typeof fetch;
    const api = createTransport("https://cartwise.example.invalid/api", fetcher);
    await assert.rejects(api.request("/dashboard", "synthetic-token"), (error: unknown) =>
        error instanceof HttpError && error.status === 401 && !error.message.includes("private diagnostic"));
});

test("invalid authentication responses are not accepted", () => {
    const user = { id: 1, firstName: "Synthetic", lastName: "Test", email: "synthetic@example.invalid", role: "CUSTOMER" };
    assert.equal(isAuthPayload({ user, tokenType: "Bearer", refreshToken: "r", accessToken: "a" }), true);
    for (const data of [
        null, {}, { user, tokenType: "Bearer", refreshToken: "", accessToken: "a" },
        { user, tokenType: 3, refreshToken: "r", accessToken: "a" },
        { user: { ...user, role: "UNKNOWN" }, tokenType: "Bearer", refreshToken: "r", accessToken: "a" },
    ]) assert.equal(isAuthPayload(data), false);
});
