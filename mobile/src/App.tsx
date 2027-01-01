import { useEffect, useState, useSyncExternalStore } from "react";
import { BackHandler, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { PlayfairDisplay_500Medium } from "@expo-google-fonts/playfair-display/500Medium";
import { createNativeSession } from "./api/native";
import type { SessionManager } from "./api/session";
import type { User } from "./api/contracts";
import { Brand, Copy, GoldButton, Icon, Pending, Problem, type IconName } from "./components/Design";
import AuthScreen from "./screens/AuthScreen";
import { Account, Home, Stylist, Wardrobe, type Tab } from "./screens/Workspace";
import { color } from "./theme";

export default function App() {
    const [fonts, fontError] = useFonts({ DM: DMSans_400Regular, Playfair: PlayfairDisplay_500Medium });
    const [manager] = useState<SessionManager | null>(() => {
        try { return createNativeSession(); } catch { return null; }
    });
    return <SafeAreaProvider>
        <SafeAreaView style={s.safe}>
            <StatusBar style="light" />
            {!fonts && !fontError ? <View style={s.center}><Pending text="Opening CartWise…" /></View>
                : !manager ? <View style={s.center}><Brand /><Problem text="A valid CartWise API address is required. Release builds require HTTPS. Configure EXPO_PUBLIC_API_URL and restart the app." /></View>
                : <SessionRoot manager={manager} />}
        </SafeAreaView>
    </SafeAreaProvider>;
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
    useEffect(() => {
        const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
            if (tab === "home") return false;
            setTab("home");
            return true;
        });
        return () => subscription.remove();
    }, [tab]);
    return <View style={{ flex: 1 }}>
        <View style={s.header}>
            <Brand compact />
            <Pressable accessibilityRole="button" accessibilityLabel="Open account" onPress={() => setTab("account")} style={s.avatar}><Icon name="person-outline" size={21} /></Pressable>
        </View>
        <View style={{ flex: 1 }}>
            {tab === "home" ? <Home manager={manager} user={user} go={setTab} />
                : tab === "wardrobe" ? <Wardrobe manager={manager} />
                : tab === "stylist" ? <Stylist manager={manager} />
                : <Account manager={manager} user={user} />}
        </View>
        <View accessibilityRole="tablist" style={s.tabs}>
            {tabs.map(item => <Pressable key={item.key} accessibilityRole="tab" accessibilityState={{ selected: tab === item.key }} accessibilityLabel={item.title}
                onPress={() => setTab(item.key)} style={[s.tab, tab === item.key && s.selected]}>
                <Icon name={item.icon} tint={tab === item.key ? color.paleGold : color.muted} />
                <Copy style={[s.tabText, { color: tab === item.key ? color.paleGold : color.soft }]}>{item.title}</Copy>
            </Pressable>)}
        </View>
    </View>;
}
const s = StyleSheet.create({
    safe: { flex: 1, backgroundColor: color.black },
    center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 20 },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: color.line },
    avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: color.line, justifyContent: "center", alignItems: "center" },
    tabs: { flexDirection: "row", paddingHorizontal: 10, paddingTop: 7, paddingBottom: 5, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.surface },
    tab: { flex: 1, minHeight: 61, alignItems: "center", justifyContent: "center", gap: 5, padding: 3, borderRadius: 12 },
    selected: { backgroundColor: "#302419" },
    tabText: { fontSize: 11, lineHeight: 16, textAlign: "center" },
});
