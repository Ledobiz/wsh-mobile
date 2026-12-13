import { File, type DownloadTask } from 'expo-file-system';
import * as Network from 'expo-network';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert } from 'react-native';

import { api, ApiError, phoneId } from '@/lib/api';
import { clearDownloadProgress, showDownloadProgress, showDownloadsDone } from '@/lib/download-notice';
import {
  deleteFile,
  diskSpace,
  downloadsSupported,
  emptyManifest,
  ensureDir,
  lessonFile,
  licenceStatus,
  readLicence,
  readManifest,
  removeStrayFiles,
  wipeAll,
  withExistingFiles,
  writeManifest,
  type Licence,
  type LicenceStatus,
  type Manifest,
  type ServerQuality,
} from '@/lib/offline';

import type { Course, Lesson } from './types';

/**
 * Saving lessons for offline (design screens 06, 07, 08 and 10).
 *
 * One lesson downloads at a time. Each download asks the website for a 10-minute address
 * and a fresh signed licence, then streams the MP4 into the app's private storage. With
 * "Wi‑Fi only" on, waiting lessons start once the phone is on Wi‑Fi. When online, the app
 * checks in so saved lessons stay playable, and deletes any the student has lost access to.
 */

export type ActiveDownload = {
  lessonId: string;
  courseId: string;
  quality: ServerQuality;
  status: 'queued' | 'downloading' | 'paused';
  bytes: number;
  written: number;
  startedAt?: number;
};

export type Phone = { id: string; name: string; platform: string; current: boolean; hasDownloads: boolean; lessons: number; bytes: number; lastSeenAt: string };

type Sizes = Record<string, { standard: number | null; hd: number | null }>;

type Value = {
  /** Courses with each lesson's saved / downloading state and size filled in. */
  courses: Course[];
  licence: LicenceStatus;
  active: ActiveDownload[];
  /** Download sizes in bytes, by lesson, once the sheet has asked for them. */
  sizes: Sizes;
  /** Why waiting lessons haven't started. */
  waitingFor: 'wifi' | 'internet' | null;
  usedBytes: number;
  space: { free: number; total: number };
  phones: Phone[] | null;
  loadSizes: (courseId: string) => Promise<void>;
  /** Queues lessons to save. Returns false if nothing was queued (a message was shown). */
  save: (courseId: string, lessonIds: string[], quality: ServerQuality) => boolean;
  pause: (lessonId: string) => void;
  resume: (lessonId: string) => void;
  pauseAll: () => void;
  cancel: (lessonId: string) => void;
  remove: (lessonIds: string[]) => void;
  /** Deletes every saved lesson on this phone and frees its place on the website. */
  removeAll: () => Promise<void>;
  /** Restarts the offline clock. Throws with a message to show. */
  checkIn: () => Promise<void>;
  /** The file to play, if the lesson is saved and the licence lets it play. */
  playableUri: (lessonId: string) => string | null;
  loadPhones: () => Promise<void>;
  /** Shows the phones holding saved lessons, with a way to remove one. */
  managePhones: () => Promise<void>;
};

const Ctx = createContext<Value | null>(null);

const MB = 1_000_000;
/** Kept free so the phone itself never runs out of room. */
const SPARE_BYTES = 200 * MB;
/** How often the app checks in by itself while online. */
const AUTO_CHECK_IN_MS = 60 * 60 * 1000;

const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');
const lessonsLabel = (n: number) => `${n} ${n === 1 ? 'lesson' : 'lessons'}`;

async function networkWait(wifiOnly: boolean): Promise<'wifi' | 'internet' | null> {
  const s = await Network.getNetworkStateAsync().catch(() => null);
  if (!s || s.isConnected === false || s.isInternetReachable === false) return 'internet';
  if (wifiOnly && s.type !== Network.NetworkStateType.WIFI && s.type !== Network.NetworkStateType.ETHERNET) return 'wifi';
  return null;
}

export function DownloadsProvider({ signedIn, userId, wifiOnly, courses, children }: { signedIn: boolean; userId: string; wifiOnly: boolean; courses: Course[]; children: ReactNode }) {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [active, setActive] = useState<ActiveDownload[]>([]);
  const [sizes, setSizes] = useState<Sizes>({});
  const [waitingFor, setWaitingFor] = useState<Value['waitingFor']>(null);
  const [phones, setPhones] = useState<Phone[] | null>(null);
  const [device, setDevice] = useState<string | null>(null);
  const [space, setSpace] = useState(diskSpace);
  // A tick so the licence (which depends on the time) is re-checked now and then.
  const [now, setNow] = useState(() => Date.now());

  const manifestRef = useRef(manifest);
  const activeRef = useRef(active);
  const wifiRef = useRef(wifiOnly);
  const coursesRef = useRef(courses);
  const tasks = useRef(new Map<string, DownloadTask>());
  const cancelled = useRef(new Set<string>());
  const running = useRef(false);
  const lastCheckIn = useRef(0);
  const pumpRef = useRef<() => Promise<void>>(async () => {});
  /** This round of downloads, for the phone's notification panel. */
  const round = useRef({ total: 0, done: 0, courseId: '' });
  const checkInRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    wifiRef.current = wifiOnly;
    coursesRef.current = courses;
  }, [wifiOnly, courses]);

  const commitManifest = useCallback((fn: (m: Manifest) => Manifest) => {
    const current = manifestRef.current;
    if (!current) return;
    const next = fn(current);
    manifestRef.current = next;
    setManifest(next);
    writeManifest(next);
  }, []);

  const commitActive = useCallback((fn: (a: ActiveDownload[]) => ActiveDownload[]) => {
    activeRef.current = fn(activeRef.current);
    setActive(activeRef.current);
  }, []);
  const patch = useCallback((id: string, p: Partial<ActiveDownload>) => commitActive((a) => a.map((x) => (x.lessonId === id ? { ...x, ...p } : x))), [commitActive]);

  const keepLicence = useCallback(
    (licence: Licence) => {
      if (!readLicence(licence)) return console.warn('[downloads] the website sent a licence the app could not check');
      commitManifest((m) => ({ ...m, licence, maxSeen: Math.max(m.maxSeen, Date.now()) }));
    },
    [commitManifest],
  );

  /* ---------- Opening for a student ---------- */

  useEffect(() => {
    if (!signedIn || !userId || !downloadsSupported) return;
    let live = true;
    (async () => {
      const [saved, id] = await Promise.all([readManifest(), phoneId()]);
      if (!live) return;
      // Files saved by another student on this phone can't be played by this one.
      if (saved && saved.userId !== userId) wipeAll();
      let m = saved && saved.userId === userId ? withExistingFiles(saved) : emptyManifest(userId);
      m = { ...m, maxSeen: Math.max(m.maxSeen, Date.now()) };
      removeStrayFiles(m, new Set());
      manifestRef.current = m;
      setManifest(m);
      writeManifest(m);
      setDevice(id);
      setSpace(diskSpace());
    })();
    return () => {
      live = false;
    };
  }, [signedIn, userId]);

  // Signing out stops downloads. Saved files stay, locked, for the same student.
  const [wasSignedIn, setWasSignedIn] = useState(signedIn);
  if (wasSignedIn !== signedIn) {
    setWasSignedIn(signedIn);
    if (!signedIn) {
      setActive([]);
      setManifest(null);
      setPhones(null);
    }
  }
  useEffect(() => {
    if (signedIn) return;
    for (const t of tasks.current.values()) t.cancel();
    tasks.current.clear();
    activeRef.current = [];
    manifestRef.current = null;
  }, [signedIn]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  /* ---------- Phone limit ---------- */

  const loadPhones = useCallback(async () => {
    const data = await api<{ devices: Phone[] }>('/devices');
    setPhones(data.devices);
  }, []);

  const removePhone = useCallback(async (phone: Phone) => {
    await api(`/devices/${phone.id}`, { method: 'DELETE' });
    setPhones((list) => list?.filter((x) => x.id !== phone.id) ?? null);
  }, []);

  /** "Lessons are saved on 2 phones": offers to remove one, then calls `then`. */
  const offerPhoneRemoval = useCallback(
    (others: Phone[], limit: number, then: () => void) => {
      const list = others.map((p) => `• ${p.name} · ${lessonsLabel(p.lessons)}`).join('\n');
      Alert.alert(
        `Lessons are saved on ${limit} phones`,
        `You can save lessons on ${limit} phones. Remove one to save lessons on this phone. It will be signed out and its saved lessons removed.\n\n${list}`,
        [
          ...others.slice(0, 2).map((p) => ({
            text: `Remove ${p.name}`,
            style: 'destructive' as const,
            onPress: () => {
              removePhone(p).then(then, (e) => Alert.alert("Couldn't remove that phone", messageOf(e)));
            },
          })),
          { text: 'Not now', style: 'cancel' as const },
        ],
      );
    },
    [removePhone],
  );

  /* ---------- Downloading ---------- */

  const finish = useCallback(
    (a: ActiveDownload, bytes: number) => {
      tasks.current.delete(a.lessonId);
      commitManifest((m) => ({
        ...m,
        lessons: { ...m.lessons, [a.lessonId]: { lessonId: a.lessonId, courseId: a.courseId, bytes, quality: a.quality, savedAt: new Date().toISOString() } },
      }));
      commitActive((list) => list.filter((x) => x.lessonId !== a.lessonId));
      round.current.done += 1;
      setSpace(diskSpace());
    },
    [commitActive, commitManifest],
  );

  const drop = useCallback(
    (id: string) => {
      tasks.current.get(id)?.cancel();
      tasks.current.delete(id);
      deleteFile(id);
      commitActive((list) => list.filter((x) => x.lessonId !== id));
    },
    [commitActive],
  );

  /** Downloads one lesson. 'stop' ends the queue for now (offline, or the phone limit). */
  const downloadOne = useCallback(
    async (a: ActiveDownload): Promise<'next' | 'stop'> => {
      const id = a.lessonId;
      let lastPatch = 0;
      const onProgress = ({ bytesWritten, totalBytes }: { bytesWritten: number; totalBytes: number }) => {
        const t = Date.now();
        if (t - lastPatch < 400) return;
        lastPatch = t;
        patch(id, { written: bytesWritten, ...(totalBytes > 0 ? { bytes: totalBytes } : {}) });
      };

      // A paused download carries on where it stopped, if its address still works.
      const paused = tasks.current.get(id);
      if (paused) {
        patch(id, { status: 'downloading' });
        try {
          const file = await paused.resumeAsync();
          if (file) finish(a, file.size || a.bytes);
          return 'next'; // saved, or paused again
        } catch {
          if (cancelled.current.has(id)) return 'next';
          tasks.current.delete(id);
          deleteFile(id); // start again with a fresh address
        }
      }

      patch(id, { status: 'downloading', written: 0, startedAt: Date.now() });
      let info: { url: string; bytes: number; licence: Licence };
      try {
        info = await api(`/lessons/${id}/download`, { body: { quality: a.quality } });
      } catch (e) {
        if (e instanceof ApiError && e.code === 'device_limit') {
          const waiting = activeRef.current;
          commitActive(() => []);
          const others = ((e.details?.devices ?? []) as Phone[]).filter((p) => !p.current);
          offerPhoneRemoval(others, e.details?.limit ?? 2, () => {
            // A place is free now: queue the same lessons again.
            commitActive(() => waiting.map((x) => ({ ...x, status: 'queued' as const, written: 0 })));
            void pumpRef.current();
          });
          return 'stop';
        }
        if (e instanceof ApiError && e.status === 0) {
          patch(id, { status: 'queued' });
          setWaitingFor('internet');
          return 'stop';
        }
        drop(id);
        Alert.alert("A lesson couldn't be saved", messageOf(e));
        return 'next';
      }
      keepLicence(info.licence);
      if (cancelled.current.has(id)) return 'next';

      try {
        ensureDir();
        const target = lessonFile(id);
        if (target.exists) target.delete();
        patch(id, { bytes: info.bytes });
        const task = File.createDownloadTask(info.url, target, { onProgress });
        tasks.current.set(id, task);
        const file = await task.downloadAsync();
        if (file) finish(a, file.size || info.bytes);
        return 'next'; // saved, or paused
      } catch (e) {
        tasks.current.delete(id);
        deleteFile(id);
        if (cancelled.current.has(id)) return 'next';
        const wait = await networkWait(wifiRef.current);
        if (wait) {
          // The connection dropped: try again when it's back.
          patch(id, { status: 'queued', written: 0 });
          setWaitingFor(wait);
          return 'stop';
        }
        console.warn('[downloads] failed', e);
        commitActive((list) => list.filter((x) => x.lessonId !== id));
        Alert.alert("A lesson couldn't be saved", 'The download stopped. Please try again.');
        return 'next';
      }
    },
    [commitActive, drop, finish, keepLicence, offerPhoneRemoval, patch],
  );

  const pump = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      for (;;) {
        const next = activeRef.current.find((x) => x.status === 'queued');
        if (!next) return setWaitingFor(null);
        const wait = await networkWait(wifiRef.current);
        setWaitingFor(wait);
        if (wait) return;
        if ((await downloadOne(next)) === 'stop') return;
      }
    } finally {
      running.current = false;
    }
  }, [downloadOne]);
  useEffect(() => {
    pumpRef.current = pump;
  }, [pump]);

  // Waiting lessons start when the phone gets the right connection, or Wi‑Fi only is turned off.
  const hasQueued = active.some((x) => x.status === 'queued');
  useEffect(() => {
    if (!hasQueued) return;
    void pumpRef.current();
    const sub = Network.addNetworkStateListener(() => void pumpRef.current());
    return () => sub.remove();
  }, [hasQueued, wifiOnly]);

  /* ---------- Check-in ---------- */

  const checkIn = useCallback(async () => {
    const m = manifestRef.current;
    if (!m) throw new Error('Please sign in again.');
    try {
      const data = await api<{ licence: Licence; revokedLessonIds: string[] }>('/licence/check-in', { body: { savedLessonIds: Object.keys(m.lessons) } });
      lastCheckIn.current = Date.now();
      keepLicence(data.licence);
      if (data.revokedLessonIds.length) {
        data.revokedLessonIds.forEach(deleteFile);
        commitManifest((x) => ({ ...x, lessons: Object.fromEntries(Object.entries(x.lessons).filter(([id]) => !data.revokedLessonIds.includes(id))) }));
      }
      setNow(Date.now());
    } catch (e) {
      if (e instanceof ApiError && e.code === 'device_limit') {
        const others = ((e.details?.devices ?? []) as Phone[]).filter((p) => !p.current);
        offerPhoneRemoval(others, e.details?.limit ?? 2, () => void checkInRef.current().catch(() => {}));
        throw new Error('Remove a phone to keep your saved lessons on this one.');
      }
      throw e;
    }
  }, [commitManifest, keepLicence, offerPhoneRemoval]);
  useEffect(() => {
    checkInRef.current = checkIn;
  }, [checkIn]);

  // While online, check in now and then so saved lessons never pause.
  const hasSaved = !!manifest && (Object.keys(manifest.lessons).length > 0 || !!manifest.licence);
  useEffect(() => {
    if (!signedIn || !hasSaved) return;
    const attempt = () => {
      if (Date.now() - lastCheckIn.current < AUTO_CHECK_IN_MS) return;
      lastCheckIn.current = Date.now(); // one try an hour, even if it fails
      void checkInRef.current().catch((e) => console.warn('[downloads] check-in failed', messageOf(e)));
    };
    attempt();
    const sub = Network.addNetworkStateListener((s) => {
      if (s.isConnected && s.isInternetReachable !== false) attempt();
    });
    return () => sub.remove();
  }, [signedIn, hasSaved]);

  /* ---------- The value screens use ---------- */

  const licence = useMemo<LicenceStatus>(() => (manifest ? licenceStatus(manifest, userId, device, now) : { kind: 'none' }), [manifest, userId, device, now]);

  // Show the downloads in the phone's notification panel too, so students can leave the app.
  const current = active.find((x) => x.status === 'downloading') ?? active[0];
  const progressPct = current?.bytes ? Math.min(100, Math.round((current.written / current.bytes) * 100)) : 0;
  const titleOf = useCallback((courseId: string) => coursesRef.current.find((c) => c.id === courseId)?.title ?? 'your lessons', []);
  useEffect(() => {
    const r = round.current;
    if (!active.length) {
      if (r.done > 0) void showDownloadsDone(r.done, titleOf(r.courseId));
      else void clearDownloadProgress();
      round.current = { total: 0, done: 0, courseId: '' };
      return;
    }
    if (active.every((x) => x.status === 'paused')) {
      void clearDownloadProgress();
      return;
    }
    const total = Math.max(r.total, r.done + active.length);
    void showDownloadProgress({ courseTitle: titleOf(current?.courseId ?? r.courseId), done: r.done, total, pct: progressPct, waitingFor });
  }, [active, current?.courseId, progressPct, waitingFor, titleOf]);

  const decorated = useMemo(() => {
    const saved = manifest?.lessons ?? {};
    const byId = new Map(active.map((x) => [x.lessonId, x]));
    const lesson = (l: Lesson): Lesson => {
      const s = saved[l.id];
      if (s) return { ...l, download: 'saved', sizeMb: s.bytes / MB };
      const a = byId.get(l.id);
      if (a)
        return {
          ...l,
          download: a.status === 'queued' ? 'queued' : 'downloading',
          downloadPaused: a.status === 'paused',
          downloadPct: a.bytes ? Math.min(100, Math.round((a.written / a.bytes) * 100)) : 0,
          sizeMb: a.bytes / MB,
        };
      const size = sizes[l.id]?.standard;
      return size ? { ...l, sizeMb: size / MB } : l;
    };
    return courses.map((c) => ({ ...c, modules: c.modules.map((m) => ({ ...m, lessons: m.lessons.map(lesson) })) }));
  }, [courses, manifest, active, sizes]);

  const value = useMemo<Value>(() => {
    const usedBytes = Object.values(manifest?.lessons ?? {}).reduce((n, l) => n + l.bytes, 0);
    return {
      courses: decorated,
      licence,
      active,
      sizes,
      waitingFor,
      usedBytes,
      space,
      phones,
      loadSizes: async (courseId) => {
        const data = await api<{ lessons: { id: string; standard: number | null; hd: number | null }[] }>(`/courses/${courseId}/download-sizes`);
        setSizes((s) => ({ ...s, ...Object.fromEntries(data.lessons.map((l) => [l.id, { standard: l.standard, hd: l.hd }])) }));
        setSpace(diskSpace());
      },
      save: (courseId, lessonIds, quality) => {
        if (!downloadsSupported) {
          Alert.alert('Saving lessons works in the phone app', 'Open Women Skills Hub on your phone to save lessons for offline.');
          return false;
        }
        const busy = new Set([...activeRef.current.map((x) => x.lessonId), ...Object.keys(manifestRef.current?.lessons ?? {})]);
        const fresh = lessonIds.filter((id) => !busy.has(id));
        if (!fresh.length) return false;
        const bytesOf = (id: string) => sizes[id]?.[quality] ?? sizes[id]?.standard ?? 0;
        const need = fresh.reduce((n, id) => n + bytesOf(id), 0) + activeRef.current.reduce((n, x) => n + Math.max(0, x.bytes - x.written), 0);
        const free = diskSpace().free;
        if (free && need + SPARE_BYTES > free) {
          Alert.alert('Not enough space on this phone', 'Free up some space, or save fewer lessons (one module at a time, or Standard quality).');
          return false;
        }
        cancelled.current = new Set([...cancelled.current].filter((id) => !fresh.includes(id)));
        if (!activeRef.current.length) round.current = { total: 0, done: 0, courseId };
        round.current.total += fresh.length;
        round.current.courseId = courseId;
        commitActive((list) => [...list, ...fresh.map((lessonId) => ({ lessonId, courseId, quality, status: 'queued' as const, bytes: bytesOf(lessonId), written: 0 }))]);
        void pumpRef.current();
        return true;
      },
      pause: (id) => {
        const t = tasks.current.get(id);
        if (t?.state === 'active') t.pause();
        patch(id, { status: 'paused' });
      },
      resume: (id) => {
        patch(id, { status: 'queued' });
        void pumpRef.current();
      },
      pauseAll: () => {
        for (const x of activeRef.current) {
          const t = tasks.current.get(x.lessonId);
          if (t?.state === 'active') t.pause();
        }
        commitActive((list) => list.map((x) => ({ ...x, status: 'paused' as const })));
      },
      cancel: (id) => {
        cancelled.current.add(id);
        drop(id);
      },
      remove: (ids) => {
        ids.forEach(deleteFile);
        commitManifest((m) => ({ ...m, lessons: Object.fromEntries(Object.entries(m.lessons).filter(([id]) => !ids.includes(id))) }));
        setSpace(diskSpace());
      },
      removeAll: async () => {
        for (const x of activeRef.current) {
          cancelled.current.add(x.lessonId);
          drop(x.lessonId);
        }
        Object.keys(manifestRef.current?.lessons ?? {}).forEach(deleteFile);
        commitManifest((m) => ({ ...m, lessons: {} }));
        setSpace(diskSpace());
        // Frees this phone's place, so another phone can save lessons.
        try {
          const data = await api<{ devices: Phone[] }>('/devices');
          const me = data.devices.find((d) => d.current);
          if (me?.hasDownloads) await api(`/devices/${me.id}`, { method: 'DELETE' });
          setPhones(data.devices.map((d) => (d.current ? { ...d, hasDownloads: false, lessons: 0, bytes: 0 } : d)));
        } catch (e) {
          console.warn('[downloads] place not freed on the website', messageOf(e));
        }
      },
      checkIn,
      playableUri: (id) => (manifest?.lessons[id] && licence.kind === 'ok' ? lessonFile(id).uri : null),
      loadPhones,
      managePhones: async () => {
        let list: Phone[];
        let limit = 2;
        try {
          const data = await api<{ devices: Phone[]; limit: number }>('/devices');
          list = data.devices;
          limit = data.limit;
          setPhones(list);
        } catch (e) {
          return Alert.alert("Couldn't load your phones", messageOf(e));
        }
        const saving = list.filter((p) => p.hasDownloads);
        const others = saving.filter((p) => !p.current);
        const lines = saving.map((p) => `• ${p.name}${p.current ? ' (this phone)' : ''} · ${lessonsLabel(p.lessons)}`).join('\n');
        Alert.alert(
          'Phones with saved lessons',
          `${saving.length} of ${limit} phones${lines ? `\n\n${lines}` : ''}\n\nRemoving a phone signs it out and removes its saved lessons.`,
          [
            ...others.slice(0, 2).map((p) => ({
              text: `Remove ${p.name}`,
              style: 'destructive' as const,
              onPress: () => {
                removePhone(p).catch((e) => Alert.alert("Couldn't remove that phone", messageOf(e)));
              },
            })),
            { text: 'Close', style: 'cancel' as const },
          ],
        );
      },
    };
  }, [decorated, licence, active, sizes, waitingFor, space, phones, manifest, checkIn, commitActive, commitManifest, drop, loadPhones, patch, removePhone]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Null outside the provider. */
export const useDownloadsOptional = () => useContext(Ctx);

export function useDownloads() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useDownloads must be used inside <DownloadsProvider>');
  return v;
}

export function formatBytes(bytes: number) {
  const mb = bytes / MB;
  if (mb >= 1000) return `${(mb / 1000).toFixed(1)} GB`;
  return `${mb > 0 && mb < 1 ? 1 : Math.round(mb)} MB`;
}

/** "about 2 min" left, from the speed so far. */
export function timeLeft(a: ActiveDownload) {
  if (!a.startedAt || !a.written) return null;
  const perMs = a.written / Math.max(1, Date.now() - a.startedAt);
  const mins = Math.ceil((a.bytes - a.written) / perMs / 60_000);
  return mins <= 1 ? 'under a minute' : `about ${mins} min`;
}
