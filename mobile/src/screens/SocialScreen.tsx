import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Copy, Editorial, FashionOrbit, GoldButton, Icon, Panel, Pending, Problem } from "../components/Design";
import type { SessionManager } from "../api/session";
import { appendPage, blankProfile, createSocialClient, isMissing, normalizeHandle, profileInput, reportReasons, socialError, socialLists,
    type ListKind, type OwnProfile, type ProfileInput, type ProfilePage, type ProfileView, type Reason, type Relationship } from "../api/social";
import { color } from "../theme";

type Phase = "idle" | "loading" | "ready" | "error";
type Lookup = { phase: "idle" | "loading" | "missing" | "error" } | { phase: "ready"; target: ProfileView };
type ListState = ProfilePage & { kind: ListKind; phase: Phase };
type Commit = (fn: () => void) => void;
const initialList = (kind: ListKind = "followers"): ListState => ({ kind, phase: "idle", items: [], nextAfter: null });
const relationLabel: Record<Relationship, string> = { SELF: "Your profile", NONE: "Not connected", PENDING: "Request pending", FOLLOWING: "Following" };
const initial = (name: string) => name.trim().slice(0, 1).toUpperCase() || "C";
const nameFor = (kind: ListKind) => socialLists.find(value => value.key === kind)?.label ?? "Connections";

export default function SocialScreen({ manager, epoch }: { manager: SessionManager; epoch: number }) {
    const client = useMemo(() => createSocialClient(manager, epoch), [manager, epoch]);
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    const lane = useRef<object | null>(null);
    const [busy, setBusy] = useState(true);
    const [phase, setPhase] = useState<Phase>("loading");
    const [own, setOwn] = useState<OwnProfile | null>(null);
    const [draft, setDraft] = useState<ProfileInput>(blankProfile);
    const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
    const [search, setSearch] = useState("");
    const [lookup, setLookup] = useState<Lookup>({ phase: "idle" });
    const [list, setList] = useState<ListState>(initialList);
    const [confirmBlock, setConfirmBlock] = useState<string | null>(null);
    const [report, setReport] = useState<{ handle: string; reason: Reason | null } | null>(null);

    // SessionManager binds every request to the epoch; unmounted/superseded
    // operations may not commit UI. Do not persist social data to device storage.
    const run = useCallback(async (work: (commit: Commit) => Promise<void>, onError?: (error: unknown) => void) => {
        if (lane.current) return;
        try { manager.assertSession(epoch); } catch { return; }
        const operation = {};
        lane.current = operation;
        const commit: Commit = fn => {
            if (lane.current !== operation) return;
            try { manager.assertSession(epoch); } catch { return; }
            fn();
        };
        commit(() => { setBusy(true); setNotice(null); });
        try { await work(commit); }
        catch (error) { commit(() => { onError?.(error); setNotice({ error: true, text: socialError(error) }); }); }
        finally { commit(() => setBusy(false)); if (lane.current === operation) lane.current = null; }
    }, [manager, epoch]);

    const readList = useCallback(async (kind: ListKind, after: string | null, commit: Commit) => {
        commit(() => setList(previous => ({ ...(after ? previous : initialList(kind)), phase: "loading" })));
        try {
            const page = await client.list(kind, after);
            commit(() => setList(previous => ({ kind, phase: "ready", items: after ? appendPage(previous.items, page.items) : page.items, nextAfter: page.nextAfter })));
        } catch (error) { commit(() => setList(previous => ({ ...previous, phase: "error" }))); throw error; }
    }, [client]);

    const reload = useCallback(() => run(async commit => {
        commit(() => {
            setPhase("loading"); setOwn(null); setLookup({ phase: "idle" }); setReport(null); setConfirmBlock(null); setList(initialList());
        });
        const profile = await client.own();
        commit(() => { setOwn(profile); setDraft(profile ? profileInput(profile)! : blankProfile()); setPhase("ready"); });
        if (profile) {
            try { await readList("followers", null, commit); }
            catch (error) { commit(() => setNotice({ error: true, text: socialError(error) })); }
        }
    }, () => setPhase("error")), [client, readList, run]);
    useEffect(() => { void reload(); return () => { lane.current = null; }; }, [reload]);

    const update = <K extends keyof ProfileInput,>(key: K, value: ProfileInput[K]) => setDraft(previous => ({ ...previous, [key]: value }));
    function save() {
        const input = profileInput(draft);
        if (!input) { setNotice({ error: true, text: "Enter a valid handle, name and privacy choice." }); return; }
        void run(async commit => {
            const profile = await client.save(input);
            commit(() => {
                setOwn(profile); setDraft(profileInput(profile)!); setLookup({ phase: "idle" }); setConfirmBlock(null); setReport(null);
                setNotice({ error: false, text: own ? "Profile changes saved." : "Your social profile is created." });
            });
            await readList(list.kind, null, commit);
        });
    }
    function find() {
        const key = normalizeHandle(search.trim());
        if (!key) return;
        void run(async commit => {
            commit(() => { setLookup({ phase: "loading" }); setConfirmBlock(null); setReport(null); });
            const target = await client.view(key);
            commit(() => setLookup({ phase: "ready", target }));
        }, error => setLookup({ phase: isMissing(error) ? "missing" : "error" }));
    }
    function mutate(action: () => Promise<void>, message: string) {
        const selected = lookup.phase === "ready" ? lookup.target.handle : null;
        void run(async commit => {
            await action();
            commit(() => {
                setConfirmBlock(null); setReport(null); setNotice({ error: false, text: message });
                setList({ ...initialList(list.kind), phase: "loading" });
                if (selected) setLookup({ phase: "loading" });
            });
            try {
                const profile = await client.own();
                if (!profile) throw new Error("Profile unavailable");
                commit(() => setOwn(profile));
                await readList(list.kind, null, commit);
                if (selected) {
                    try {
                        const target = await client.view(selected);
                        commit(() => setLookup({ phase: "ready", target }));
                    } catch (error) {
                        commit(() => setLookup({ phase: isMissing(error) ? "missing" : "error" }));
                        if (!isMissing(error)) throw error;
                    }
                }
            } catch {
                commit(() => {
                    setNotice({ error: true, text: message + " Refresh to verify the latest details." });
                    setLookup(previous => previous.phase === "loading" ? { phase: "error" } : previous);
                    setList(previous => previous.phase === "loading" ? { ...previous, phase: "error" } : previous);
                });
            }
        });
    }
    function openReport(handle: string) {
        setReport({ handle, reason: null });
        scroll.current?.scrollTo({ y: 0, animated: false });
    }
    function submitReport() {
        if (!report?.reason) return;
        const { handle, reason } = report;
        void run(async commit => {
            await client.report(handle, reason);
            commit(() => { setReport(null); setNotice({ error: false, text: "Report received for manual review." }); });
        });
    }
    function loadList(kind: ListKind, after: string | null = null) {
        void run(commit => readList(kind, after, commit));
    }

    return <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
        <View style={s.heading}><Editorial>Social.</Editorial><Copy>Discover style through real connections.</Copy></View>
        <LinearGradient colors={["#52391f", "#281d13", color.surface]} style={s.hero}>
            <View style={s.row}><Icon name="shield-checkmark-outline" size={19} /><Copy style={s.gold}>Private preview</Copy></View>
            <Editorial style={s.heroTitle}>{own?.displayName ?? "Your style. Your circle."}</Editorial>
            {own ? <><Copy style={s.gold}>@{own.handle}</Copy>
                <View style={s.metrics}>
                    <Metric value={own.followers} label="Followers" />
                    <Metric value={own.following} label="Following" />
                    <Metric value={own.visibility === "PRIVATE" ? "Private" : "Public"} label="Profile" />
                </View></> : <Copy>Choose an optional social identity, separate from your private wardrobe.</Copy>}
            <FashionOrbit small />
        </LinearGradient>
        {notice && <View style={[s.notice, notice.error && s.errorNotice]} accessibilityLiveRegion="polite">
            <Icon name={notice.error ? "alert-circle-outline" : "checkmark-circle-outline"} tint={notice.error ? color.error : color.paleGold} />
            <Copy style={[s.flex, { color: notice.error ? color.error : color.paleGold }]}>{notice.text}</Copy>
        </View>}
        {report && <Panel>
            <Editorial style={s.title}>Report @{report.handle}</Editorial>
            <Copy>Category only, for administrator review. No automatic suspension or notification.</Copy>
            {reportReasons.map(reason => <Choice key={reason.value} label={reason.label} selected={report.reason === reason.value} disabled={busy}
                onPress={() => setReport(previous => previous ? { ...previous, reason: reason.value } : null)} />)}
            <GoldButton label="Submit report" disabled={busy || !report.reason} onPress={submitReport} />
            <GoldButton secondary label="Cancel" disabled={busy} onPress={() => setReport(null)} />
        </Panel>}
        {phase === "loading" && <Pending text="Verifying your profile…" />}
        {phase === "error" && <Problem text="Your profile could not be verified." retry={() => void reload()} />}
        {phase === "ready" && <>
            <Panel>
                <Editorial style={s.title}>{own ? "Your profile" : "Create your profile"}</Editorial>
                <Copy>{own ? "Manage your identity and privacy." : "Nothing is published until you create a profile."} Account details and wardrobe remain separate.</Copy>
                <Field label="Handle" value={draft.handle} onChange={value => update("handle", value)} maxLength={24} disabled={busy || !!own} handle />
                <Copy style={s.small}>3–24 letters, numbers or underscores. Handle changes are not available yet.</Copy>
                <Field label="Display name" value={draft.displayName} onChange={value => update("displayName", value)} maxLength={80} disabled={busy} />
                <Field label="Bio" value={draft.bio} onChange={value => update("bio", value)} maxLength={300} disabled={busy} />
                <Copy style={s.gold}>Profile visibility</Copy>
                <Choice label="Private" detail="Only approved followers see profile details." selected={draft.visibility === "PRIVATE"} disabled={busy} onPress={() => update("visibility", "PRIVATE")} />
                <Choice label="Public" detail="Eligible signed-in members can view details." selected={draft.visibility === "PUBLIC"} disabled={busy} onPress={() => update("visibility", "PUBLIC")} />
                <Choice label="Find me by exact handle" detail="Allow opted-in members to find your profile. Off by default."
                    selected={draft.discoverable} disabled={busy} checkbox onPress={() => update("discoverable", !draft.discoverable)} />
                <GoldButton label={own ? "Save profile" : "Create profile"} icon="arrow-forward-outline" disabled={busy || !profileInput(draft)} onPress={save} />
            </Panel>
            {own && <>
                <Panel>
                    <Editorial style={s.title}>Find a member</Editorial>
                    <Field label="Exact handle" value={search} onChange={setSearch} maxLength={24} disabled={busy} handle />
                    <GoldButton label="Find profile" icon="search-outline" disabled={busy || !normalizeHandle(search.trim())} onPress={find} />
                    {lookup.phase === "idle" && <Copy>Enter a discoverable handle or existing connection.</Copy>}
                    {lookup.phase === "loading" && <Pending text="Looking up profile…" />}
                    {lookup.phase === "missing" && <Copy>This profile is not available.</Copy>}
                    {lookup.phase === "error" && <Copy style={{ color: color.error }}>The profile could not be verified.</Copy>}
                    {lookup.phase === "ready" && <View style={s.target}>
                        <View style={s.row}><Avatar name={lookup.target.displayName} /><View style={s.flex}>
                            <Editorial style={s.name}>{lookup.target.displayName}</Editorial><Copy>@{lookup.target.handle}</Copy>
                        </View></View>
                        <Copy style={s.gold}>{relationLabel[lookup.target.relationship]} · {lookup.target.visibility === "PRIVATE" ? "Private" : "Public"}</Copy>
                        {lookup.target.bio !== null ? <>
                            {!!lookup.target.bio && <Copy>{lookup.target.bio}</Copy>}
                            <Copy>{lookup.target.followers} followers · {lookup.target.following} following</Copy>
                        </> : <Copy>Private details are visible only to approved followers.</Copy>}
                        {lookup.target.relationship !== "SELF" && <>
                            {lookup.target.relationship === "NONE"
                                ? <GoldButton label={lookup.target.visibility === "PRIVATE" ? "Request follow" : "Follow"} disabled={busy}
                                    onPress={() => mutate(() => client.follow(lookup.target.handle), "Follow action confirmed.")} />
                                : <GoldButton secondary label={lookup.target.relationship === "PENDING" ? "Cancel request" : "Unfollow"} disabled={busy}
                                    onPress={() => mutate(() => client.unfollow(lookup.target.handle), "Follow or request removed.")} />}
                            <View style={s.actionGroup}>
                                <SmallAction label="Mute" disabled={busy} onPress={() => mutate(() => client.mute(lookup.target.handle), "Mute preference saved.")} />
                                <SmallAction label="Report" disabled={busy} onPress={() => openReport(lookup.target.handle)} />
                                <SmallAction label="Block" disabled={busy} onPress={() => setConfirmBlock(lookup.target.handle)} />
                            </View>
                            {confirmBlock === lookup.target.handle && <View style={{ gap: 10 }}>
                                <Copy>Block and remove follows in both directions? Unblocking does not restore them.</Copy>
                                <GoldButton label="Confirm block" disabled={busy} onPress={() => mutate(() => client.block(lookup.target.handle), "Profile blocked. Existing follows removed.")} />
                                <GoldButton label="Cancel" secondary disabled={busy} onPress={() => setConfirmBlock(null)} />
                            </View>}
                        </>}
                    </View>}
                </Panel>
                <Panel>
                    <Editorial style={s.title}>Connections & privacy</Editorial>
                    <View style={s.actionGroup}>{socialLists.map(value => <SmallAction key={value.key} label={value.label} disabled={busy}
                        selected={list.kind === value.key} onPress={() => loadList(value.key)} />)}</View>
                    {list.phase === "loading" && <Pending text={"Loading " + nameFor(list.kind).toLowerCase() + "…"} />}
                    {list.phase === "error" && <Problem text="Could not verify this list." retry={() => loadList(list.kind)} />}
                    {list.phase === "idle" && <GoldButton secondary label="Load list" disabled={busy} onPress={() => loadList(list.kind)} />}
                    {list.phase === "ready" && list.items.length === 0 && <Copy>No entries in this list yet.</Copy>}
                    {list.items.map(row => <View key={row.handle} style={s.listRow}>
                        <View style={s.row}><Avatar name={list.kind === "blocks" ? row.handle : row.displayName ?? row.handle} /><View style={s.flex}>
                            <Copy style={s.nameText}>{list.kind === "blocks" ? "Blocked profile" : row.displayName ?? "Profile unavailable"}</Copy><Copy style={s.small}>@{row.handle}</Copy>
                        </View></View>
                        <View style={s.actionGroup}>
                            {list.kind === "requests" && <>
                                <SmallAction label="Accept" disabled={busy} onPress={() => mutate(() => client.decideRequest(row.handle, true), "Follow request accepted.")} />
                                <SmallAction label="Decline" disabled={busy} onPress={() => mutate(() => client.decideRequest(row.handle, false), "Follow request declined.")} />
                            </>}
                            {list.kind === "followers" && <SmallAction label="Remove" disabled={busy} onPress={() => mutate(() => client.removeFollower(row.handle), "Follower removed.")} />}
                            {list.kind === "following" && <SmallAction label="Unfollow" disabled={busy} onPress={() => mutate(() => client.unfollow(row.handle), "Unfollowed.")} />}
                            {list.kind === "blocks" && <>
                                <SmallAction label="Report" disabled={busy} onPress={() => openReport(row.handle)} />
                                <SmallAction label="Unblock" disabled={busy} onPress={() => mutate(() => client.unblock(row.handle), "Unblocked. Previous follows are not restored.")} />
                            </>}
                            {list.kind === "mutes" && <SmallAction label="Unmute" disabled={busy} onPress={() => mutate(() => client.unmute(row.handle), "Mute removed.")} />}
                        </View>
                    </View>)}
                    {list.phase === "ready" && !!list.nextAfter && <GoldButton secondary label="Load more" disabled={busy} onPress={() => loadList(list.kind, list.nextAfter)} />}
                </Panel>
            </>}
            <GoldButton secondary label="Refresh social" icon="refresh-outline" disabled={busy} onPress={() => void reload()} />
        </>}
    </ScrollView>;
}

function Field({ label, value, onChange, maxLength, disabled, handle = false }: {
    label: string; value: string; onChange: (value: string) => void; maxLength: number; disabled: boolean; handle?: boolean;
}) {
    return <View style={{ gap: 6 }}>
        <Copy style={s.nameText}>{label}</Copy>
        <TextInput accessibilityLabel={label} accessibilityState={{ disabled }} value={value} onChangeText={onChange}
            maxLength={maxLength} editable={!disabled} autoCapitalize={handle ? "none" : "sentences"} autoCorrect={!handle}
            placeholderTextColor={color.muted} style={[s.input, disabled && { opacity: 0.7 }]} />
    </View>;
}
function Choice({ label, detail, selected, disabled, onPress, checkbox = false }: {
    label: string; detail?: string; selected: boolean; disabled: boolean; onPress: () => void; checkbox?: boolean;
}) {
    return <Pressable accessibilityRole={checkbox ? "checkbox" : "radio"} accessibilityState={{ checked: selected, disabled }}
        accessibilityLabel={label} accessibilityHint={detail} disabled={disabled} onPress={onPress}
        style={[s.choice, selected && s.chosen, disabled && { opacity: 0.6 }]}>
        <Icon name={selected ? "checkmark-circle-outline" : "ellipse-outline"} size={21} tint={selected ? color.paleGold : color.muted} />
        <View style={s.flex}><Copy style={s.nameText}>{label}</Copy>{detail && <Copy style={s.small}>{detail}</Copy>}</View>
    </Pressable>;
}
function SmallAction({ label, disabled, selected, onPress }: { label: string; disabled: boolean; selected?: boolean; onPress: () => void }) {
    return <Pressable accessibilityRole="button" accessibilityState={{ disabled, ...(selected !== undefined ? { selected } : {}) }}
        disabled={disabled} onPress={onPress} style={[s.action, selected && s.chosen, disabled && { opacity: 0.55 }]}>
        <Copy style={{ color: selected ? color.paleGold : color.cream, fontSize: 13 }}>{label}</Copy>
    </Pressable>;
}
function Metric({ value, label }: { value: number | string; label: string }) {
    return <View style={s.metric} accessible accessibilityLabel={label + ", " + value}>
        <Editorial style={s.metricValue}>{value}</Editorial><Copy style={s.small}>{label}</Copy>
    </View>;
}
function Avatar({ name }: { name: string }) {
    return <LinearGradient colors={["#765631","#282018"]} style={s.avatar} accessible={false}>
        <Editorial style={{ fontSize: 23, lineHeight: 29, color: color.paleGold }}>{initial(name)}</Editorial>
    </LinearGradient>;
}
const s = StyleSheet.create({
    content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 30, gap: 17 },
    heading: { gap: 4 },
    hero: { borderRadius: 22, borderWidth: 1, borderColor: "#8b6c42", padding: 20, gap: 10 },
    heroTitle: { fontSize: 38, lineHeight: 46 },
    gold: { color: color.paleGold, fontSize: 14 },
    metrics: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
    metric: { flexGrow: 1, flexBasis: 87, padding: 9, borderWidth: 1, borderColor: "#6e5336", borderRadius: 10, gap: 3 },
    metricValue: { fontSize: 24, lineHeight: 30, color: color.paleGold },
    title: { fontSize: 26, lineHeight: 33 },
    name: { fontSize: 24, lineHeight: 30 },
    nameText: { color: color.cream, fontSize: 15, fontWeight: "600" },
    small: { fontSize: 12, lineHeight: 18, color: color.soft },
    row: { flexDirection: "row", alignItems: "center", gap: 10 },
    flex: { flex: 1, minWidth: 0 },
    input: { minHeight: 52, borderWidth: 1, borderColor: "#6e5336", borderRadius: 10, backgroundColor: color.surface, paddingHorizontal: 12, paddingVertical: 8, color: color.cream, fontSize: 16 },
    choice: { minHeight: 50, flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: color.line, borderRadius: 11, padding: 11 },
    chosen: { backgroundColor: "#302419", borderColor: color.champagne },
    target: { borderWidth: 1, borderColor: "#6e5336", borderRadius: 14, padding: 13, backgroundColor: "#211a13", gap: 12 },
    avatar: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: color.darkGold, alignItems: "center", justifyContent: "center" },
    actionGroup: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
    action: { minHeight: 44, justifyContent: "center", borderColor: color.line, borderWidth: 1, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 8 },
    listRow: { borderTopWidth: 1, borderTopColor: color.line, paddingTop: 12, gap: 9 },
    notice: { flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: "#272015", borderColor: color.darkGold, borderWidth: 1, borderRadius: 12, padding: 12 },
    errorNotice: { backgroundColor: "#311e1a", borderColor: color.error },
});
