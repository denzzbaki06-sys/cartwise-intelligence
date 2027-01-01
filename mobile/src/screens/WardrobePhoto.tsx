import { useEffect, useRef, useState } from "react";
import { Image, Modal, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { WardrobeItem } from "../api/contracts";
import type { SessionManager } from "../api/session";
import { privateMediaPath } from "../api/media";
import { CameraPermissionError, PhotoSizeError, pickPhoto, type PhotoDraft } from "../api/nativePhoto";
import { HttpError } from "../api/transport";
import { Copy, Editorial, Empty, GoldButton, Pending, Problem } from "../components/Design";
import { color } from "../theme";

export function WardrobePhoto({ manager, item, close, onUpdated }: {
    manager: SessionManager; item: WardrobeItem; close: () => void; onUpdated: (item: WardrobeItem) => void;
}) {
    const path = privateMediaPath(item.imageUrl);
    const [photo, setPhoto] = useState<string | null>(null);
    const [photoError, setPhotoError] = useState(false);
    const [revision, setRevision] = useState(0);
    const [draft, setDraft] = useState<PhotoDraft | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const lease = useRef<number | null>(null);
    const mounted = useRef(true);
    const draftRef = useRef<PhotoDraft | null>(null);
    const working = useRef(false);

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
            if (!working.current) { draftRef.current?.dispose(); draftRef.current = null; }
        };
    }, []);
    useEffect(() => {
        let current = true;
        setPhoto(null); setPhotoError(false);
        if (path) {
            void manager.privateImage(path).then(value => { if (current) setPhoto(value); })
                .catch(() => { if (current) setPhotoError(true); });
        }
        return () => { current = false; };
    }, [manager, path, revision]);

    function discard() {
        draftRef.current?.dispose();
        draftRef.current = null;
        lease.current = null;
        setDraft(null);
    }
    function closePanel() {
        if (working.current) return;
        discard();
        setPhoto(null);
        close();
    }
    async function select(source: "camera" | "library") {
        if (working.current) return;
        working.current = true; setBusy(true); setError(""); setNotice("");
        discard();
        let prepared: PhotoDraft | null = null;
        try {
            const epoch = manager.captureSession();
            prepared = await pickPhoto(source);
            manager.assertSession(epoch);
            if (!mounted.current || !prepared) return;
            draftRef.current = prepared; lease.current = epoch; setDraft(prepared);
            prepared = null;
        } catch (failure) {
            if (mounted.current) setError(failure instanceof CameraPermissionError
                ? "Camera permission was denied. Choose a photo from your library or allow camera access in Settings."
                : failure instanceof PhotoSizeError ? failure.message : "The photo could not be prepared. Try another image.");
        } finally {
            prepared?.dispose();
            working.current = false;
            if (mounted.current) setBusy(false);
            else { draftRef.current?.dispose(); draftRef.current = null; }
        }
    }
    async function upload() {
        const selected = draftRef.current;
        const epoch = lease.current;
        if (!selected || epoch === null || working.current) return;
        working.current = true; setBusy(true); setError("");
        try {
            manager.assertSession(epoch);
            const updated = await manager.uploadPhoto(item.id, selected.form(), epoch);
            if (!mounted.current) return;
            if (updated.id !== item.id || !privateMediaPath(updated.imageUrl)) throw new Error("Unexpected upload response.");
            discard();
            setNotice("Photo saved to your private wardrobe.");
            onUpdated(updated);
        } catch (failure) {
            if (mounted.current) setError(failure instanceof HttpError && [403, 404].includes(failure.status)
                ? "This piece is no longer available to your account."
                : "The photo could not be saved. Refresh the item to check its current image before retrying.");
        } finally {
            // The staged JPEG is removed even when an upload fails. Re-pick
            // deliberately before retrying an operation with uncertain outcome.
            selected.dispose();
            draftRef.current = null; lease.current = null;
            working.current = false;
            if (mounted.current) { setDraft(null); setBusy(false); setRevision(value => value + 1); }
        }
    }
    return <Modal visible animationType="none" onRequestClose={closePanel} presentationStyle="fullScreen">
        <SafeAreaView style={s.safe}>
            <ScrollView contentContainerStyle={s.content}>
                <GoldButton secondary label="Close photo" icon="close-outline" disabled={busy} onPress={closePanel} />
                <Editorial style={{ fontSize: 32, lineHeight: 40 }}>{item.name}</Editorial>
                {draft ? <Image source={{ uri: draft.uri }} style={s.image} resizeMode="contain" accessibilityLabel="Selected photo preview" />
                    : photo ? <Image source={{ uri: photo }} style={s.image} resizeMode="contain" accessibilityLabel={item.name + " private wardrobe photo"} onError={() => { setPhoto(null); setPhotoError(true); }} />
                    : photoError ? <Problem text="Private photo unavailable. It may have been replaced or removed." retry={() => setRevision(value => value + 1)} />
                    : path ? <Pending text="Loading your private photo…" />
                    : <Empty icon="image-outline" title="No private photo." text={item.imageUrl ? "External photos are not loaded automatically. Add a private photo instead." : "Choose a photo of this piece."} />}
                {draft ? <>
                    <Copy style={{ color: color.cream }}>Ready to upload · {(draft.byteSize / 1024 / 1024).toFixed(2)} MB</Copy>
                    <Copy>This photo will be sent to your account on your CartWise server and will replace the current photo. No third-party AI processing is used.</Copy>
                    <GoldButton label="Upload private photo" icon="cloud-upload-outline" loading={busy} onPress={() => void upload()} />
                    <GoldButton secondary label="Discard selection" disabled={busy} onPress={discard} />
                </> : <>
                    <Copy>Choose a photo from your library or take one. Nothing is uploaded until you confirm the preview.</Copy>
                    <GoldButton label="Choose from library" icon="images-outline" disabled={busy} onPress={() => void select("library")} />
                    <GoldButton secondary label="Take photo" icon="camera-outline" disabled={busy} onPress={() => void select("camera")} />
                </>}
                {busy && !draft && <Pending text="Preparing photo…" />}
                {!!error && <Problem text={error} />}
                {!!notice && <Copy style={{ color: color.paleGold }}>{notice}</Copy>}
            </ScrollView>
        </SafeAreaView>
    </Modal>;
}
const s = StyleSheet.create({
    safe: { flex: 1, backgroundColor: color.black },
    content: { padding: 22, paddingBottom: 36, gap: 16 },
    image: { width: "100%", aspectRatio: 4 / 5, borderRadius: 16, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface },
});
