import { useEffect, useState } from "react";
import { AppState, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Copy, Editorial, FashionOrbit, GoldButton, Icon, Panel, Pending, Problem } from "../components/Design";
import { canReadWishlist, featureGroups, featureLabel, parseMembership, planCapacityLabel, tierLabel, tiers, type MembershipSnapshot, type Tier } from "../api/membership";
import type { SessionManager } from "../api/session";
import { color } from "../theme";

type State = { phase: "loading" | "error" } | { phase: "ready"; data: MembershipSnapshot };
const cardColors: Record<Tier, [string, string]> = {
    ESSENTIAL: ["#29231c", "#151311"],
    PLUS: ["#3b2e20", "#16130f"],
    ELITE: ["#4e3825", "#1b1611"],
    BLACK: ["#27211b", "#080808"],
};

export default function MembershipScreen({ manager, onBack }: { manager: SessionManager; onBack: () => void }) {
    const [state, setState] = useState<State>({ phase: "loading" });
    const [revision, setRevision] = useState(0);
    function refresh() {
        setState({ phase: "loading" });
        setRevision(value => value + 1);
    }
    useEffect(() => {
        let current = true;
        // SessionManager rejects responses from superseded accounts.
        void manager.request<unknown>("/me/entitlements").then(value => {
            if (!current) return;
            const data = parseMembership(value);
            setState(data ? { phase: "ready", data } : { phase: "error" });
        }).catch(() => { if (current) setState({ phase: "error" }); });
        return () => { current = false; };
    }, [manager, revision]);
    useEffect(() => {
        const listener = AppState.addEventListener("change", state => {
            if (state === "active") {
                setState({ phase: "loading" });
                setRevision(value => value + 1);
            }
        });
        return () => listener.remove();
    }, []);
    return <ScrollView contentContainerStyle={s.content}>
        <GoldButton label="Back to account" onPress={onBack} icon="arrow-back-outline" secondary />
        <View style={s.heading}>
            <Editorial>Membership.</Editorial>
            <Copy>Access, privileges and your CartWise world.</Copy>
        </View>
        {state.phase === "loading" && <Pending text="Verifying your membership…" />}
        {state.phase === "error" && <Problem text="Membership information could not be verified. No access is inferred." retry={refresh} />}
        {state.phase === "ready" && <>
            <MembershipContent data={state.data} />
            <GoldButton label="Refresh membership" icon="refresh-outline" onPress={refresh} secondary />
        </>}
    </ScrollView>;
}

function MembershipContent({ data }: { data: MembershipSnapshot }) {
    const current = data.planCatalog.find(plan => plan.tier === data.plan)!;
    return <>
        <LinearGradient colors={["#473522", "#241e17", "#10100f"]} style={s.hero}>
            <View style={s.badgeRow}><Icon name="checkmark-circle-outline" size={18} /><Copy style={s.gold}>Verified membership</Copy></View>
            <Editorial style={s.heroTitle}>{tierLabel(data.plan)}</Editorial>
            <Copy>Your current plan, confirmed by the CartWise server.</Copy>
            <FashionOrbit small />
            <View style={s.capacity}>
                <Icon name="globe-outline" size={23} />
                <View style={s.flex}><Editorial style={s.capacityValue}>{planCapacityLabel(current)}</Editorial>
                    <Copy style={s.small}>Planned personal-world capacity</Copy></View>
            </View>
        </LinearGradient>
        <View style={s.heading}><Editorial style={s.sectionTitle}>Compare memberships.</Editorial>
            <Copy>Planned WORLD capacity, not active usage or purchasing access.</Copy></View>
        <View style={s.plans}>
            {tiers.map(tier => {
                const plan = data.planCatalog.find(item => item.tier === tier)!;
                return <LinearGradient key={tier} colors={cardColors[tier]} style={[s.plan, tier === data.plan && s.selected]}>
                    <View style={s.planHeader}><Icon name="ribbon-outline" size={20} />
                        {tier === data.plan && <Copy style={s.selectedText}>Current</Copy>}</View>
                    <Editorial style={s.planTitle}>{tierLabel(tier)}</Editorial>
                    <Editorial style={s.planValue}>{planCapacityLabel(plan)}</Editorial>
                    <Copy style={s.small}>Planned personal worlds</Copy>
                </LinearGradient>;
            })}
        </View>
        <Panel><Copy>WORLD is not yet released. Black has no fixed world-count cap; storage and performance limits will apply. Paid subscriptions and checkout are not available.</Copy></Panel>
        <View style={s.heading}><Editorial style={s.sectionTitle}>Feature access.</Editorial>
            <Copy>Current availability, not a promise of future tier-specific access.</Copy></View>
        {featureGroups.map(group => <Panel key={group.title}>
            <Editorial style={s.groupTitle}>{group.title}</Editorial>
            {group.ids.map(id => {
                const feature = data.features.find(item => item.feature === id)!;
                const available = canReadWishlist(feature);
                return <View key={id} style={s.feature}>
                    <Icon name={available ? "checkmark-circle-outline" : "lock-closed-outline"} size={19} />
                    <View style={s.flex}><Copy style={s.featureName}>{featureLabel(id)}</Copy>
                        <Copy style={s.small}>{available ? "Private wishlist on web; native screen not released" : "In development"}</Copy>
                    </View>
                </View>;
            })}
        </Panel>)}
    </>;
}

const s = StyleSheet.create({
    content: { paddingHorizontal:20, paddingTop:12, paddingBottom:28, gap:18 },
    heading: { gap:5 },
    hero: { padding:20, borderRadius:22, borderWidth:1, borderColor:"#765a35", gap:10 },
    badgeRow: { flexDirection:"row", alignItems:"center", gap:7 },
    gold: { color:color.paleGold, fontSize:13 },
    heroTitle: { fontSize:48, lineHeight:56 },
    capacity: { flexDirection:"row", gap:12, alignItems:"center", paddingTop:13, borderTopWidth:1, borderTopColor:"#6e5336" },
    capacityValue: { fontSize:30, lineHeight:38, color:color.paleGold },
    flex: { flex:1, minWidth:0 },
    sectionTitle: { fontSize:28, lineHeight:35 },
    groupTitle: { fontSize:23, lineHeight:30 },
    plans: { flexDirection:"row", flexWrap:"wrap", gap:10 },
    plan: { flexGrow:1, flexBasis:135, minHeight:170, padding:14, gap:8, borderRadius:16, borderWidth:1, borderColor:color.line },
    selected: { borderColor:color.paleGold },
    planHeader: { flexDirection:"row", justifyContent:"space-between", alignItems:"center", gap:6, flexWrap:"wrap" },
    selectedText: { fontSize:11, lineHeight:16, borderWidth:1, borderColor:color.darkGold, borderRadius:12, paddingHorizontal:6, paddingVertical:2, color:color.paleGold },
    planTitle: { fontSize:24, lineHeight:30 },
    planValue: { fontSize:26, lineHeight:32, color:color.paleGold },
    small: { fontSize:12, lineHeight:18, color:color.soft },
    feature: { flexDirection:"row", alignItems:"center", gap:12, paddingTop:10, paddingBottom:6, borderTopWidth:1, borderTopColor:color.line },
    featureName: { fontSize:14, lineHeight:20, color:color.cream, fontWeight:"600" },
});
