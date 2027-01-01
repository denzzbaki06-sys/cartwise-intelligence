const uploadedPath = /^\/uploads\/wardrobe\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp))$/;

// Only exact server-generated canonical paths become authenticated API calls.
// Arbitrary links must never be sent to the bearer-authenticated HTTP client.
export function wardrobeImageSource(imageUrl) {
    if (typeof imageUrl !== "string" || imageUrl.length === 0) return null;
    const uploaded = uploadedPath.exec(imageUrl);
    if (uploaded) return { kind: "private", endpoint: "/wardrobe/images/" + uploaded[1] };
    try {
        const url = new URL(imageUrl);
        if (["https:", "http:"].includes(url.protocol)
            && url.hostname && !url.username && !url.password) {
            return { kind: "external", url: imageUrl };
        }
    } catch {
        // Unsupported relative and malformed URLs render the existing placeholder.
    }
    return null;
}
