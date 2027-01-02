import { isAuthPayload } from "./contracts.ts";
import type { AuthPayload, Registration, User } from "./contracts.ts";
import { HttpError } from "./transport.ts";
import type { RequestOptions, SessionTransport } from "./transport.ts";

export type SessionState =
    | { phase: "restoring" | "signedOut" | "restoreError" | "clearing" | "storageError" }
    | { phase: "signedIn"; user: User };

export interface RefreshStorage {
    read(): Promise<string | null>;
    write(refreshToken: string): Promise<void>;
    remove(): Promise<void>;
}

export class SessionChangedError extends Error {
    constructor() { super("The CartWise session has changed."); this.name = "SessionChangedError"; }
}
class InvalidAuthResponseError extends Error {}
export class StorageError extends Error {
    constructor() { super("Secure storage could not be updated."); this.name = "StorageError"; }
}

function invalidRefresh(error: unknown) {
    return error instanceof HttpError && [400, 401, 403].includes(error.status);
}

export function createSessionManager(storage: RefreshStorage, transport: SessionTransport) {
    let state: SessionState = { phase: "restoring" };
    let generation = 0;
    let active: AuthPayload | null = null;
    let queue: Promise<unknown> = Promise.resolve();
    let restoreInFlight: Promise<void> | null = null;
    let pending: { generation: number; promise: Promise<string> } | null = null;
    const listeners = new Set<() => void>();
    const getSnapshot = () => state;
    const subscribe = (listener: () => void) => {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    };
    function update(next: SessionState) {
        state = next;
        listeners.forEach(listener => listener());
    }
    function serial<T>(operation: () => Promise<T>): Promise<T> {
        const next = queue.then(operation);
        queue = next.then(() => undefined, () => undefined);
        return next;
    }
    async function revoke(token?: string | null) {
        if (!token) return;
        try { await transport.revoke(token); } catch { /* offline logout is local first */ }
    }
    function requireGeneration(epoch: number) {
        if (generation !== epoch) throw new SessionChangedError();
    }
    async function save(data: unknown, epoch: number, expectedUserId?: number) {
        if (!isAuthPayload(data)) throw new InvalidAuthResponseError("Invalid authentication response.");
        if (epoch !== generation || (expectedUserId !== undefined && data.user.id !== expectedUserId)) {
            void revoke(data.refreshToken);
            throw new SessionChangedError();
        }
        try {
            await serial(async () => {
                requireGeneration(epoch);
                await storage.write(data.refreshToken);
            });
            requireGeneration(epoch);
        } catch (error) {
            void revoke(data.refreshToken);
            if (epoch === generation) {
                generation++;
                active = null;
                update({ phase: "storageError" });
                throw new StorageError();
            }
            throw error;
        }
        active = data;
        update({ phase: "signedIn", user: data.user });
        return data.accessToken;
    }
    async function signOut() {
        const epoch = ++generation;
        const knownToken = active?.refreshToken;
        active = null;
        update({ phase: "clearing" });
        let storedToken: string | null = null;
        try {
            await serial(async () => {
                // The in-memory token can already have been rotated. Revoke the
                // persisted token too if it differs; never restore the old account.
                try { storedToken = await storage.read(); } catch { /* still remove */ }
                await storage.remove();
            });
            if (generation === epoch) update({ phase: "signedOut" });
        } catch {
            if (generation === epoch) update({ phase: "storageError" });
        } finally {
            void revoke(knownToken);
            if (storedToken && storedToken !== knownToken) void revoke(storedToken);
        }
    }
    async function restoreWork() {
        if (active || state.phase === "clearing" || state.phase === "storageError") return;
        const epoch = ++generation;
        update({ phase: "restoring" });
        try {
            const token = await serial(() => storage.read());
            requireGeneration(epoch);
            if (!token) { update({ phase: "signedOut" }); return; }
            await save(await transport.refresh(token), epoch);
        } catch (error) {
            if (epoch !== generation) return;
            if (invalidRefresh(error) || error instanceof InvalidAuthResponseError) await signOut();
            else update({ phase: "restoreError" }); // keep credential on outage
        }
    }
    function restore(): Promise<void> {
        if (restoreInFlight) return restoreInFlight;
        restoreInFlight = restoreWork().finally(() => { restoreInFlight = null; });
        return restoreInFlight;
    }
    async function signIn(email: string, password: string) {
        if (state.phase !== "signedOut") throw new SessionChangedError();
        const epoch = ++generation;
        // A stale login success is revoked by save.
        await save(await transport.login(email, password), epoch);
    }
    async function register(data: Registration) {
        if (state.phase !== "signedOut") throw new SessionChangedError();
        return transport.register(data);
    }
    function refresh(epoch: number, rejectedToken: string): Promise<string> {
        requireGeneration(epoch);
        if (!active) throw new SessionChangedError();
        if (active.accessToken !== rejectedToken) return Promise.resolve(active.accessToken);
        if (pending?.generation === epoch) return pending.promise;
        const token = active.refreshToken;
        const userId = active.user.id;
        const promise = (async () => {
            try {
                return await save(await transport.refresh(token), epoch, userId);
            } catch (error) {
                if (generation === epoch && (invalidRefresh(error) || error instanceof SessionChangedError || error instanceof InvalidAuthResponseError)) await signOut();
                throw error;
            } finally {
                if (pending?.generation === epoch) pending = null;
            }
        })();
        pending = { generation: epoch, promise };
        return promise;
    }
    function captureSession(): number {
        if (!active) throw new SessionChangedError();
        return generation;
    }
    function assertSession(epoch: number) {
        requireGeneration(epoch);
        if (!active) throw new SessionChangedError();
    }
    async function authorized<T>(send: (token: string) => Promise<T>, epoch = captureSession()): Promise<T> {
        assertSession(epoch);
        if (!active) throw new SessionChangedError();
        const token = active.accessToken;
        try {
            const result = await send(token);
            requireGeneration(epoch);
            return result;
        } catch (error) {
            requireGeneration(epoch);
            if (!(error instanceof HttpError) || error.status !== 401) throw error;
        }
        const renewed = await refresh(epoch, token);
        requireGeneration(epoch);
        try {
            const result = await send(renewed);
            requireGeneration(epoch);
            return result;
        } catch (error) {
            requireGeneration(epoch);
            if (error instanceof HttpError && error.status === 401) await signOut();
            throw error;
        }
    }
    function request<T>(path: string, options?: RequestOptions, epoch?: number) {
        return authorized(token => transport.request<T>(path, token, options), epoch);
    }
    function privateImage(path: string) {
        return authorized(token => transport.privateImage(path, token));
    }
    function uploadPhoto(itemId: number, form: FormData, epoch: number) {
        // The caller captures this lease before opening the camera/picker.
        return authorized(token => transport.uploadPhoto(itemId, form, token), epoch);
    }
    return { getSnapshot, subscribe, restore, signIn, register, signOut, request, privateImage, uploadPhoto, captureSession, assertSession };
}
export type SessionManager = ReturnType<typeof createSessionManager>;
