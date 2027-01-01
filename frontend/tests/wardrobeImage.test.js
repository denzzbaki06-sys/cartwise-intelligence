import test from "node:test";
import assert from "node:assert/strict";
import { wardrobeImageSource } from "../src/api/wardrobeImage.js";

const filename = "12345678-1234-1234-1234-123456789abc.png";

test("server-generated paths use the authenticated relative media endpoint", () => {
    assert.deepEqual(wardrobeImageSource("/uploads/wardrobe/" + filename), {
        kind: "private", endpoint: "/wardrobe/images/" + filename,
    });
});

test("external URLs remain direct image sources rather than authenticated requests", () => {
    const url = "https://example.invalid/uploads/wardrobe/" + filename;
    assert.deepEqual(wardrobeImageSource(url), { kind: "external", url });
});
    
test("unsupported and malformed paths never become authenticated media requests", () => {
    for (const value of [null, "", "//example.invalid/img.png", "/uploads/wardrobe/../x.png",
        "/uploads/wardrobe/" + filename + "?token=bad", "/api/wardrobe/images/" + filename,
        "data:image/png;base64,AAAA", "javascript:alert(1)", "https://username:password@example.invalid/i.png"]) {
        assert.equal(wardrobeImageSource(value), null);
    }
});
