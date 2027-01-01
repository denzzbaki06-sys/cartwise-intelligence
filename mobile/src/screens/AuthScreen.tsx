import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { SessionManager } from "../api/session";
import { HttpError } from "../api/transport";
import { Brand, Copy, Editorial, FashionOrbit, GoldButton } from "../components/Design";
import { color } from "../theme";

export default function AuthScreen({ manager }: { manager: SessionManager }) {
    const [registering, setRegistering] = useState(false);
    const [firstName, setFirst] = useState("");
    const [lastName, setLast] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [notice, setNotice] = useState("");

    async function submit() {
        if (busy) return;
        setMessage("");
        setNotice("");
        if (!email.trim().includes("@") || !password || (registering && (!firstName.trim() || !lastName.trim() || password.length < 8))) {
            setMessage("Check your details. New passwords must have at least 8 characters.");
            return;
        }
        setBusy(true);
        try {
            if (registering) {
                await manager.register({ firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), password });
                setRegistering(false);
                setPassword("");
                setNotice("Account created. Sign in to continue.");
            } else {
                await manager.signIn(email.trim(), password);
            }
        } catch (error) {
            setMessage(error instanceof HttpError && error.status === 401 ? "Email or password is incorrect."
                : error instanceof HttpError && error.status === 409 ? "An account already exists for this email."
                : error instanceof HttpError && error.status === 400 ? "Check your details and try again."
                : "Unable to complete this request. Check your connection and try again.");
        } finally { setBusy(false); }
    }

    return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
            <Brand />
            <LinearGradient colors={["#241b10", "#100e0c", color.black]} style={s.hero}>
                <FashionOrbit />
                <Editorial style={{ fontSize: 38, lineHeight: 44 }}>Dress smarter.</Editorial>
                <Editorial style={{ color: color.champagne, fontSize: 38, lineHeight: 44 }}>Shop with intent.</Editorial>
                <Copy style={{ marginTop: 9 }}>Your wardrobe, your decisions, your personal style.</Copy>
            </LinearGradient>
            <View style={s.form}>
                <Editorial style={{ fontSize: 30, lineHeight: 38 }}>{registering ? "Create your account." : "Enter your world."}</Editorial>
                {registering && <>
                    <Field label="First name" value={firstName} onChange={setFirst} autoCapitalize="words" />
                    <Field label="Last name" value={lastName} onChange={setLast} autoCapitalize="words" />
                </>}
                <Field label="Email address" value={email} onChange={setEmail} keyboardType="email-address" autoCapitalize="none" />
                <Field label="Password" value={password} onChange={setPassword} secureTextEntry autoCapitalize="none" />
                {!!message && <Copy accessibilityRole="text" style={{ color: color.error }}>{message}</Copy>}
                {!!notice && <Copy style={{ color: color.paleGold }}>{notice}</Copy>}
                <GoldButton label={registering ? "Create account" : "Sign in"} onPress={() => void submit()} loading={busy} icon="arrow-forward-outline" />
                <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setRegistering(!registering); setMessage(""); setNotice(""); setPassword(""); }} style={s.switch}>
                    <Copy style={{ color: color.champagne, textAlign: "center" }}>{registering ? "Already have an account? Sign in" : "New to CartWise? Create an account"}</Copy>
                </Pressable>
            </View>
        </ScrollView>
    </KeyboardAvoidingView>;
}
function Field({ label, value, onChange, keyboardType, secureTextEntry, autoCapitalize }: {
    label: string; value: string; onChange: (value: string) => void; keyboardType?: "email-address";
    secureTextEntry?: boolean; autoCapitalize?: "none" | "words";
}) {
    return <View style={{ gap: 7 }}>
        <Copy style={{ color: color.cream, fontSize: 13 }}>{label}</Copy>
        <TextInput style={s.input} accessibilityLabel={label} value={value} onChangeText={onChange}
            keyboardType={keyboardType} secureTextEntry={secureTextEntry} autoCapitalize={autoCapitalize}
            autoCorrect={false} maxLength={keyboardType ? 255 : 100}
            placeholderTextColor={color.muted} />
    </View>;
}
const s = StyleSheet.create({
    content: { flexGrow: 1, padding: 24, paddingBottom: 40, gap: 24 },
    hero: { padding: 18, paddingBottom: 22, borderRadius: 20, borderWidth: 1, borderColor: color.line, overflow: "hidden" },
    form: { gap: 16 },
    input: { color: color.cream, fontSize: 16, minHeight: 54, paddingHorizontal: 14, paddingVertical: 13,
        backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, borderRadius: 9 },
    switch: { minHeight: 48, justifyContent: "center", padding: 6 },
});
