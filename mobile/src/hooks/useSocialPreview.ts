import { useEffect, useState } from "react";
import { AppState } from "react-native";
import type { SessionManager } from "../api/session";
import { createSocialClient } from "../api/social";

const requested = process.env.EXPO_PUBLIC_SOCIAL_PREVIEW === "1" || process.env.EXPO_PUBLIC_INTERNAL_PREVIEW === "1";
export type SocialPreview = { phase: "checking" | "disabled" } | { phase: "ready"; epoch: number };

export function useSocialPreview(manager: SessionManager): SocialPreview {
    const [state, setState] = useState<SocialPreview>({ phase: requested ? "checking" : "disabled" });
    useEffect(() => {
        if (!requested) return;
        let active = true, revision = 0;
        const verify = () => {
            const attempt = ++revision;
            setState({ phase: "checking" });
            try {
                const epoch = manager.captureSession();
                void createSocialClient(manager, epoch).checkAvailability().then(() => {
                    if (active && revision === attempt) {
                        manager.assertSession(epoch);
                        setState({ phase: "ready", epoch });
                    }
                }).catch(() => { if (active && revision === attempt) setState({ phase: "disabled" }); });
            } catch { if (active && revision === attempt) setState({ phase: "disabled" }); }
        };
        const listener = AppState.addEventListener("change", value => {
            if (value === "active") verify();
            else { revision++; setState({ phase: "checking" }); }
        });
        if (AppState.currentState === "active" || AppState.currentState === null) verify();
        return () => { active = false; revision++; listener.remove(); };
    }, [manager]);
    if (state.phase === "ready") {
        try { manager.assertSession(state.epoch); }
        catch { return { phase: "disabled" }; }
    }
    return state;
}
