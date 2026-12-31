// Framework-independent web session coordinator. Token storage can be replaced
// by a platform-specific adapter; this browser implementation retains the
// existing localStorage contract until the dedicated secure-storage migration.
const keys = ["accessToken", "refreshToken", "user"];

export class SessionChangedError extends Error {
    constructor() {
        super("The CartWise session has changed.");
        this.name = "SessionChangedError";
    }
}

function validTokens(data) {
    return typeof data?.accessToken === "string" && data.accessToken.length > 0
        && typeof data?.refreshToken === "string" && data.refreshToken.length > 0;
}

export function createSessionManager({ storage, renew, revoke, onExpired = () => {} }) {
    const readTokens = () => ({
        accessToken: storage.getItem("accessToken"),
        refreshToken: storage.getItem("refreshToken"),
    });
    let tokens = readTokens();
    let generation = 0;
    let inFlight = null;

    function snapshot() {
        const stored = readTokens();
        // An external tab/login may have changed storage. Never replay an old
        // user's request against a different session.
        if (stored.accessToken !== tokens.accessToken || stored.refreshToken !== tokens.refreshToken) {
            tokens = stored;
            generation++;
        }
        return { ...tokens, generation };
    }

    function persist(data, newSession) {
        if (!validTokens(data)) throw new Error("Incomplete authentication response.");
        if (newSession) generation++;
        storage.setItem("accessToken", data.accessToken);
        storage.setItem("refreshToken", data.refreshToken);
        if (data.user) storage.setItem("user", JSON.stringify(data.user));
        else if (newSession) storage.removeItem("user");
        tokens = readTokens();
    }

    function clear() {
        generation++;
        for (const key of keys) storage.removeItem(key);
        tokens = readTokens();
    }

    function expireIfCurrent(request) {
        const current = snapshot();
        if (current.generation !== request.generation
            || current.accessToken !== request.accessToken) return false;
        clear();
        onExpired();
        return true;
    }

    async function safeRevoke(token) {
        if (!token) return;
        try {
            await revoke(token);
        } catch {
            // Local logout must succeed even when offline or already revoked.
            // Server-side revocation in that case is not guaranteed.
        }
    }

    function begin(data) {
        persist(data, true);
    }

    async function end() {
        const current = snapshot();
        clear();
        await safeRevoke(current.refreshToken);
    }

    async function refreshFor(request) {
        const current = snapshot();
        if (request.generation !== current.generation) throw new SessionChangedError();
        if (current.accessToken && current.accessToken !== request.accessToken) {
            return current.accessToken;
        }
        if (!current.refreshToken) {
            expireIfCurrent(current);
            throw new SessionChangedError();
        }
        if (inFlight?.generation === current.generation) return inFlight.promise;

        const operation = { generation: current.generation, promise: null };
        inFlight = operation;
        operation.promise = (async () => {
            try {
                const data = await renew(current.refreshToken);
                if (snapshot().generation !== current.generation) {
                    // A concurrent logout/account switch must not restore the old
                    // session. Revoke the newly rotated token on a best-effort basis.
                    await safeRevoke(data?.refreshToken);
                    throw new SessionChangedError();
                }
                if (!validTokens(data)) {
                    expireIfCurrent(current);
                    throw new Error("Incomplete refresh response.");
                }
                persist(data, false);
                return tokens.accessToken;
            } catch (error) {
                if ([400, 401, 403].includes(error?.response?.status)) {
                    expireIfCurrent(current);
                }
                // Preserve the local session for network/5xx failures; the user
                // can retry rather than being signed out by a transient outage.
                throw error;
            } finally {
                if (inFlight === operation) inFlight = null;
            }
        })();
        return operation.promise;
    }

    return { snapshot, begin, end, refreshFor, expireIfCurrent };
}
