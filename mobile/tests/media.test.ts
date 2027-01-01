import { test } from "node:test";
import assert from "node:assert/strict";
import { isOwnedPhotoCacheUri, isPrivateMediaEndpoint, MAX_IMAGE_BYTES, privateMediaPath, readPrivateImage, uploadImagePath } from "../src/api/media.ts";
import { scopedCredentialKey } from "../src/api/credentialScope.ts";
import { createTransport, HttpError } from "../src/api/transport.ts";

const id = "01234567-89ab-cdef-0123-456789abcdef";
const path = "/wardrobe/images/" + id + ".png";
const png = Uint8Array.from([137,80,78,71,13,10,26,10,1,2,3]);
const response = () => new Response(png, { headers: { "Content-Type": "image/png" } });

test("only canonical private wardrobe paths are allowed", () => {
    assert.equal(privateMediaPath("/uploads/wardrobe/" + id + ".png"), path);
    assert.equal(isPrivateMediaEndpoint(path), true);
    for (const value of [null, "", path, "https://example.invalid/uploads/wardrobe/" + id + ".png", "/uploads/wardrobe/../" + id + ".png", "/uploads/wardrobe/" + id + ".png?x=1", "/uploads/wardrobe/" + id + ".png\n", "/uploads/wardrobe/" + id + ".svg"]) {
        assert.equal(privateMediaPath(value), null);
    }
    for (const value of [path + "\n", path + "?t=1", "//evil.invalid" + path, "/wardrobe/images/%2e%2e", path.replace(".png", ".svg")]) assert.equal(isPrivateMediaEndpoint(value), false);
    assert.equal(uploadImagePath(1), "/wardrobe/1/image");
    for (const value of [-1,0,1.2,Infinity,NaN]) assert.throws(() => uploadImagePath(value));
});

test("bounded private image streaming returns a data URI and validates signature", async () => {
    assert.equal(await readPrivateImage(response()), "data:image/png;base64," + Buffer.from(png).toString("base64"));
    await assert.rejects(readPrivateImage(new Response(png, { headers: { "Content-Type": "image/svg+xml" } })));
    await assert.rejects(readPrivateImage(new Response(png, { headers: { "Content-Type": "image/jpeg" } })));
    await assert.rejects(readPrivateImage(new Response(png, { headers: { "Content-Type": "image/png", "Content-Length": String(MAX_IMAGE_BYTES + 1) } })));
    const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(MAX_IMAGE_BYTES)); controller.enqueue(Uint8Array.of(1)); controller.close(); } });
    await assert.rejects(readPrivateImage(new Response(stream, { headers: { "Content-Type": "image/png" } })), /5 MB/);
});

test("cache cleanup permits only SDK generated paths inside the app cache", () => {
    const root = "file:///data/user/0/com.cartwise/cache/";
    assert.equal(isOwnedPhotoCacheUri(root + "ImagePicker/" + id + ".jpg", root, "picker"), true);
    assert.equal(isOwnedPhotoCacheUri(root + "ImageManipulator/" + id.toUpperCase() + ".jpeg", root, "manipulator"), true);
    for (const value of ["content://gallery/" + id, "file:///shared/" + id + ".jpg", root + "../" + id + ".jpg", root + "ImagePicker/../" + id + ".jpg", root + "ImagePicker/" + id + ".jpg?foo=1", root + "other/" + id + ".jpg"]) {
        assert.equal(isOwnedPhotoCacheUri(value, root, "picker"), false);
    }
});

test("secure storage keys isolate refresh credentials by exact normalized API base", () => {
    const a = scopedCredentialKey("https://a.example.invalid/api");
    assert.match(a, /^[a-zA-Z0-9._-]+$/);
    assert.equal(a, scopedCredentialKey("https://a.example.invalid/api"));
    assert.notEqual(a, scopedCredentialKey("https://b.example.invalid/api"));
    assert.notEqual(a, scopedCredentialKey("https://a.example.invalid:8443/api"));
});

test("private image and multipart upload stay on the configured API with bearer auth", async () => {
    const calls: { url: string, init?: RequestInit }[] = [];
    const api = createTransport("https://cartwise.example.invalid/api", async (url, init) => {
        calls.push({ url, init });
        return init?.method === "POST" ? Response.json({ id: 42 }) : response();
    });
    await assert.rejects(api.privateImage("https://evil.invalid" + path, "synthetic"));
    assert.equal(calls.length, 0);
    await api.privateImage(path, "synthetic");
    const form = new FormData();
    form.append("file", new Blob([png], { type: "image/png" }), "sample.png");
    await api.uploadPhoto(42, form, "synthetic");
    assert.equal(calls[0].url, "https://cartwise.example.invalid/api" + path);
    assert.equal(new Headers(calls[0].init?.headers).get("Accept"), "image/jpeg,image/png,image/webp,application/json");
    assert.equal(calls[1].url, "https://cartwise.example.invalid/api/wardrobe/42/image");
    for (const call of calls) {
        assert.equal(new Headers(call.init?.headers).get("Authorization"), "Bearer synthetic");
        assert.equal(call.init?.redirect, "error");
        assert.equal(call.init?.credentials, "omit");
    }
    assert.equal(calls[1].init?.body, form);
    assert.equal(new Headers(calls[1].init?.headers).get("Content-Type"), null);
    const forbidden = createTransport("https://cartwise.example.invalid/api", async () => new Response(null, { status: 404 }));
    await assert.rejects(forbidden.privateImage(path, "synthetic"), error => error instanceof HttpError && error.status === 404);
});
