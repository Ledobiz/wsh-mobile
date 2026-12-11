import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Small encrypted key–value storage for the session. On phones it uses the iOS Keychain /
 * Android Keystore. The web preview (development only) has no secure store, so it uses
 * the browser's localStorage there.
 */
const web = Platform.OS === 'web';

export const secure = {
  get: async (key: string): Promise<string | null> =>
    web ? globalThis.localStorage?.getItem(key) ?? null : SecureStore.getItemAsync(key),
  set: async (key: string, value: string) =>
    web ? globalThis.localStorage?.setItem(key, value) : SecureStore.setItemAsync(key, value),
  remove: async (key: string) => (web ? globalThis.localStorage?.removeItem(key) : SecureStore.deleteItemAsync(key)),
};
