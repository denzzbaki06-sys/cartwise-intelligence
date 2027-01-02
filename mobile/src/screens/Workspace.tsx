import { useEffect, useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { SessionManager } from "../api/session";
import { HttpError } from "../api/transport";
import { seasons, occasions, type Dashboard, type Occasion, type Recommendation, type Season, type User, type WardrobeItem } from "../api/contracts";
import { Copy, Editorial, Empty, FashionOrbit, GoldButton, Icon, Panel, Pending, Problem, type IconName } from "../components/Design";
import { color } from "../theme";
import { WardrobePhoto } from "./WardrobePhoto";
import { WardrobeEditor, WardrobeChoices } from "./WardrobeEditor";
import { WardrobeDetail } from "./WardrobeDetail";
import { categories, wardrobeSeasons, sorts, filterWardrobe, wardrobeStats, isWardrobeItem, type Category, type WardrobeSeason, type WardrobeSort } from "../api/wardrobe";

export type Tab = "home" | "wardrobe" | "stylist" | "social" | "account";
const label = (value: string) => value.charAt(0) + value.slice(1).toLowerCase().replaceAll("_", " ");

function useResource<T>(manager: SessionManager, path: string) {
    const [data, setData] = useState<T | null>(null);
    const [failure, setFailure] = useState(false);
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        let current = true;
        setData(null);
        setFailure(false);
        void manager.request<T>(path).then(value => { if (current) setData(value); })
            .catch(() => { if (current) setFailure(true); });
        return () => { current = false; };
    }, [manager, path, revision]);
    return { data, failure, retry: () => setRevision(value => value + 1) };
}

export function Home({ manager, user, go }: { manager: SessionManager; user: User; go: (tab: Tab) => void }) {
    const { data, failure, retry } = useResource<Dashboard>(manager, "/dashboard");
    const metricsValid = !!data && [data.wardrobeItemCount, data.wishlistItemCount, data.purchaseCount]
        .every(value => Number.isInteger(value) && value >= 0);
    return <ScrollView contentContainerStyle={s.content}>
        <LinearGradient colors={["#2b2014", "#17120e", color.surface]} style={s.hero}>
            <Copy style={s.kicker}>YOUR STYLE INTELLIGENCE</Copy>
            <Editorial style={s.heroTitle}>Good to see you,</Editorial>
            <Editorial style={[s.heroTitle, { color: color.champagne }]}>{user.firstName}.</Editorial>
            <FashionOrbit small />
            <GoldButton label="Discover my style" icon="sparkles-outline" onPress={() => go("stylist")} />
        </LinearGradient>
        <View style={s.sectionHeader}><Editorial style={s.sectionTitle}>Your collection.</Editorial>
            <Pressable accessibilityRole="button" onPress={retry} hitSlop={10}><Icon name="refresh-outline" /></Pressable>
        </View>
        {failure || (data && !metricsValid) ? <Problem text="Your dashboard could not be loaded." retry={retry} />
            : !data ? <Pending />
            : <View style={s.metrics}>
                <Metric icon="shirt-outline" title="Wardrobe" value={data.wardrobeItemCount} onPress={() => go("wardrobe")} />
                <Metric icon="heart-outline" title="Wishlist" value={data.wishlistItemCount} />
                <Metric icon="bag-handle-outline" title="Purchases this month" value={data.purchaseCount} />
            </View>}
        {data && metricsValid && (data.mostWornItem || data.leastWornItem) && <Panel>
            <Copy style={s.kicker}>WARDROBE ROTATION</Copy>
            {!!data.mostWornItem && <Copy>Most worn: <Copy style={{ color: color.cream }}>{data.mostWornItem}</Copy></Copy>}
            {!!data.leastWornItem && <Copy>Least worn: <Copy style={{ color: color.cream }}>{data.leastWornItem}</Copy></Copy>}
        </Panel>}
        <Panel>
            <Icon name="shirt-outline" size={29} />
            <Editorial style={s.sectionTitle}>Explore your wardrobe.</Editorial>
            <Copy>Discover the items you already own.</Copy>
            <GoldButton secondary label="Open wardrobe" onPress={() => go("wardrobe")} />
        </Panel>
    </ScrollView>;
}
function Metric({ icon, title, value, onPress }: { icon: IconName; title: string; value: number; onPress?: () => void }) {
    const content = <><Icon name={icon} size={20} /><Editorial style={s.metricValue}>{value}</Editorial><Copy style={s.metricLabel}>{title}</Copy></>;
    return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={title + ", " + value} onPress={onPress} style={s.metric}>{content}</Pressable>
        : <View style={s.metric} accessible accessibilityLabel={title + ", " + value}>{content}</View>;
}

function Garment({ item, onOpen }: { item: WardrobeItem; onOpen?: () => void }) {
    return <Panel style={s.garment}>
        <LinearGradient colors={["#3b2d20", "#1c1612"]} style={s.garmentTile}>
            <Icon name={item.category === "SHOES" ? "footsteps-outline" : item.category === "BAG" ? "bag-outline" : "shirt-outline"} size={31} />
        </LinearGradient>
        <View style={{ flex: 1, gap: 4 }}>
            <Copy style={{ color: color.champagne, fontSize: 12 }}>{label(item.category)}{item.brand ? " · " + item.brand : ""}</Copy>
            <Copy style={{ color: color.cream, fontSize: 17, fontWeight: "600" }}>{item.name}</Copy>
            <Copy style={{ fontSize: 13 }}>{[item.color, item.season ? label(item.season) : null].filter(Boolean).join(" · ")}</Copy>
            <Copy style={{ fontSize: 12 }}>Worn {item.wearCount} times</Copy>
            {onOpen && <Pressable accessibilityRole="button" accessibilityLabel={"Open details for " + item.name} onPress={onOpen} style={{ minHeight: 44, justifyContent: "center" }}>
                <Copy style={{ color: color.champagne, fontSize: 13 }}>View piece</Copy>
            </Pressable>}
        </View>
    </Panel>;
}
export function Wardrobe({ manager }: { manager: SessionManager }) {
    const { data, failure, retry } = useResource<WardrobeItem[]>(manager, "/wardrobe");
    const [query, setQuery] = useState("");
    const [category, setCategory] = useState<Category | "ALL">("ALL");
    const [season, setSeason] = useState<WardrobeSeason | "ALL">("ALL");
    const [sort, setSort] = useState<WardrobeSort>("Recent");
    const [showFilters, setShowFilters] = useState(false);
    const [panel, setPanel] = useState<"create" | "details" | "edit" | "photo" | null>(null);
    const [selected, setSelected] = useState<WardrobeItem | null>(null);
    const valid = Array.isArray(data) && data.every(isWardrobeItem);
    const items = valid ? data : [];
    const filtered = filterWardrobe(items, query, category, season, sort);
    const stats = wardrobeStats(items);
    function close() { setPanel(null); setSelected(null); retry(); }
    function open(item: WardrobeItem) { setSelected(item); setPanel("details"); }
    function updated(item: WardrobeItem) { setSelected(item); retry(); }
    return <><FlatList contentContainerStyle={s.content}
        data={filtered} keyExtractor={item => String(item.id)}
        renderItem={({ item }) => <Garment item={item} onOpen={() => open(item)} />}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListHeaderComponent={<View style={{ gap: 15, marginBottom: 16 }}>
            <LinearGradient colors={["#39291a", "#18130f", color.surface]} style={s.hero}>
                <Copy style={s.kicker}>YOUR PRIVATE COLLECTION</Copy>
                <Editorial>My wardrobe.</Editorial>
                {valid && <View style={s.metrics}>
                    <Metric icon="shirt-outline" title="Pieces" value={stats.total} />
                    <Metric icon="time-outline" title="Logged wears" value={stats.loggedWears} />
                    <Metric icon="sparkles-outline" title="Unworn" value={stats.unworn} />
                </View>}
                {valid && stats.usedPercent !== null && <Copy style={{ color: color.paleGold }}>{stats.usedPercent}% of your pieces have at least one logged wear.</Copy>}
                <GoldButton label="Add a piece" icon="add-outline" onPress={() => { setSelected(null); setPanel("create"); }} />
            </LinearGradient>
            <TextInput value={query} onChangeText={setQuery} placeholder="Search pieces" accessibilityLabel="Search wardrobe" placeholderTextColor={color.muted} style={s.search} />
            <GoldButton secondary label={showFilters ? "Hide filters" : "Filter & sort"} icon="options-outline" onPress={() => setShowFilters(v => !v)} />
            {showFilters && <Panel>
                <WardrobeChoices title="Category" values={["ALL", ...categories] as const} selected={category} choose={setCategory} />
                <WardrobeChoices title="Season" values={["ALL", ...wardrobeSeasons] as const} selected={season} choose={setSeason} />
                <WardrobeChoices title="Sort" values={sorts} selected={sort} choose={setSort} />
                <GoldButton secondary label="Reset filters" onPress={() => { setCategory("ALL"); setSeason("ALL"); setSort("Recent"); setQuery(""); }} />
            </Panel>}
            <View style={s.sectionHeader}>
                <Copy>{valid ? filtered.length + " of " + items.length + " pieces" : "Wardrobe"}</Copy>
                <Pressable accessibilityRole="button" accessibilityLabel="Refresh wardrobe" onPress={retry} style={{ minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" }}><Icon name="refresh-outline" /></Pressable>
            </View>
        </View>}
        ListEmptyComponent={failure || (data && !valid) ? <Problem text="Your wardrobe could not be loaded." retry={retry} />
            : !data ? <Pending />
            : <Empty title={items.length ? "No matching pieces." : "Your wardrobe awaits."} icon="shirt-outline" text={items.length ? "Try different filters." : "Add your first piece to start building your collection."} />}
    />
        {panel === "create" && <WardrobeEditor manager={manager} close={close} saved={item => { updated(item); setPanel("details"); }} />}
        {panel === "edit" && selected && <WardrobeEditor key={selected.id} manager={manager} item={selected} close={close} saved={item => { updated(item); setPanel("details"); }} />}
        {panel === "details" && selected && <WardrobeDetail key={selected.id} manager={manager} item={selected} close={close} edit={() => setPanel("edit")} photo={() => setPanel("photo")} onUpdated={updated} />}
        {panel === "photo" && selected && <WardrobePhoto key={selected.id} manager={manager} item={selected} close={close} onUpdated={updated} />}
    </>;
}

export function Stylist({ manager }: { manager: SessionManager }) {
    const [season, setSeason] = useState<Season>("SUMMER");
    const [occasion, setOccasion] = useState<Occasion>("CASUAL");
    const [result, setResult] = useState<Recommendation | null>(null);
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState("");
    const [empty, setEmpty] = useState(false);
    useEffect(() => {
        setResult(null);
        setFailure("");
        setEmpty(false);
    }, [season, occasion]);
    async function recommend() {
        if (busy) return;
        setBusy(true); setResult(null); setFailure(""); setEmpty(false);
        try {
            const data = await manager.request<Recommendation>("/stylist/recommend", { method: "POST", body: { season, occasion } });
            if (!Array.isArray(data.items) || !Array.isArray(data.reasons) || !Number.isFinite(data.score)) throw new Error("Invalid recommendation");
            setResult(data);
        } catch (error) {
            if (error instanceof HttpError && error.status === 404) setEmpty(true);
            else setFailure("The style engine is temporarily unavailable. Please try again.");
        } finally { setBusy(false); }
    }
    return <ScrollView contentContainerStyle={s.content}>
        <LinearGradient colors={["#322416", "#15110e"]} style={s.hero}>
            <Editorial style={s.heroTitle}>Meet your</Editorial>
            <Editorial style={[s.heroTitle, { color: color.champagne }]}>style engine.</Editorial>
            <FashionOrbit small />
            <Copy>Personal recommendations from your own wardrobe, using CartWise's current rule-based styling engine.</Copy>
        </LinearGradient>
        <Panel>
            <Editorial style={s.sectionTitle}>Set the scene.</Editorial>
            <Choices title="Season" values={seasons} selected={season} change={setSeason} disabled={busy} />
            <Choices title="Occasion" values={occasions} selected={occasion} change={setOccasion} disabled={busy} />
            <GoldButton label="Style me" icon="sparkles-outline" onPress={() => void recommend()} loading={busy} />
        </Panel>
        {!!failure && <Problem text={failure} retry={() => void recommend()} />}
        {empty && <Empty icon="shirt-outline" title="More pieces needed." text="Add compatible wardrobe pieces for a complete look, then try again." />}
        {result && <>
            <Panel>
                <Copy style={s.kicker}>{label(result.season)} · {label(result.occasion)}</Copy>
                <Editorial style={{ fontSize: 36, lineHeight: 42, color: color.champagne }}>{result.score}/100</Editorial>
                <Copy>Compatibility score from your current wardrobe signals.</Copy>
                {result.reasons.map((reason, index) => <Copy key={index}>{reason}</Copy>)}
            </Panel>
            <Editorial style={s.sectionTitle}>The pieces.</Editorial>
            {result.items.map(item => <Garment key={item.id} item={item} />)}
        </>}
    </ScrollView>;
}
function Choices<T extends string>({ title, values, selected, change, disabled }: { title: string; values: readonly T[]; selected: T; change: (value: T) => void; disabled: boolean }) {
    return <View style={{ gap: 8 }}>
        <Copy style={{ color: color.cream }}>{title}</Copy>
        <View style={s.choices}>{values.map(value => <Pressable key={value} accessibilityRole="button"
            accessibilityState={{ selected: value === selected, disabled }} disabled={disabled} onPress={() => change(value)}
            style={[s.choice, value === selected && s.choiceSelected]}>
            <Copy style={{ color: value === selected ? color.paleGold : color.soft, fontSize: 13 }}>{label(value)}</Copy>
        </Pressable>)}</View>
    </View>;
}

export function Account({ manager, user, onOpenMembership }: { manager: SessionManager; user: User; onOpenMembership: () => void }) {
    return <ScrollView contentContainerStyle={s.content}>
        <Editorial>Your account.</Editorial>
        <Panel>
            <View style={s.accountIcon}><Icon name="person-outline" size={28} /></View>
            <Editorial style={s.sectionTitle}>{user.firstName} {user.lastName}</Editorial>
            <Copy>{user.email}</Copy>
            <Copy>{label(user.role)}</Copy>
        </Panel>
        <Panel>
            <Editorial style={s.sectionTitle}>Membership.</Editorial>
            <Copy>View your verified membership and compare the planned WORLD capacities.</Copy>
            <GoldButton label="Membership centre" icon="ribbon-outline" onPress={onOpenMembership} />
        </Panel>
        <Panel>
            <Editorial style={s.sectionTitle}>Your privacy.</Editorial>
            <Copy>This app stores only the refresh credential in device secure storage. Camera access is requested only when you take a wardrobe photo. Photo selection and upload require your confirmation. Location is not requested.</Copy>
        </Panel>
        <GoldButton label="Sign out" secondary icon="log-out-outline" onPress={() => void manager.signOut()} />
    </ScrollView>;
}

const s = StyleSheet.create({
    content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 18 },
    hero: { padding: 20, borderWidth: 1, borderColor: color.line, borderRadius: 20, gap: 6 },
    heroTitle: { fontSize: 35, lineHeight: 42 },
    kicker: { fontSize: 10, letterSpacing: 2, color: color.champagne },
    sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
    sectionTitle: { fontSize: 26, lineHeight: 34 },
    metrics: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
    metric: { flexGrow: 1, flexBasis: 100, minHeight: 130, padding: 13, justifyContent: "center", gap: 5,
        borderWidth: 1, borderColor: color.line, borderRadius: 12, backgroundColor: color.card },
    metricValue: { fontSize: 32, lineHeight: 39 },
    metricLabel: { fontSize: 12, lineHeight: 16 },
    garment: { flexDirection: "row", alignItems: "center", gap: 14, padding: 12 },
    garmentTile: { width: 76, height: 92, alignItems: "center", justifyContent: "center", borderRadius: 10 },
    search: { minHeight: 52, padding: 14, fontSize: 16, color: color.cream, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, borderRadius: 10 },
    choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    choice: { paddingHorizontal: 14, minHeight: 44, justifyContent: "center", borderRadius: 8, borderWidth: 1, borderColor: color.line },
    choiceSelected: { backgroundColor: "#322719", borderColor: color.champagne },
    accountIcon: { width: 58, height: 58, backgroundColor: "#322719", borderColor: color.champagne, borderWidth: 1, borderRadius: 29, alignItems: "center", justifyContent: "center" },
});
