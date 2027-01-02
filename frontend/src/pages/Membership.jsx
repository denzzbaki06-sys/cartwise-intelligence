import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Crown, Globe, LockKeyhole, RefreshCw, CircleCheck } from "lucide-react";
import api, { getSessionGeneration } from "../api/axios";
import { parseMembership, tiers, tierLabel, featureGroups, featureLabel, canReadWishlist, planCapacityLabel } from "../api/membership";
import "./Membership.css";

const descriptions = {
    WORLD: "Your personal digital living space",
    UNIVERSE: "Digital collections",
    LIVE: "World atmosphere and time",
    DIMENSION: "Augmented reality",
    DISTRICT: "Shared digital places",
    SOCIAL: "Profiles, connections and posts",
    REELS: "Short fashion videos",
    CONNECT: "Private messages",
    BATTLE: "Style competitions",
    STORIES: "Temporary posts",
    TREND: "Explore rising styles",
    CHALLENGE: "Community challenges",
    JOURNAL: "Personal style stories",
    MOODBOARD: "Style inspiration boards",
    WISHLIST: "Your saved fashion pieces",
    CLOSET_TOUR: "Permission-based wardrobe tours",
    FIRST_LOOK: "New fashion discoveries",
};

export default function Membership() {
    const [state, setState] = useState({ phase: "loading" });
    const [revision, setRevision] = useState(0);
    function refresh() {
        setState({ phase: "loading" });
        setRevision(value => value + 1);
    }

    useEffect(() => {
        let current = true;
        const controller = new AbortController();
        const generation = getSessionGeneration();
        api.get("/me/entitlements", { signal: controller.signal, timeout: 15000 }).then(({ data }) => {
            if (!current) return;
            if (getSessionGeneration() !== generation) {
                setState({ phase: "error" });
                return;
            }
            const validated = parseMembership(data);
            setState(validated ? { phase: "ready", data: validated } : { phase: "error" });
        }).catch(() => {
            if (current) setState({ phase: "error" });
        });
        return () => { current = false; controller.abort(); };
    }, [revision]);

    // Avoid displaying a previous account or an old tier after another tab or
    // a return to the application. No entitlement snapshots are persisted.
    useEffect(() => {
        const invalidate = () => {
            setState({ phase: "loading" });
            setRevision(value => value + 1);
        };
        const onStorage = event => {
            if (event.key === null || ["accessToken", "refreshToken", "user"].includes(event.key)) invalidate();
        };
        const onVisibility = () => { if (document.visibilityState === "visible") invalidate(); };
        window.addEventListener("storage", onStorage);
        document.addEventListener("visibilitychange", onVisibility);
        return () => {
            window.removeEventListener("storage", onStorage);
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, []);

    return <section className="cw-membership">
        <header className="cw-member-heading">
            <div><h1>Membership</h1><p>Access, privileges and your CartWise world.</p></div>
            <button type="button" className="cw-member-refresh" onClick={refresh} disabled={state.phase === "loading"}>
                <RefreshCw aria-hidden="true" size={16} /> Refresh
            </button>
        </header>
        {state.phase === "loading" && <div className="cw-member-feedback" role="status">Verifying your membership…</div>}
        {state.phase === "error" && <div className="cw-member-feedback" role="alert">
            <p>Membership information could not be verified. No access is inferred.</p>
            <button type="button" className="cw-member-refresh" onClick={refresh}>Try again</button>
        </div>}
        {state.phase === "ready" && <MembershipContent data={state.data} />}
    </section>;
}
function MembershipContent({ data }) {
    const current = data.planCatalog.find(plan => plan.tier === data.plan);
    return <>
        <div className="cw-member-hero">
            <div className="cw-member-hero-copy">
                <span className="cw-member-chip"><CircleCheck size={15} aria-hidden="true" /> Verified membership</span>
                <h2>{tierLabel(data.plan)}</h2>
                <p>Your current plan, confirmed by the CartWise server.</p>
                <div className="cw-member-cap"><Globe aria-hidden="true" size={19} /><span>{planCapacityLabel(current)}</span><small>planned personal-world capacity</small></div>
            </div>
            <div className="cw-member-orbit" aria-hidden="true"><div><Crown size={42} strokeWidth={1.1} /></div></div>
        </div>
        <div className="cw-member-section-heading"><h2>Compare memberships</h2><p>Planned WORLD capacity, not active usage or purchasing access.</p></div>
        <div className="cw-member-plans">
            {tiers.map(tier => {
                const plan = data.planCatalog.find(item => item.tier === tier);
                return <article key={tier} className={`cw-member-plan cw-member-${tier.toLowerCase()}${tier === data.plan ? " cw-member-current" : ""}`}>
                    <div className="cw-member-plan-top"><Crown size={21} strokeWidth={1.35} aria-hidden="true" />{tier === data.plan && <span className="cw-member-selected">Current</span>}</div>
                    <h3>{tierLabel(tier)}</h3>
                    <div className="cw-member-plan-value">{planCapacityLabel(plan)}</div>
                    <p>Planned personal worlds</p>
                </article>;
            })}
        </div>
        <p className="cw-member-note">WORLD is not yet released. Black has no fixed world-count cap; storage and performance limits will apply. Paid subscriptions and checkout are not available.</p>
        <div className="cw-member-section-heading"><h2>Feature access</h2><p>Current availability, not a promise of future tier-specific access.</p></div>
        {featureGroups.map(group => <section key={group.title} className="cw-member-feature-group">
            <h3>{group.title}</h3>
            <div className="cw-member-features">
                {group.ids.map(id => {
                    const feature = data.features.find(item => item.feature === id);
                    const available = canReadWishlist(feature);
                    return <div className="cw-member-feature" key={id}>
                        <div className="cw-member-feature-icon">{available ? <CircleCheck aria-hidden="true" size={18} /> : <LockKeyhole aria-hidden="true" size={18} />}</div>
                        <div className="cw-member-feature-copy"><strong>{featureLabel(id)}</strong><span>{descriptions[id]}</span></div>
                        {available ? <Link className="cw-member-feature-link" to="/wishlist">Open private wishlist</Link> :
                            <span className="cw-member-feature-status">In development</span>}
                    </div>;
                })}
            </div>
        </section>)}
    </>;
}
