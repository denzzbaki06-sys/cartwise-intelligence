import axios from "axios";
import { createSessionManager, SessionChangedError } from "./session.js";

const API_BASE_URL =
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    (import.meta.env.DEV ? "http://localhost:8080/api" : "/api");

export const backendOrigin = API_BASE_URL.startsWith("/")
    ? ""
    : API_BASE_URL.replace(/\/api\/?$/, "");

const commonOptions = {
    baseURL: API_BASE_URL,
    headers: { "Content-Type": "application/json" },
};

// Use a separate transport so refresh/logout never enter the retry interceptor.
const authTransport = axios.create({ ...commonOptions, timeout: 15000 });
const api = axios.create(commonOptions);

const session = createSessionManager({
    storage: window.localStorage,
    renew: async (refreshToken) => (await authTransport.post("/auth/refresh", { refreshToken })).data,
    revoke: (refreshToken) => authTransport.post("/auth/logout", { refreshToken }),
    onExpired: () => {
        if (!["/login", "/register"].includes(window.location.pathname)) {
            window.location.replace("/login");
        }
    },
});

export const beginSession = session.begin;
export const endSession = session.end;
// A non-secret lease for discarding late account-scoped responses.
export const getSessionGeneration = () => session.snapshot().generation;

const isAuthRequest = (url = "") => /^\/?auth(?:\/|$)/.test(url);

api.interceptors.request.use((config) => {
    if (isAuthRequest(config.url)) return config;
    const current = session.snapshot();
    if (config._cartwiseRetryGeneration !== undefined
        && config._cartwiseRetryGeneration !== current.generation) {
        throw new SessionChangedError();
    }
    config._cartwiseRequestSession = {
        generation: current.generation,
        accessToken: current.accessToken,
    };
    if (current.accessToken) {
        config.headers.Authorization = `Bearer ${current.accessToken}`;
    } else {
        delete config.headers.Authorization;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const config = error.config;
        if (error.response?.status !== 401 || !config || isAuthRequest(config.url)
            || !config._cartwiseRequestSession) throw error;

        const request = config._cartwiseRequestSession;
        if (config._cartwiseRetried) {
            session.expireIfCurrent(request);
            throw error;
        }
        await session.refreshFor(request);
        return api.request({
            ...config,
            _cartwiseRetried: true,
            _cartwiseRetryGeneration: request.generation,
        });
    },
);

export default api;
