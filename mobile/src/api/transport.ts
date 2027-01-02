import type { AuthPayload, Registration, User, WardrobeItem } from "./contracts.ts";
import { isPrivateMediaEndpoint, readPrivateImage, uploadImagePath } from "./media.ts";

export class HttpError extends Error {
    readonly status: number;
    constructor(status: number) {
        super("The server could not complete this request.");
        this.status = status;
        this.name = "HttpError";
    }
}

export class ConfigurationError extends Error {
    constructor() {
        super("Configure a valid CartWise API URL. Release builds require HTTPS.");
        this.name = "ConfigurationError";
    }
}

const localHost = (host: string) => {
    if (["localhost", "127.0.0.1", "[::1]"].includes(host)) return true;
    const parts = host.split(".").map(Number);
    if (parts.length !== 4 || parts.some(p => !Number.isInteger(p) || p < 0 || p > 255)) return false;
    return parts[0] === 10 || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31)
        || (parts[0] === 192 && parts[1] === 168);
};

export function resolveApiBase(configured: string | undefined, development: boolean, platform: string): string {
    const value = configured?.trim() || (development
        ? (platform === "android" ? "http://10.0.2.2:8080/api" : "http://localhost:8080/api")
        : "");
    try {
        const url = new URL(value);
        if (url.username || url.password || url.search || url.hash || !url.hostname
            || !/^\/api\/?$/.test(url.pathname)
            || !(url.protocol === "https:" || (development && url.protocol === "http:" && localHost(url.hostname)))) {
            throw new ConfigurationError();
        }
        return url.origin + "/api";
    } catch {
        throw new ConfigurationError();
    }
}

export type RequestOptions = { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown;
    query?: Readonly<Record<string, string | number>> };
export interface SessionTransport {
    login(email: string, password: string): Promise<AuthPayload>;
    register(data: Registration): Promise<User>;
    refresh(refreshToken: string): Promise<AuthPayload>;
    revoke(refreshToken: string): Promise<void>;
    request<T>(path: string, token: string, options?: RequestOptions): Promise<T>;
    privateImage(path: string, token: string): Promise<string>;
    uploadPhoto(itemId: number, form: FormData, token: string): Promise<WardrobeItem>;
}

// All authenticated routes are app-relative API paths, never arbitrary URLs.
export function apiPath(path: string): string {
    if (!/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(path)) throw new ConfigurationError();
    return path;
}

/** Raw path remains strict. Query values are appended as separately encoded data,
 * never as a caller-supplied URL or a path escape. */
export function requestPath(path: string, options: RequestOptions = {}): string {
    const safe = apiPath(path);
    if (!options.query) return safe;
    if (options.method && options.method !== "GET") throw new ConfigurationError();
    const entries = Object.entries(options.query);
    if (entries.length > 10) throw new ConfigurationError();
    const query = entries.map(([key, value]) => {
        if (!/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(key) ||
            !(typeof value === "string" ? value.length <= 256 : typeof value === "number" && Number.isSafeInteger(value)))
            throw new ConfigurationError();
        return encodeURIComponent(key) + "=" + encodeURIComponent(String(value));
    }).join("&");
    return query ? safe + "?" + query : safe;
}

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export function createTransport(base: string, fetcher: Fetcher = fetch): SessionTransport {
    async function withResponse<T>(path: string, init: RequestInit, token: string | undefined, consume: (response: Response) => Promise<T>): Promise<T> {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 25000);
        try {
            const response = await fetcher(base + path, {
                ...init,
                headers: { ...init.headers, ...(token ? { Authorization: "Bearer " + token } : {}) },
                signal: controller.signal,
                credentials: "omit",
                redirect: "error",
            });
            if (response.redirected) throw new Error("Unexpected API redirect.");
            if (!response.ok) throw new HttpError(response.status);
            return await consume(response);
        } catch (error) {
            controller.abort();
            throw error;
        } finally { clearTimeout(timer); }
    }
    async function json<T>(path: string, options: RequestOptions = {}, token?: string): Promise<T> {
        return withResponse(requestPath(path, options), {
            method: options.method ?? "GET",
            headers: {
                Accept: "application/json",
                ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
            },
            body: options.body === undefined ? undefined : JSON.stringify(options.body),
        }, token, async response => response.status === 204 ? undefined as T : await response.json() as T);
    }
    return {
        login: (email, password) => json("/auth/login", { method: "POST", body: { email, password } }),
        register: data => json("/auth/register", { method: "POST", body: data }),
        refresh: refreshToken => json("/auth/refresh", { method: "POST", body: { refreshToken } }),
        revoke: refreshToken => json("/auth/logout", { method: "POST", body: { refreshToken } }),
        request: (path, token, options) => json(path, options, token),
        privateImage: (path, token) => {
            if (!isPrivateMediaEndpoint(path)) return Promise.reject(new ConfigurationError());
            return withResponse(path, { method: "GET", headers: { Accept: "image/jpeg,image/png,image/webp,application/json" } }, token, readPrivateImage);
        },
        uploadPhoto: (id, form, token) => withResponse(uploadImagePath(id), {
            method: "POST", headers: { Accept: "application/json" }, body: form,
            // Fetch sets the multipart Content-Type boundary itself.
        }, token, async response => await response.json() as WardrobeItem),
    };
}
