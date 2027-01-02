import type { SessionManager } from "./session.ts";
import { HttpError, type RequestOptions } from "./transport.ts";

export const socialVersion = "SOCIAL_V1";
export const socialLists = [
    { key: "followers", label: "Followers", path: "/social/me/followers/page" },
    { key: "following", label: "Following", path: "/social/me/following/page" },
    { key: "requests", label: "Requests", path: "/social/me/follow-requests/page" },
    { key: "blocks", label: "Blocked", path: "/social/me/blocks/page" },
    { key: "mutes", label: "Muted", path: "/social/me/mutes" },
] as const;
export type ListKind = typeof socialLists[number]["key"];
export const reportReasons = [
    { value: "SPAM", label: "Spam" },
    { value: "HARASSMENT", label: "Harassment" },
    { value: "IMPERSONATION", label: "Impersonation" },
    { value: "INAPPROPRIATE_PROFILE", label: "Inappropriate profile" },
    { value: "OTHER", label: "Other" },
] as const;
export type Reason = typeof reportReasons[number]["value"];
export type Visibility = "PRIVATE" | "PUBLIC";
export type Relationship = "NONE" | "PENDING" | "FOLLOWING" | "SELF";
export type ProfileInput = { handle: string; displayName: string; bio: string; visibility: Visibility; discoverable: boolean };
export type OwnProfile = ProfileInput & { followers: number; following: number };
export type ProfileView = { handle: string; displayName: string; visibility: Visibility; relationship: Relationship; bio: string | null; followers: number | null; following: number | null };
export type ProfileSummary = { handle: string; displayName: string | null };
export type ProfilePage = { items: ProfileSummary[]; nextAfter: string | null };

const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const hasControl = (v: string) => [...v].some(character => {
    const code = character.codePointAt(0)!;
    return code < 32 || (code >= 127 && code <= 159);
});
const text = (v: unknown, max: number, allowBlank = false): v is string =>
    typeof v === "string" && v.length <= max && (allowBlank || !!v.trim()) && !hasControl(v);
const count = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const visibility = (v: unknown): v is Visibility => v === "PRIVATE" || v === "PUBLIC";
const relationship = (v: unknown): v is Relationship => typeof v === "string" && ["NONE", "PENDING", "FOLLOWING", "SELF"].includes(v);

export function normalizeHandle(v: unknown): string | null {
    return typeof v === "string" && /^[A-Za-z0-9_]{3,24}$/.test(v) ? v.toLowerCase() : null;
}
const validHandle = (v: unknown): v is string => typeof v === "string" && normalizeHandle(v) === v;
export const available = (v: unknown) => record(v) && v.preview === socialVersion;
export const blankProfile = (): ProfileInput => ({ handle: "", displayName: "", bio: "", visibility: "PRIVATE", discoverable: false });
export function profileInput(v: unknown): ProfileInput | null {
    if (!record(v) || typeof v.displayName !== "string" || typeof v.bio !== "string") return null;
    const handle = normalizeHandle(v.handle), displayName = v.displayName.trim(), bio = v.bio.trim();
    return handle && text(displayName, 80) && text(bio, 300, true) && visibility(v.visibility) && typeof v.discoverable === "boolean"
        ? { handle, displayName, bio, visibility: v.visibility, discoverable: v.discoverable } : null;
}
export function parseOwn(v: unknown): OwnProfile | null {
    if (!record(v) || !validHandle(v.handle) || !text(v.displayName, 80) || !text(v.bio, 300, true) ||
        !visibility(v.visibility) || typeof v.discoverable !== "boolean" || !count(v.followers) || !count(v.following)) return null;
    return { handle: v.handle, displayName: v.displayName, bio: v.bio, visibility: v.visibility,
        discoverable: v.discoverable, followers: v.followers, following: v.following };
}
export function parseView(v: unknown): ProfileView | null {
    if (!record(v) || !validHandle(v.handle) || !text(v.displayName, 80) || !visibility(v.visibility)
        || !relationship(v.relationship)) return null;
    const summary = { handle: v.handle, displayName: v.displayName, visibility: v.visibility, relationship: v.relationship };
    if (v.visibility === "PUBLIC" || v.relationship === "SELF" || v.relationship === "FOLLOWING") {
        if (!text(v.bio, 300, true) || !count(v.followers) || !count(v.following)) return null;
        return { ...summary, bio: v.bio, followers: v.followers, following: v.following };
    }
    return v.bio == null && v.followers == null && v.following == null
        ? { ...summary, bio: null, followers: null, following: null } : null;
}
export function parsePage(v: unknown, kind: ListKind): ProfilePage | null {
    if (!socialLists.some(item => item.key === kind) || !record(v) || !Array.isArray(v.items) || v.items.length > 100) return null;
    const seen = new Set<string>(), items: ProfileSummary[] = [];
    for (const row of v.items) {
        if (!record(row) || !validHandle(row.handle) || seen.has(row.handle)) return null;
        const name = text(row.displayName, 80) ? row.displayName : kind === "mutes" && row.displayName == null ? null : undefined;
        if (name === undefined) return null;
        seen.add(row.handle); items.push({ handle: row.handle, displayName: name });
    }
    if (v.nextAfter != null && (!validHandle(v.nextAfter) || items.at(-1)?.handle !== v.nextAfter)) return null;
    return { items, nextAfter: v.nextAfter == null ? null : v.nextAfter };
}
export function appendPage(prior: ProfileSummary[], next: ProfileSummary[]) {
    const items = new Map(prior.map(row => [row.handle, row]));
    next.forEach(row => items.set(row.handle, row));
    return [...items.values()];
}
export function socialError(error: unknown) {
    const status = error instanceof HttpError ? error.status : 0;
    if (status === 400) return "Check the requested details and try again.";
    if (status === 403) return "This action is not available for your account.";
    if (status === 404) return "This profile or relationship is no longer available.";
    if (status === 409) return "That handle is unavailable or cannot be changed.";
    if (status === 429) return "Action limit reached. Try again next UTC hour.";
    return "CartWise could not confirm the request. Refresh and try again.";
}
export const isMissing = (error: unknown) => error instanceof HttpError && error.status === 404;
function invalid(): never { throw new Error("Unverified SOCIAL request or response"); }
function requireValue<T>(v: T | null): T { return v ?? invalid(); }

type SocialTransport = Pick<SessionManager, "request" | "assertSession">;
export function createSocialClient(manager: SocialTransport, epoch: number) {
    async function call(path: string, options?: RequestOptions) {
        manager.assertSession(epoch);
        const result = await manager.request<unknown>(path, options, epoch);
        manager.assertSession(epoch);
        return result;
    }
    const key = (handle: string) => normalizeHandle(handle) ?? invalid();
    const target = (handle: string) => "/social/profiles/" + key(handle);
    async function action(path: string, method: "POST" | "DELETE", body?: unknown) {
        if (await call(path, { method, ...(body !== undefined ? { body } : {}) }) !== undefined) invalid();
    }
    async function checkAvailability() {
        if (!available(await call("/social/availability"))) invalid();
        return true;
    }
    return {
        checkAvailability,
        async own() {
            try { return requireValue(parseOwn(await call("/social/me/profile"))); }
            catch (error) {
                manager.assertSession(epoch);
                if (!isMissing(error)) throw error;
                await checkAvailability();
                return null;
            }
        },
        async save(profile: ProfileInput) {
            return requireValue(parseOwn(await call("/social/me/profile", { method: "PUT", body: requireValue(profileInput(profile)) })));
        },
        async view(handle: string) {
            const view = requireValue(parseView(await call(target(handle))));
            return view.handle === key(handle) ? view : invalid();
        },
        async list(kind: ListKind, after: string | null) {
            const list = socialLists.find(item => item.key === kind);
            if (!list || (after != null && !validHandle(after))) invalid();
            return requireValue(parsePage(await call(list.path, { query: { limit: 25, ...(after ? { after } : {}) } }), kind));
        },
        async follow(handle: string) {
            const data = await call(target(handle) + "/follow", { method: "POST" });
            if (!record(data) || (data.relationship !== "PENDING" && data.relationship !== "FOLLOWING")) invalid();
        },
        unfollow: (handle: string) => action(target(handle) + "/follow", "DELETE"),
        block: (handle: string) => action(target(handle) + "/block", "POST"),
        unblock: (handle: string) => action(target(handle) + "/block", "DELETE"),
        mute: (handle: string) => action(target(handle) + "/mute", "POST"),
        unmute: (handle: string) => action(target(handle) + "/mute", "DELETE"),
        report(handle: string, reason: Reason) {
            if (!reportReasons.some(item => item.value === reason)) invalid();
            return action(target(handle) + "/report", "POST", { reason });
        },
        decideRequest(handle: string, accept: boolean) {
            if (typeof accept !== "boolean") invalid();
            return action("/social/me/follow-requests/" + key(handle) + (accept ? "/accept" : ""), accept ? "POST" : "DELETE");
        },
        removeFollower: (handle: string) => action("/social/me/followers/" + key(handle), "DELETE"),
    };
}
