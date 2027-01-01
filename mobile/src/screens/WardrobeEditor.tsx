import { useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { WardrobeItem } from "../api/contracts";
import type { SessionManager } from "../api/session";
import { HttpError } from "../api/transport";
import { categories, wardrobeSeasons, isWardrobeItem, itemPath, makeDraft, validateDraft, type WardrobeDraft } from "../api/wardrobe";
import { Copy, Editorial, GoldButton, Panel, Problem } from "../components/Design";
import { color } from "../theme";

export const wardrobeLabel = (value: string) => value === "ALL" ? "All" : value.charAt(0).toUpperCase() + value.slice(1).toLowerCase().replaceAll("_", " ");

export function WardrobeChoices<T extends string>({ title, values, selected, choose, disabled }: {
    title: string; values: readonly T[]; selected: T; choose: (value: T) => void; disabled?: boolean;
}) {
    return <View style={{ gap: 8 }}>
        <Copy style={{ color: color.cream }}>{title}</Copy>
        <View style={s.choices}>{values.map(value => <Pressable key={value} accessibilityRole="button"
            accessibilityState={{ selected: value === selected, disabled: !!disabled }}
            accessibilityLabel={title + ": " + wardrobeLabel(value)} disabled={disabled}
            onPress={() => choose(value)} style={[s.choice, selected === value && s.on]}>
            <Copy style={{ color: selected === value ? color.paleGold : color.soft, fontSize: 13 }}>{wardrobeLabel(value)}</Copy>
        </Pressable>)}</View>
    </View>;
}

export function WardrobeEditor({ manager, item, close, saved }: {
    manager: SessionManager; item?: WardrobeItem; close: () => void; saved: (item: WardrobeItem) => void;
}) {
    const [draft, setDraft] = useState(() => makeDraft(item));
    const [busy, setBusy] = useState(false);
    const [uncertain, setUncertain] = useState(false);
    const [error, setError] = useState("");
    const locked = useRef(false);
    const [epoch] = useState(() => manager.captureSession());
    const field = <K extends keyof WardrobeDraft>(key: K, value: WardrobeDraft[K]) => {
        setDraft(current => ({ ...current, [key]: value })); setError("");
    };
    const exit = () => { if (!locked.current) close(); };
    async function save() {
        if (locked.current || uncertain) return;
        const validation = validateDraft(draft);
        if (!validation.ok) { setError(validation.message); return; }
        locked.current = true; setBusy(true); setError("");
        try {
            manager.assertSession(epoch);
            const result = await manager.request<WardrobeItem>(item ? itemPath(item.id) : "/wardrobe",
                { method: item ? "PUT" : "POST", body: validation.value });
            if (!isWardrobeItem(result) || (item && result.id !== item.id)) throw new Error("Unexpected wardrobe response.");
            saved(result);
        } catch (failure) {
            if (failure instanceof HttpError && [400, 422].includes(failure.status)) {
                setError("The server rejected these details. Check the fields and try again.");
            } else if (failure instanceof HttpError && [403, 404, 405].includes(failure.status)) {
                setUncertain(true); setError("This piece or editing endpoint is unavailable. Close and refresh your wardrobe.");
            } else {
                setUncertain(true); setError("The result is uncertain. Close and refresh your wardrobe before trying again to avoid duplicate entries.");
            }
        } finally { locked.current = false; setBusy(false); }
    }
    const disabled = busy || uncertain;
    return <Modal visible animationType="none" presentationStyle="fullScreen" onRequestClose={exit}>
        <SafeAreaView style={s.safe}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
                <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
                    <GoldButton secondary label="Close" icon="close-outline" onPress={exit} disabled={busy} />
                    <Editorial>{item ? "Refine your piece." : "Add to your collection."}</Editorial>
                    <Copy>{item ? "Update the details without changing your photo or wear history." : "Save the details first, then add your private photo."}</Copy>
                    <Panel>
                        <Field title="Piece name" value={draft.name} onChange={v => field("name", v)} maxLength={200} disabled={disabled} required />
                        <Field title="Brand" value={draft.brand} onChange={v => field("brand", v)} maxLength={100} disabled={disabled} />
                        <WardrobeChoices title="Category" values={categories} selected={draft.category} choose={v => field("category", v)} disabled={disabled} />
                        <Field title="Color" value={draft.color} onChange={v => field("color", v)} maxLength={100} disabled={disabled} />
                        <Field title="Size" value={draft.size} onChange={v => field("size", v)} maxLength={50} disabled={disabled} />
                        <WardrobeChoices title="Season" values={wardrobeSeasons} selected={draft.season} choose={v => field("season", v)} disabled={disabled} />
                    </Panel>
                    <Panel>
                        <Editorial style={{ fontSize: 25, lineHeight: 32 }}>Investment details.</Editorial>
                        <Field title="Purchase price (optional)" value={draft.price} onChange={v => field("price", v)} keyboardType="decimal-pad" maxLength={14} disabled={disabled} />
                        <Field title="Currency code (e.g. TRY)" value={draft.currency} onChange={v => field("currency", v.toUpperCase())} maxLength={3} disabled={disabled} uppercase />
                        <Field title="Purchase date (YYYY-MM-DD)" value={draft.purchaseDate} onChange={v => field("purchaseDate", v)} maxLength={10} disabled={disabled} />
                        <Copy style={{ fontSize: 13 }}>Price and currency are optional. They are used to calculate the cost per wear after you log usage.</Copy>
                    </Panel>
                    {!!error && <Problem text={error} />}
                    <GoldButton label={item ? "Save changes" : "Save piece"} icon="checkmark-outline" onPress={() => void save()} loading={busy} disabled={uncertain} />
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    </Modal>;
}
function Field({ title, value, onChange, maxLength, disabled, required, keyboardType, uppercase }: {
    title: string; value: string; onChange: (value: string) => void; maxLength: number; disabled: boolean;
    required?: boolean; keyboardType?: "decimal-pad"; uppercase?: boolean;
}) {
    return <View style={{ gap: 6 }}>
        <Copy style={{ color: color.cream }}>{title}{required ? " *" : ""}</Copy>
        <TextInput accessibilityLabel={title} style={s.input} value={value} onChangeText={onChange} editable={!disabled}
            maxLength={maxLength} autoCapitalize={uppercase ? "characters" : "sentences"} autoCorrect={false} keyboardType={keyboardType} />
    </View>;
}
const s = StyleSheet.create({
    safe: { flex: 1, backgroundColor: color.black },
    content: { padding: 22, paddingBottom: 36, gap: 16 },
    input: { minHeight: 52, padding: 12, color: color.cream, fontSize: 16, borderWidth: 1, borderColor: color.line, borderRadius: 10, backgroundColor: color.surface },
    choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    choice: { minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderRadius: 8, borderWidth: 1, borderColor: color.line },
    on: { backgroundColor: "#322719", borderColor: color.champagne },
});
