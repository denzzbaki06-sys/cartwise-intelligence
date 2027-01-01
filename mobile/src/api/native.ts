import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { createTransport, resolveApiBase } from "./transport";
import { createSessionManager } from "./session";

const KEY = "cartwise.refresh.v1";
const options: SecureStore.SecureStoreOptions = {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export function createNativeSession() {
    const base = resolveApiBase(process.env.EXPO_PUBLIC_API_URL, __DEV__, Platform.OS);
    return createSessionManager({
        read: () => SecureStore.getItemAsync(KEY, options),
        write: token => SecureStore.setItemAsync(KEY, token, options),
        remove: () => SecureStore.deleteItemAsync(KEY, options),
    }, createTransport(base));
}
