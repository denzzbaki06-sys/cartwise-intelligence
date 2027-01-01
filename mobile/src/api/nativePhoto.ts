import * as Picker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { isOwnedPhotoCacheUri, MAX_IMAGE_BYTES } from "./media";

type Source = "camera" | "library";
export type PhotoDraft = { uri: string; byteSize: number; form(): FormData; dispose(): void };
export class CameraPermissionError extends Error {}
export class PhotoSizeError extends Error {}

function removeOwned(uri: string, source: "picker" | "manipulator") {
    try {
        if (!isOwnedPhotoCacheUri(uri, Paths.cache.uri, source)) return;
        const file = new File(uri);
        if (file.exists) file.delete();
    } catch { /* cache cleanup is best effort, never delete an original */ }
}

// Android can recreate the activity while a picker is open. A recovered
// result has no trustworthy live session/item lease, so discard it rather
// than uploading it after an account change.
export async function discardAbandonedPickerResult() {
    if (Platform.OS !== "android") return;
    try {
        const result = await Picker.getPendingResultAsync();
        if (result && "assets" in result && result.assets) {
            for (const asset of result.assets) removeOwned(asset.uri, "picker");
        }
    } catch { /* no upload, no permission prompt during startup */ }
}

export async function pickPhoto(source: Source): Promise<PhotoDraft | null> {
    if (source === "camera") {
        const permission = await Picker.requestCameraPermissionsAsync();
        if (!permission.granted) throw new CameraPermissionError("Camera permission was not granted.");
    }
    // The system photo picker selects one image without broad library access.
    const options: Picker.ImagePickerOptions = {
        mediaTypes: ["images"], allowsMultipleSelection: false,
        allowsEditing: false, exif: false, base64: false, quality: 1,
    };
    const result = source === "camera" ? await Picker.launchCameraAsync(options) : await Picker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets.length) return null;

    const asset = result.assets[0];
    let outputUri: string | null = null;
    let success = false;
    let context: ReturnType<typeof ImageManipulator.manipulate> | null = null;
    let rendered: Awaited<ReturnType<ReturnType<typeof ImageManipulator.manipulate>["renderAsync"]>> | null = null;
    try {
        if (!Number.isFinite(asset.width) || !Number.isFinite(asset.height) || asset.width < 1 || asset.height < 1
            || asset.width * asset.height > 50_000_000 || (asset.fileSize ?? 0) > 25 * 1024 * 1024) {
            throw new PhotoSizeError("Choose an image under 25 MB and 50 megapixels.");
        }
        context = ImageManipulator.manipulate(asset.uri);
        if (Math.max(asset.width, asset.height) > 1800) {
            context.resize(asset.width >= asset.height ? { width: 1800 } : { height: 1800 });
        }
        rendered = await context.renderAsync();
        const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.82, base64: false });
        outputUri = saved.uri;
        if (!isOwnedPhotoCacheUri(saved.uri, Paths.cache.uri, "manipulator")) {
            throw new Error("Unexpected photo cache location.");
        }
        const file = new File(saved.uri);
        if (!file.exists || file.size <= 0 || file.size > MAX_IMAGE_BYTES || file.type !== "image/jpeg") {
            throw new PhotoSizeError("Prepared photo must be JPEG and at most 5 MB.");
        }
        const byteSize = file.size;
        success = true;
        return {
            uri: saved.uri,
            byteSize,
            form() {
                if (!file.exists || file.size <= 0 || file.size > MAX_IMAGE_BYTES || file.type !== "image/jpeg") {
                    throw new Error("The prepared photo is no longer available.");
                }
                const form = new FormData();
                // Expo fetch supports File (Blob interface) in multipart FormData.
                form.append("file", file);
                return form;
            },
            dispose: () => removeOwned(saved.uri, "manipulator"),
        };
    } finally {
        try { rendered?.release(); } catch { /* native object cleanup */ }
        try { context?.release(); } catch { /* native object cleanup */ }
        removeOwned(asset.uri, "picker");
        if (!success && outputUri) removeOwned(outputUri, "manipulator");
    }
}
