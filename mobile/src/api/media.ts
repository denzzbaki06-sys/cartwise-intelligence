export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const filename = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(?:jpg|png|webp)";
const legacy = new RegExp("^/uploads/wardrobe/(" + filename + ")$");
const endpoint = new RegExp("^/wardrobe/images/" + filename + "$");

export function privateMediaPath(value: string | null | undefined): string | null {
    if (!value) return null;
    const match = legacy.exec(value);
    return match && match[0] === value ? "/wardrobe/images/" + match[1] : null;
}
export function isPrivateMediaEndpoint(path: string): boolean {
    return endpoint.exec(path)?.[0] === path;
}
export function uploadImagePath(itemId: number): string {
    if (!Number.isSafeInteger(itemId) || itemId < 1) throw new Error("Invalid wardrobe item.");
    return "/wardrobe/" + itemId + "/image";
}

const magic = (bytes: Uint8Array, expected: number[], offset = 0) =>
    bytes.length >= offset + expected.length && expected.every((value, i) => bytes[offset + i] === value);
export function imageMatchesType(bytes: Uint8Array, type: string): boolean {
    if (type === "image/jpeg") return magic(bytes, [255, 216, 255]);
    if (type === "image/png") return magic(bytes, [137, 80, 78, 71, 13, 10, 26, 10]);
    if (type === "image/webp") return magic(bytes, [82, 73, 70, 70]) && magic(bytes, [87, 69, 66, 80], 8);
    return false;
}

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function base64(bytes: Uint8Array): string {
    const chunks: string[] = [];
    let chunk = "";
    for (let i = 0; i < bytes.length; i += 3) {
        const a = bytes[i], b = bytes[i + 1] ?? 0, c = bytes[i + 2] ?? 0;
        chunk += alphabet[a >> 2] + alphabet[((a & 3) << 4) | (b >> 4)]
            + (i + 1 < bytes.length ? alphabet[((b & 15) << 2) | (c >> 6)] : "=")
            + (i + 2 < bytes.length ? alphabet[c & 63] : "=");
        if (chunk.length >= 16384) { chunks.push(chunk); chunk = ""; }
    }
    return chunks.join("") + chunk;
}

// Private downloads never use an external image URL or application disk cache.
// Stream with a hard byte limit rather than trusting Content-Length alone.
export async function readPrivateImage(response: Response): Promise<string> {
    const type = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() ?? "";
    const announced = response.headers.get("Content-Length");
    if (!["image/jpeg", "image/png", "image/webp"].includes(type)
        || (announced !== null && (!/^\d+$/.test(announced) || Number(announced) > MAX_IMAGE_BYTES))
        || !response.body) throw new Error("Invalid private photo response.");
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let count = 0;
    try {
        for (;;) {
            const next = await reader.read();
            if (next.done) break;
            count += next.value.byteLength;
            if (count > MAX_IMAGE_BYTES) throw new Error("Photo exceeds the 5 MB limit.");
            chunks.push(next.value);
        }
    } catch (error) {
        void reader.cancel().catch(() => {});
        throw error;
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(count);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    if (!imageMatchesType(bytes, type)) throw new Error("Invalid private photo contents.");
    return "data:" + type + ";base64," + base64(bytes);
}

// Only delete explicitly selected SDK-generated cache files, never a gallery
// source, shared file, content URI, or arbitrary cache directory.
export function isOwnedPhotoCacheUri(uri: string, cacheRoot: string, source: "picker" | "manipulator"): boolean {
    const prefix = cacheRoot.replace(/\/+$/, "") + "/";
    if (!prefix.startsWith("file://") || !uri.startsWith(prefix)) return false;
    const uuid = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
    const path = uri.slice(prefix.length);
    return source === "manipulator"
        ? new RegExp("^ImageManipulator/" + uuid + "\\.(?:jpg|jpeg)$", "i").test(path)
        : new RegExp("^(?:ImagePicker/)?" + uuid + "\\.(?:jpg|jpeg|png|webp|heic|heif|gif|bmp)$", "i").test(path);
}
