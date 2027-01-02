// Transport-independent validation and request scope for the opt-in SOCIAL preview.
// No data is cached or persisted; the authenticated server remains authoritative.
export const SOCIAL_PREVIEW_VERSION = "SOCIAL_V1";
export const socialLists = [
    { key: "followers", label: "Followers", path: "/social/me/followers/page" },
    { key: "following", label: "Following", path: "/social/me/following/page" },
    { key: "requests", label: "Requests", path: "/social/me/follow-requests/page" },
    { key: "blocks", label: "Blocked", path: "/social/me/blocks/page" },
    { key: "mutes", label: "Muted", path: "/social/me/mutes" },
];
export const reportReasons = [
    { value: "SPAM", label: "Spam" },
    { value: "HARASSMENT", label: "Harassment" },
    { value: "IMPERSONATION", label: "Impersonation" },
    { value: "INAPPROPRIATE_PROFILE", label: "Inappropriate profile" },
    { value: "OTHER", label: "Other" },
];
const object = v => v && typeof v === "object" && !Array.isArray(v);
const hasControl = value => [...value].some(character => {
    const code = character.codePointAt(0);
    return code < 32 || (code >= 127 && code <= 159);
});
const text = (v, max, allowBlank = false) => typeof v === "string"
    && v.length <= max && (allowBlank || !!v.trim()) && !hasControl(v);
const count = v => Number.isSafeInteger(v) && v >= 0;
const visibility = v => v === "PRIVATE" || v === "PUBLIC";
const relationship = v => ["NONE", "PENDING", "FOLLOWING", "SELF"].includes(v);

export function normalizeHandle(value) {
    if (typeof value !== "string" || !/^[A-Za-z0-9_]{3,24}$/.test(value)) return null;
    return value.toLowerCase();
}
const validHandle = v => typeof v === "string" && normalizeHandle(v) === v;
export function parseAvailability(value) {
    return object(value) && value.preview === SOCIAL_PREVIEW_VERSION;
}
export function parseOwnProfile(value) {
    if (!object(value) || !validHandle(value.handle) || !text(value.displayName, 80)
        || !text(value.bio, 300, true) || !visibility(value.visibility)
        || typeof value.discoverable !== "boolean" || !count(value.followers) || !count(value.following)) return null;
    const { handle, displayName, bio, visibility: mode, discoverable, followers, following } = value;
    return { handle, displayName, bio, visibility: mode, discoverable, followers, following };
}
export function parseProfileView(value) {
    if (!object(value) || !validHandle(value.handle) || !text(value.displayName, 80)
        || !visibility(value.visibility) || !relationship(value.relationship)) return null;
    const canRead = value.visibility === "PUBLIC" || ["SELF", "FOLLOWING"].includes(value.relationship);
    if (canRead ? (!text(value.bio, 300, true) || !count(value.followers) || !count(value.following))
        : (value.bio != null || value.followers != null || value.following != null)) return null;
    return { handle: value.handle, displayName: value.displayName, visibility: value.visibility,
        relationship: value.relationship, bio: value.bio ?? null, followers: value.followers ?? null,
        following: value.following ?? null };
}
export function parseProfilePage(value, kind) {
    if (!socialLists.some(list => list.key === kind) || !object(value)
        || !Array.isArray(value.items) || value.items.length > 100) return null;
    const seen = new Set();
    const items = [];
    for (const row of value.items) {
        if (!object(row) || !validHandle(row.handle) || seen.has(row.handle)
            || !(text(row.displayName, 80) || (kind === "mutes" && row.displayName == null))) return null;
        seen.add(row.handle);
        items.push({ handle: row.handle, displayName: row.displayName ?? null });
    }
    if (value.nextAfter != null && (!validHandle(value.nextAfter)
        || items.at(-1)?.handle !== value.nextAfter)) return null;
    return { items, nextAfter: value.nextAfter ?? null };
}
export const blankProfile = () => ({ handle: "", displayName: "", bio: "", visibility: "PRIVATE", discoverable: false });
export function profileInput(value) {
    if (!object(value) || typeof value.displayName !== "string" || typeof value.bio !== "string") return null;
    const handle = normalizeHandle(value.handle), displayName = value.displayName.trim(), bio = value.bio.trim();
    if (!handle || !text(displayName, 80) || !text(bio, 300, true)
        || !visibility(value.visibility) || typeof value.discoverable !== "boolean") return null;
    return { handle, displayName, bio, visibility: value.visibility, discoverable: value.discoverable };
}
export function appendPage(previous, next) {
    const items = new Map(previous.map(row => [row.handle, row]));
    next.forEach(row => items.set(row.handle, row));
    return [...items.values()];
}
export function socialError(error) {
    const status = error?.response?.status;
    if (status === 400) return "Check the requested details and try again.";
    if (status === 403) return "This action is not available for your account.";
    if (status === 404) return "This profile or relationship is no longer available.";
    if (status === 409) return "That handle is unavailable or cannot be changed.";
    if (status === 429) return "Action limit reached. Try again next UTC hour.";
    return "CartWise could not confirm the request. Refresh and try again.";
}
export class SocialSessionChanged extends Error {}
function invalid() { throw new Error("Unverified SOCIAL response or request"); }
const validated = (value, parser) => parser(value) ?? invalid();

export function createSocialClient({ request, generation, expectedGeneration }) {
    const check = signal => {
        if (signal?.aborted || generation() !== expectedGeneration) throw new SocialSessionChanged();
    };
    async function call(method, url, signal, data, params) {
        check(signal);
        const response = await request({ method, url, data, params, signal, timeout: 15000,
            // Existing Axios interceptor rejects a changed session before dispatch/retry.
            _cartwiseRetryGeneration: expectedGeneration });
        check(signal);
        return response;
    }
    const target = handle => {
        const key = normalizeHandle(handle);
        return key ? "/social/profiles/" + encodeURIComponent(key) : invalid();
    };
    async function noContent(method, path, signal, data) {
        const response = await call(method, path, signal, data);
        if (response.status !== 204) invalid();
    }
    async function available(signal) {
        const response = await call("GET", "/social/availability", signal);
        if (response.status !== 200 || !parseAvailability(response.data)) invalid();
        return true;
    }
    return {
        available,
        async own(signal) {
            try {
                const response = await call("GET", "/social/me/profile", signal);
                return validated(response.data, parseOwnProfile);
            } catch (error) {
                check(signal);
                if (error?.response?.status !== 404) throw error;
                // Distinguish a missing profile from a disabled or missing API.
                await available(signal);
                return null;
            }
        },
        async save(input, signal) {
            const body = profileInput(input);
            if (!body) invalid();
            return validated((await call("PUT", "/social/me/profile", signal, body)).data, parseOwnProfile);
        },
        async view(handle, signal) {
            const result = validated((await call("GET", target(handle), signal)).data, parseProfileView);
            if (result.handle !== normalizeHandle(handle)) invalid();
            return result;
        },
        async list(kind, after, signal) {
            const list = socialLists.find(item => item.key === kind);
            if (!list || (after != null && !validHandle(after))) invalid();
            const response = await call("GET", list.path, signal, undefined, { limit: 25, ...(after ? { after } : {}) });
            return validated(response.data, value => parseProfilePage(value, kind));
        },
        async follow(handle, signal) {
            const { data } = await call("POST", target(handle) + "/follow", signal);
            if (!object(data) || !["PENDING", "FOLLOWING"].includes(data.relationship)) invalid();
        },
        unfollow: (handle, signal) => noContent("DELETE", target(handle) + "/follow", signal),
        block: (handle, signal) => noContent("POST", target(handle) + "/block", signal),
        unblock: (handle, signal) => noContent("DELETE", target(handle) + "/block", signal),
        mute: (handle, signal) => noContent("POST", target(handle) + "/mute", signal),
        unmute: (handle, signal) => noContent("DELETE", target(handle) + "/mute", signal),
        report(handle, reason, signal) {
            if (!reportReasons.some(item => item.value === reason)) invalid();
            return noContent("POST", target(handle) + "/report", signal, { reason });
        },
        decideRequest(handle, accept, signal) {
            const key = normalizeHandle(handle);
            if (!key || typeof accept !== "boolean") invalid();
            return noContent(accept ? "POST" : "DELETE",
                "/social/me/follow-requests/" + encodeURIComponent(key) + (accept ? "/accept" : ""), signal);
        },
        removeFollower(handle, signal) {
            const key = normalizeHandle(handle);
            if (!key) invalid();
            return noContent("DELETE", "/social/me/followers/" + encodeURIComponent(key), signal);
        },
    };
}
