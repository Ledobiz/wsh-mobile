import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/**
 * The last course data the student saw, kept on the phone so the app opens with their
 * courses even without internet. Removed on sign-out.
 */
const NAME = 'wsh-courses.json';
const web = Platform.OS === 'web';

export async function readCache<T>(): Promise<T | null> {
  try {
    if (web) {
      const raw = globalThis.localStorage?.getItem(NAME);
      return raw ? (JSON.parse(raw) as T) : null;
    }
    const file = new File(Paths.document, NAME);
    return file.exists ? (JSON.parse(await file.text()) as T) : null;
  } catch {
    return null;
  }
}

export function writeCache(value: unknown) {
  try {
    if (web) return globalThis.localStorage?.setItem(NAME, JSON.stringify(value));
    const file = new File(Paths.document, NAME);
    if (!file.exists) file.create();
    file.write(JSON.stringify(value));
  } catch {
    // A missing cache only means the next start needs internet.
  }
}

export function clearCache() {
  try {
    if (web) return globalThis.localStorage?.removeItem(NAME);
    const file = new File(Paths.document, NAME);
    if (file.exists) file.delete();
  } catch {
    // Nothing to remove.
  }
}
