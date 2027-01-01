import { useRef, useState } from "react";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import type { WardrobeItem } from "../api/contracts";
import type { SessionManager } from "../api/session";
import { isWardrobeItem, itemPath, costPerWearLabel } from "../api/wardrobe";
import { Copy, Editorial, GoldButton, Icon, Panel, Problem } from "../components/Design";
import { color } from "../theme";
import { wardrobeLabel } from "./WardrobeEditor";

export function WardrobeDetail({ manager, item, close, edit, photo, onUpdated }: {
    manager: SessionManager; item: WardrobeItem; close: () => void; edit: () => void; photo: () => void;
    onUpdated: (item: WardrobeItem) => void;
}) {
    const [busy, setBusy] = useState(false), [confirm, setConfirm] = useState(false);
    const [notice, setNotice] = useState(""), [error, setError] = useState("");
    const [uncertain, setUncertain] = useState(false);
    const [epoch] = useState(() => manager.captureSession());
    const lock = useRef(false);
    const cost = costPerWearLabel(item);
    const exit = () => { if (!lock.current) close(); };
    async function wear() {
        if (lock.current || uncertain || !confirm) return;
        lock.current = true; setBusy(true); setNotice(""); setError("");
        try {
            manager.assertSession(epoch);
            const response = await manager.request<WardrobeItem>(itemPath(item.id) + "/wear", { method: "POST" });
            if (!isWardrobeItem(response) || response.id !== item.id || response.wearCount <= item.wearCount) throw new Error("Unexpected wear response.");
            onUpdated(response); setNotice("Wear logged in your wardrobe.");
        } catch {
            setUncertain(true);
            setError("We couldn't confirm the update. Close and refresh the wardrobe before logging again.");
        } finally { lock.current = false; setBusy(false); setConfirm(false); }
    }
    return <Modal visible animationType="none" presentationStyle="fullScreen" onRequestClose={exit}>
        <SafeAreaView style={s.safe}>
            <ScrollView contentContainerStyle={s.content}>
                <GoldButton secondary label="Close" icon="close-outline" onPress={exit} disabled={busy} />
                <LinearGradient colors={["#3d2c1b", "#16110e"]} style={s.hero}>
                    <Icon name="shirt-outline" size={34} />
                    <Copy style={{ color: color.champagne }}>{wardrobeLabel(item.category)} · {wardrobeLabel(item.season)}</Copy>
                    <Editorial>{item.name}</Editorial>
                    {!!item.brand && <Copy>{item.brand}</Copy>}
                    <GoldButton secondary label="View or update photo" icon="image-outline" onPress={photo} disabled={busy} />
                </LinearGradient>
                <Panel>
                    <Editorial style={s.sectionTitle}>Your rotation.</Editorial>
                    <View style={s.metrics}>
                        <View style={s.metric}><Editorial style={s.value}>{item.wearCount}</Editorial><Copy>Logged wears</Copy></View>
                        <View style={s.metric}><Editorial style={s.value}>{cost ?? "—"}</Editorial><Copy>Cost per wear</Copy></View>
                    </View>
                    <Copy>Last worn: {item.lastWornAt ?? "Not logged yet"}</Copy>
                    {!cost && <Copy style={{ fontSize: 13 }}>Cost per wear is available when a price, currency and at least one wear are recorded.</Copy>}
                    {confirm ? <>
                        <Copy>Record one additional wear for this piece?</Copy>
                        <GoldButton label="Confirm wear" icon="checkmark-outline" loading={busy} onPress={() => void wear()} />
                        <GoldButton secondary label="Cancel" disabled={busy} onPress={() => setConfirm(false)} />
                    </> : <GoldButton label="Log a wear" icon="calendar-outline" disabled={uncertain} onPress={() => { setConfirm(true); setNotice(""); }} />}
                    {!!notice && <View accessibilityLiveRegion="polite"><Copy style={{ color: color.paleGold }}>{notice}</Copy></View>}
                    {!!error && <Problem text={error} />}
                </Panel>
                <Panel>
                    <Editorial style={s.sectionTitle}>Piece details.</Editorial>
                    <Copy>Color: {item.color || "Not specified"}</Copy>
                    <Copy>Size: {item.size || "Not specified"}</Copy>
                    <Copy>Purchase date: {item.purchaseDate || "Not specified"}</Copy>
                    <Copy>Purchase price: {item.purchasePrice != null && item.currency ? item.currency + " " + item.purchasePrice.toFixed(2) : "Not specified"}</Copy>
                    <GoldButton secondary label="Edit details" icon="create-outline" onPress={edit} disabled={busy || uncertain} />
                </Panel>
            </ScrollView>
        </SafeAreaView>
    </Modal>;
}
const s = StyleSheet.create({
    safe: { flex: 1, backgroundColor: color.black },
    content: { padding: 22, paddingBottom: 36, gap: 16 },
    hero: { padding: 20, gap: 12, borderRadius: 18, borderWidth: 1, borderColor: color.line },
    sectionTitle: { fontSize: 26, lineHeight: 34 },
    metrics: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    metric: { flexGrow: 1, flexBasis: 110, padding: 12, borderWidth: 1, borderColor: color.line, borderRadius: 10 },
    value: { fontSize: 26, lineHeight: 34, color: color.paleGold },
});
