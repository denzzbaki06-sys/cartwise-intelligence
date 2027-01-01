import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { AccessibilityInfo, ActivityIndicator, Animated, AppState, Easing, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { isLoaded } from "expo-font";
import Ionicons from "@expo/vector-icons/Ionicons";
import { color } from "../theme";

export type IconName = ComponentProps<typeof Ionicons>["name"];
export const Icon = ({ name, size = 22, tint = color.champagne }: { name: IconName; size?: number; tint?: string }) =>
    <Ionicons name={name} size={size} color={tint} accessible={false} />;

export function Copy({ children, style, accessibilityRole }: { children: ReactNode; style?: StyleProp<TextStyle>; accessibilityRole?: "header" | "text" }) {
    return <Text accessibilityRole={accessibilityRole} style={[s.copy, isLoaded("DM") && { fontFamily: "DM" }, style]}>{children}</Text>;
}
export function Editorial({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
    return <Text accessibilityRole="header" style={[s.editorial, isLoaded("Playfair") && { fontFamily: "Playfair" }, style]}>{children}</Text>;
}
export function Brand({ compact = false }: { compact?: boolean }) {
    return <View style={s.brand} accessible accessibilityLabel="CartWise Intelligence">
        <View style={[s.mark, compact && s.markSmall]}><Editorial style={s.markText}>C</Editorial></View>
        <View>
            <Copy style={s.brandName}>CartWise</Copy>
            <Copy style={s.brandSub}>INTELLIGENCE</Copy>
        </View>
    </View>;
}
export function GoldButton({ label, onPress, disabled, loading, icon, secondary = false }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean; icon?: IconName; secondary?: boolean }) {
    return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
        disabled={disabled || loading} onPress={onPress} style={({ pressed }) => [s.button, secondary && s.buttonSecondary, (pressed || disabled || loading) && { opacity: 0.65 }]}>
        {loading ? <ActivityIndicator color={secondary ? color.champagne : color.black} /> : icon && <Icon name={icon} tint={secondary ? color.champagne : color.black} size={19} />}
        <Copy style={[s.buttonText, secondary && { color: color.cream }]}>{label}</Copy>
    </Pressable>;
}
export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
    return <View style={[s.panel, style]}>{children}</View>;
}
export function Pending({ text = "Curating your world…" }: { text?: string }) {
    return <View style={s.feedback} accessibilityLiveRegion="polite"><ActivityIndicator color={color.champagne} /><Copy>{text}</Copy></View>;
}
export function Problem({ text, retry }: { text: string; retry?: () => void }) {
    return <View style={s.feedback} accessibilityLiveRegion="polite">
        <Icon name="alert-circle-outline" tint={color.error} />
        <Copy style={{ textAlign: "center", color: color.error }}>{text}</Copy>
        {retry && <GoldButton label="Try again" onPress={retry} secondary />}
    </View>;
}
export function Empty({ icon, title, text }: { icon: IconName; title: string; text: string }) {
    return <Panel style={s.feedback}><Icon name={icon} size={30} /><Editorial style={{ fontSize: 24, textAlign: "center" }}>{title}</Editorial><Copy style={{ textAlign: "center" }}>{text}</Copy></Panel>;
}

export function FashionOrbit({ small = false }: { small?: boolean }) {
    const rotation = useRef(new Animated.Value(0)).current;
    // Fail safe to stillness until the accessibility preference is known.
    const [reduced, setReduced] = useState(true);
    const [foreground, setForeground] = useState(AppState.currentState === "active");
    useEffect(() => {
        let mounted = true;
        void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReduced(value); }).catch(() => {});
        const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
        const app = AppState.addEventListener("change", value => setForeground(value === "active"));
        return () => { mounted = false; motion.remove(); app.remove(); };
    }, []);
    useEffect(() => {
        rotation.stopAnimation();
        rotation.setValue(0);
        if (reduced || !foreground) return;
        const animation = Animated.loop(Animated.timing(rotation, { toValue: 1, duration: 16000, easing: Easing.linear, useNativeDriver: true, isInteraction: false }));
        animation.start();
        return () => animation.stop();
    }, [rotation, reduced, foreground]);
    const size = small ? 174 : 222;
    return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ alignSelf: "center", width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <View style={[s.orbit, { width: size, height: size, borderColor: "#6e5336" }]} />
        <View style={[s.orbit, { width: size * 0.77, height: size * 0.77, borderStyle: "dashed" }]} />
        <Animated.View style={[s.orbit, { width: size * 0.91, height: size * 0.91, borderColor: "transparent", transform: [{ rotate: rotation.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }]}>
            <View style={s.star} />
            <View style={s.starBottom} />
        </Animated.View>
        <LinearGradient colors={["#59452e", "#201b17", "#100e0c"]} style={[s.orbCore, { width: size * 0.51, height: size * 0.51 }]}>
            <Icon name="sparkles-outline" size={small ? 35 : 43} tint={color.paleGold} />
        </LinearGradient>
    </View>;
}

const s = StyleSheet.create({
    copy: { fontSize: 15, lineHeight: 22, color: color.soft },
    editorial: { fontSize: 38, lineHeight: 46, color: color.cream, fontWeight: "500" },
    brand: { flexDirection: "row", alignItems: "center", gap: 11 },
    mark: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: "rgba(243,238,229,0.48)", alignItems: "center", justifyContent: "center", backgroundColor: color.black },
    markSmall: { width: 38, height: 38 },
    markText: { fontSize: 24, lineHeight: 30, color: color.cream },
    brandName: { color: color.cream, fontSize: 20, fontWeight: "700", lineHeight: 24 },
    brandSub: { color: color.champagne, fontSize: 9, letterSpacing: 2.6, lineHeight: 15 },
    panel: { backgroundColor: color.card, borderWidth: 1, borderColor: color.line, borderRadius: 16, padding: 18, gap: 12 },
    button: { minHeight: 53, paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10, backgroundColor: color.champagne, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 },
    buttonSecondary: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.champagne },
    buttonText: { color: color.black, fontWeight: "700", fontSize: 15, textAlign: "center" },
    feedback: { alignItems: "center", justifyContent: "center", gap: 12, padding: 22 },
    orbit: { position: "absolute", borderWidth: 1, borderColor: "#3b3023", borderRadius: 200 },
    orbCore: { borderRadius: 150, borderWidth: 1, borderColor: "#b88e50", alignItems: "center", justifyContent: "center" },
    star: { position: "absolute", top: -2, alignSelf: "center", width: 7, height: 7, borderRadius: 4, backgroundColor: color.paleGold },
    starBottom: { position: "absolute", bottom: -2, alignSelf: "center", width: 4, height: 4, borderRadius: 2, backgroundColor: color.champagne },
});
