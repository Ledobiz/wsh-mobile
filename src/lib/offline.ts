import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import nacl from 'tweetnacl';

/**
 * Saved lessons on this phone.
 *
 * Video files live in the app's private storage (`wsh-lessons/`), which other apps, the
 * gallery and the Files app can't open. A small list of what is saved (`wsh-downloads.json`)
 * sits next to them, with the latest offline licence from the website.
 *
 * The licence is signed by the website (Ed25519). The app checks it with the public key
 * below, so the date it may play until can't be edited on the phone. Turning the phone's
 * clock back is caught by remembering the latest time the app has seen.
 */

/** Matches MOBILE_LICENCE_PRIVATE_KEY on the website. Public: it can only check, not sign. */
const LICENCE_PUBLIC_KEY = '52Ecs+Z2MYzg3ga6dd7vDS2j+X9Da8w4ciVvs/TpawQ=';
/** Small clock differences (a phone a few minutes behind) are fine. */
const CLOCK_SLACK_MS = 10 * 60 * 1000;

/** Days saved lessons play offline after a check-in (the website decides; this is for wording). */
export const OFFLINE_DAYS = 60;

export const downloadsSupported = Platform.OS !== 'web';

export type ServerQuality = 'standard' | 'hd';
export type Licence = { payload: string; signature: string; validUntil: string };

export type SavedFile = {
  lessonId: string;
  courseId: string;
  bytes: number;
  quality: ServerQuality;
  savedAt: string;
};

export type Manifest = {
  /** The student the files belong to. Another student signing in can't play them. */
  userId: string;
  licence: Licence | null;
  /** The latest time the app has seen, to notice a clock turned back. */
  maxSeen: number;
  lessons: Record<string, SavedFile>;
};

export const emptyManifest = (userId: string): Manifest => ({ userId, licence: null, maxSeen: 0, lessons: {} });

const dir = () => new Directory(Paths.document, 'wsh-lessons');
const manifestFile = () => new File(Paths.document, 'wsh-downloads.json');

export function ensureDir() {
  const d = dir();
  if (!d.exists) d.create({ intermediates: true });
  return d;
}

export const lessonFile = (lessonId: string) => new File(dir(), `${lessonId}.mp4`);

export async function readManifest(): Promise<Manifest | null> {
  if (!downloadsSupported) return null;
  try {
    const f = manifestFile();
    return f.exists ? (JSON.parse(await f.text()) as Manifest) : null;
  } catch {
    return null;
  }
}

export function writeManifest(m: Manifest) {
  if (!downloadsSupported) return;
  try {
    const f = manifestFile();
    if (!f.exists) f.create();
    f.write(JSON.stringify(m));
  } catch (e) {
    console.warn('[offline] list of saved lessons not written', e);
  }
}

export function deleteFile(lessonId: string) {
  try {
    const f = lessonFile(lessonId);
    if (f.exists) f.delete();
  } catch {
    // Already gone.
  }
}

/** Removes files that aren't in the list (a download cut short, or a crash mid-save). */
export function removeStrayFiles(m: Manifest, keep: Set<string>) {
  try {
    for (const item of ensureDir().list()) {
      const id = item.name.replace(/\.mp4$/, '');
      if (item instanceof File && !m.lessons[id] && !keep.has(id)) item.delete();
    }
  } catch {
    // Nothing to tidy.
  }
}

/** Drops list entries whose file has gone (e.g. the phone cleared space). */
export function withExistingFiles(m: Manifest): Manifest {
  const lessons = Object.fromEntries(Object.entries(m.lessons).filter(([id]) => lessonFile(id).exists));
  return { ...m, lessons };
}

export function wipeAll() {
  if (!downloadsSupported) return;
  try {
    const d = dir();
    if (d.exists) d.delete();
    const f = manifestFile();
    if (f.exists) f.delete();
  } catch {
    // Nothing saved.
  }
}

export function diskSpace() {
  try {
    return { free: Paths.availableDiskSpace, total: Paths.totalDiskSpace };
  } catch {
    return { free: 0, total: 0 };
  }
}

/* ---------- Licence ---------- */

const bytesOf = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
const utf8 = (s: string) => (typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s) : Uint8Array.from(s, (c) => c.charCodeAt(0)));

type Payload = { v: number; userId: string; deviceId: string; checkedInAt: string; validUntil: string };

/** The licence's contents, only if the website's signature is genuine. */
export function readLicence(licence: Licence | null): Payload | null {
  if (!licence) return null;
  try {
    const ok = nacl.sign.detached.verify(utf8(licence.payload), bytesOf(licence.signature), bytesOf(LICENCE_PUBLIC_KEY));
    return ok ? (JSON.parse(licence.payload) as Payload) : null;
  } catch {
    return null;
  }
}

export type LicenceStatus =
  | { kind: 'ok'; validUntil: Date; checkedInAt: Date; daysLeft: number }
  /** Too long without a check-in: saved lessons pause until the phone goes online. */
  | { kind: 'expired'; validUntil: Date; checkedInAt: Date }
  /** The phone's clock is earlier than a time the app has already seen. */
  | { kind: 'clock' }
  /** No genuine licence for this student on this phone. */
  | { kind: 'none' };

const DAY = 24 * 60 * 60 * 1000;

export function licenceStatus(m: Manifest | null, userId: string, deviceId: string | null, now = Date.now()): LicenceStatus {
  const p = m && m.userId === userId ? readLicence(m.licence) : null;
  if (!p || p.userId !== userId || (deviceId && p.deviceId !== deviceId)) return { kind: 'none' };
  const checkedInAt = new Date(p.checkedInAt);
  const validUntil = new Date(p.validUntil);
  if (now < Math.max(m!.maxSeen, checkedInAt.getTime()) - CLOCK_SLACK_MS) return { kind: 'clock' };
  if (now >= validUntil.getTime()) return { kind: 'expired', validUntil, checkedInAt };
  return { kind: 'ok', validUntil, checkedInAt, daysLeft: Math.max(0, Math.ceil((validUntil.getTime() - now) / DAY)) };
}

export const offlineMessage = (s: LicenceStatus) =>
  s.kind === 'clock'
    ? "Your phone's date looks wrong. Set the correct date and time to play saved lessons."
    : s.kind === 'expired'
      ? 'Saved lessons are paused. Go online for a few seconds to check in and keep watching.'
      : 'Go online once to unlock your saved lessons on this phone.';
