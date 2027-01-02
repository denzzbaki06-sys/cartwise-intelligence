import { useEffect, useState, useSyncExternalStore } from "react";
import { BackHandler, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { PlayfairDisplay_500Medium } from "@expo-google-fonts/playfair-display/500Medium";
import { discardAbandonedPickerResult } from "./api/nativePhoto";
import { resolveApiBase } from "./api/transport";
import { createNativeSession } from "./api/native";
import type { SessionManager } from "./api/session";
import type { User } from "./api/contracts";
import { Brand, Copy, Editorial, FashionOrbit, GoldButton, Icon, Pending, Problem, type IconName } from "./components/Design";
import AuthScreen from "./screens/AuthScreen";
import MembershipScreen from "./screens/MembershipScreen";
import SocialScreen from "./screens/SocialScreen";
import { useSocialPreview } from "./hooks/useSocialPreview";
import { Account, Home, Stylist, Wardrobe, type Tab } from "./screens/Workspace";
import { color } from "./theme";

export default function App() {
    const [fonts, fontError] = useFonts({ DM: DMSans_400Regular, Playfair: PlayfairDisplay_500Medium });
    const preview = process.env.EXPO_PUBLIC_INTERNAL_PREVIEW === "1";
    const [manager, setManager] = useState<SessionManager | null>(() => {
        if (preview) return null;
        try { return createNativeSession(); } catch { return null; }
    });
    useEffect(() => { void discardAbandonedPickerResult(); }, []);
    return <SafeAreaProvider>
        <SafeAreaView style={s.safe}>
            <StatusBar style="light" />
            {!fonts && !fontError ? <View style={s.center}><Pending text="Opening CartWise…" /></View>
                : !manager && preview ? <PreviewSetup onConnect={setManager} />
                : !manager ? <View style={s.center}><Brand /><Problem text="A valid CartWise API address is required. Release builds require HTTPS. Configure EXPO_PUBLIC_API_URL and restart the app." /></View>
                : <SessionRoot manager={manager} />}
        </SafeAreaView>
    </SafeAreaProvider>;
}
function PreviewSetup({ onConnect }: { onConnect: (value: SessionManager) => void }) {
    const [url, setUrl] = useState("");
    const [error, setError] = useState(false);
    function connect() {
        try {
            const base = resolveApiBase(url, false, "android");
            if (new URL(base).hostname.endsWith(".invalid")) throw new Error("Placeholder");
            onConnect(createNativeSession(base));
        } catch { setError(true); }
    }
    return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.setup}>
        <Brand />
        <FashionOrbit small />
        <Editorial style={{ fontSize: 32, lineHeight: 40 }}>Your private fitting room.</Editorial>
        <Copy>This internal preview is not connected to a hosted server. Enter the HTTPS API address of your own trusted CartWise instance to continue. Only connect to a server you control or trust.</Copy>
        <Copy style={{ color: color.cream }}>CartWise API address</Copy>
        <TextInput style={s.input} accessibilityLabel="CartWise API address" autoCapitalize="none" autoCorrect={false}
            keyboardType="url" placeholder="https://your-server.example/api" placeholderTextColor={color.muted}
            value={url} onChangeText={value => { setUrl(value); setError(false); }} />
        {error && <Problem text="Enter a valid HTTPS CartWise API URL ending in /api." />}
        <GoldButton label="Continue to sign in" icon="arrow-forward-outline" disabled={!url.trim()} onPress={connect} />
        <Copy style={{ fontSize: 13 }}>The address is not saved. Reopen the preview to select another server. Sign out before switching servers.</Copy>
    </ScrollView>;
}
function SessionRoot({ manager }: { manager: SessionManager }) {
    const state = useSyncExternalStore(manager.subscribe, manager.getSnapshot);
    useEffect(() => { void manager.restore(); }, [manager]);
    if (state.phase === "signedIn") return <Shell key={state.user.id} manager={manager} user={state.user} />;
    if (state.phase === "signedOut") return <AuthScreen manager={manager} />;
    if (state.phase === "restoreError" || state.phase === "storageError") return <View style={s.center}>
        <Brand />
        <Problem text={state.phase === "storageError" ? "Secure storage is unavailable. Clear the saved session before signing in." : "Your saved session could not be restored. Check your connection and try again."}
            retry={() => void (state.phase === "storageError" ? manager.signOut() : manager.restore())} />
        {state.phase === "restoreError" && <GoldButton secondary label="Forget saved session" onPress={() => void manager.signOut()} />}
    </View>;
    return <View style={s.center}><Brand /><Pending text={state.phase === "clearing" ? "Signing out…" : "Restoring your session…"} /></View>;
}
const tabs: { key: Tab; title: string; icon: IconName }[] = [
    { key: "home", title: "Home", icon: "home-outline" },
    { key: "wardrobe", title: "Wardrobe", icon: "shirt-outline" },
    { key: "stylist", title: "Stylist", icon: "sparkles-outline" },
    { key: "account", title: "Account", icon: "person-outline" },
];
function Shell({ manager, user }: { manager: SessionManager; user: User }) {
    const [tab, setTab] = useState<Tab>("home");
    const [membershipOpen, setMembershipOpen] = useState(false);
    const social = useSocialPreview(manager);
    const shownTabs = social.phase === "ready"
        ? [...tabs.slice(0, 3), { key: "social" as const, title: "Social", icon: "people-outline" as const }, ...tabs.slice(3)] : tabs;
    useEffect(() => {
        if (tab === "social" && social.phase === "disabled") setTab("home");
    }, [tab, social.phase]);
    const selectTab = (next: Tab) => { setMembershipOpen(false); setTab(next); };
    useEffect(() => {
        const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
            if (membershipOpen) { setMembershipOpen(false); return true; }
            if (tab === "home") return false;
            setTab("home");
            return true;
        });
        return () => subscription.remove();
    }, [tab, membershipOpen]);
    return <View style={{ flex: 1 }}>
        <View style={s.header}>
            <Brand compact />
            <Pressable accessibilityRole="button" accessibilityLabel="Open account" onPress={() => selectTab("account")} style={s.avatar}><Icon name="person-outline" size={21} /></Pressable>
        </View>
        <View style={{ flex: 1 }}>
            {tab === "home" ? <Home manager={manager} user={user} go={selectTab} />
                : tab === "wardrobe" ? <Wardrobe manager={manager} />
                : tab === "stylist" ? <Stylist manager={manager} />
                : tab === "social" ? social.phase === "ready"
                    ? <SocialScreen key={social.epoch} manager={manager} epoch={social.epoch} />
                    : <Pending text="Verifying social preview…" />
                : membershipOpen ? <MembershipScreen manager={manager} onBack={() => setMembershipOpen(false)} />
                : <Account manager={manager} user={user} onOpenMembership={() => setMembershipOpen(true)} />}
        </View>
        <View accessibilityRole="tablist" style={s.tabs}>
            {shownTabs.map(item => <Pressable key={item.key} accessibilityRole="tab" accessibilityState={{ selected: tab === item.key }} accessibilityLabel={item.title}
                onPress={() => selectTab(item.key)} style={[s.tab, tab === item.key && s.selected]}>
                <Icon name={item.icon} tint={tab === item.key ? color.paleGold : color.muted} />
                <Copy style={[s.tabText, { color: tab === item.key ? color.paleGold : color.soft }]}>{item.title}</Copy>
            </Pressable>)}
        </View>
    </View>;
}
const s = StyleSheet.create({
    safe: { flex: 1, backgroundColor: color.black },
    setup: { flexGrow: 1, justifyContent: "center", padding: 24, gap: 16 },
    input: { minHeight: 54, borderColor: color.line, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, color: color.cream, backgroundColor: color.surface, fontSize: 16 },
    center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 20 },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: color.line },
    avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: color.line, justifyContent: "center", alignItems: "center" },
    tabs: { flexDirection: "row", paddingHorizontal: 10, paddingTop: 7, paddingBottom: 5, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.surface },
    tab: { flex: 1, minHeight: 61, alignItems: "center", justifyContent: "center", gap: 5, padding: 3, borderRadius: 12 },
    selected: { backgroundColor: "#302419" },
    tabText: { fontSize: 11, lineHeight: 16, textAlign: "center" },
});
