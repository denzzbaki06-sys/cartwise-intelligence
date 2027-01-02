import { useEffect, useState } from "react";
import api, { getSessionGeneration } from "../api/axios";
import { createSocialClient } from "../api/social";

// A compiled preview opt-in alone never authorizes the feature.
export const socialPreviewRequested = import.meta.env.VITE_SOCIAL_PREVIEW === "true";
export const makeSocialClient = expectedGeneration => createSocialClient({
    request: config => api.request(config),
    generation: getSessionGeneration,
    expectedGeneration,
});

export default function useSocialPreview() {
    const [status, setStatus] = useState({ phase: socialPreviewRequested ? "checking" : "disabled" });
    useEffect(() => {
        if (!socialPreviewRequested) return;
        let active = true, controller;
        const verify = () => {
            controller?.abort();
            controller = new AbortController();
            const signal = controller.signal;
            const generation = getSessionGeneration();
            setStatus({ phase: "checking" });
            makeSocialClient(generation).available(signal).then(() => {
                if (active && !signal.aborted && generation === getSessionGeneration())
                    setStatus({ phase: "ready", generation });
            }).catch(() => {
                if (active && !signal.aborted) setStatus({ phase: "disabled" });
            });
        };
        const onStorage = event => {
            if (event.key === null || ["accessToken", "refreshToken", "user"].includes(event.key)) verify();
        };
        const onVisibility = () => { if (document.visibilityState === "visible") verify(); };
        verify();
        window.addEventListener("storage", onStorage);
        document.addEventListener("visibilitychange", onVisibility);
        return () => {
            active = false;
            controller?.abort();
            window.removeEventListener("storage", onStorage);
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, []);
    if (status.phase === "ready" && status.generation !== getSessionGeneration()) return { phase: "disabled" };
    return status;
}
