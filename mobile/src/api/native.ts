import * as SecureStore from "expo-secure-store";
import { fetch as expoFetch } from "expo/fetch";
import { Platform } from "react-native";
import { createTransport, resolveApiBase } from "./transport";
import { createSessionManager } from "./session";
import { scopedCredentialKey } from "./credentialScope";

const LEGACY_KEY = "cartwise.refresh.v1";
const options: SecureStore.SecureStoreOptions = {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export function createNativeSession(override?: string) {
    const base = resolveApiBase(override ?? process.env.EXPO_PUBLIC_API_URL, __DEV__, Platform.OS);
    const key = scopedCredentialKey(base);
    return createSessionManager({
        read: async () => {
            // Never migrate an unscoped credential to a potentially different server.
            await SecureStore.deleteItemAsync(LEGACY_KEY, options);
            return SecureStore.getItemAsync(key, options);
        },
        write: token => SecureStore.setItemAsync(key, token, options),
        remove: async () => {
            await SecureStore.deleteItemAsync(key, options);
            await SecureStore.deleteItemAsync(LEGACY_KEY, options);
        },
    }, createTransport(base, expoFetch));
}
