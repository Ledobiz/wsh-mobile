import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { api, ApiError, restoreSession, setSessionEndedHandler, signInWithPassword, signOutSession, type ApiUser } from '@/lib/api';
import { clearCache, readCache, writeCache } from '@/lib/cache';
import { openSite } from '@/lib/links';
import { uploadAll, type UploadedAsset, type UploadSource } from '@/lib/uploads';

import { DownloadsProvider, useDownloadsOptional } from './downloads';
import type { ApiCourse, ApiHome, ApiNote, ApiNotification, ApiProgress, ApiReview } from './api-types';
import { noteTimestamp, noteWhen, toCourse, toNote, toNotification, toPractical, toStudent } from './mappers';
import type { AppNotification, Course, Lesson, Note, Practical, Student } from './types';

export type VideoQuality = 'standard' | 'high';

type Home = { continueCourseId: string | null; lessonsDoneThisWeek: number; practicals: Practical[] };

/** Data kept on the phone, so the app opens with it even offline. */
type Cached = { courses: Course[]; home: Home; notes?: Note[]; notifications?: AppNotification[]; reviews?: ApiReview[] };

type State = {
  /** False until the saved session (if any) has been read at start-up. */
  restored: boolean;
  signedIn: boolean;
  student: Student;
  courses: Course[];
  home: Home;
  /** Newest first. Notes written offline have `pendingSync` until they reach the website. */
  notes: Note[];
  notifications: AppNotification[];
  /** The student's own course reviews. */
  reviews: ApiReview[];
  /** Set when the latest load from the website failed (e.g. no internet). */
  loadError: string | null;
  wifiOnly: boolean;
  quality: VideoQuality;
};

export type ReviewDraft = { rating: number; comment: string; anonymous: boolean; /** Photo addresses: ones already on the review, or newly picked files. */ photos: string[] };

export type CertificateDraft = { name: string; signaturePng: string; files: UploadedAsset[] };

type Actions = {
  /** Signs in with the website account. Throws ApiError with a message to show. */
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
  /** Deletes the account on the website, then signs out here. Throws with a message to show. */
  deleteAccount: () => Promise<void>;
  /** Reloads everything from the website, sending notes written offline first. */
  refresh: () => Promise<void>;
  setWifiOnly: (v: boolean) => void;
  setQuality: (q: VideoQuality) => void;
  markAllRead: () => void;
  /** Reviews a course, or updates the student's review of it. Throws with a message to show. */
  submitReview: (courseId: string, draft: ReviewDraft) => Promise<void>;
  /** Sends a certificate request with already-uploaded practicals. Throws with a message to show. */
  submitCertificateRequest: (courseId: string, draft: CertificateDraft) => Promise<void>;
  /** Saves a note on the phone at once, then sends it to the website (later, if offline). */
  addNote: (courseId: string, lessonId: string, text: string, positionSeconds?: number) => void;
  /** Marks a lesson done and makes the next open lesson the current one. Returns that next lesson. */
  completeLesson: (courseId: string, lessonId: string, positionSeconds?: number) => Lesson | undefined;
  /** Remembers this lesson as the place to resume. */
  openLesson: (lessonId: string) => void;
  /** Saves where the student stopped in a video. */
  savePosition: (courseId: string, lessonId: string, seconds: number) => void;
  /** "Did you understand this lesson?" */
  setUnderstood: (courseId: string, lessonId: string, understood: boolean) => void;
  /** Opens a PDF / document lesson. */
  openFile: (courseId: string, lesson: Lesson) => Promise<void>;
};

const Ctx = createContext<(State & Actions) | null>(null);

const EMPTY_HOME: Home = { continueCourseId: null, lessonsDoneThisWeek: 0, practicals: [] };
const NO_STUDENT: Student = { id: '', userId: '', firstName: '', lastName: '', email: '', since: '' };

const signedOut = (restored: boolean): Omit<State, 'wifiOnly' | 'quality'> => ({
  restored,
  signedIn: false,
  student: NO_STUDENT,
  courses: [],
  home: EMPTY_HOME,
  notes: [],
  notifications: [],
  reviews: [],
  loadError: null,
});

const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');

/** Sends a progress update; a failure is kept quiet (the screen already shows the change). */
function postProgress(lessonId: string, body: Record<string, unknown>) {
  return api<ApiProgress>(`/lessons/${lessonId}/progress`, { body: { ...body, at: new Date().toISOString() } }).catch((e) => {
    console.warn('[progress] not saved', e instanceof ApiError ? e.code : e);
    return null;
  });
}

/** A random id for a note written on this phone. */
const newClientId = () => `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Sends one waiting note. Returns the saved note, or null if it must keep waiting. */
async function sendNote(note: Note): Promise<Note | 'drop' | null> {
  try {
    const data = await api<{ note: ApiNote }>('/notes', {
      body: { lessonId: note.lessonId, text: note.text, positionSeconds: note.positionSeconds, clientId: note.clientId },
    });
    return toNote(data.note);
  } catch (e) {
    // The lesson is gone or the note is invalid: retrying would never work.
    if (e instanceof ApiError && (e.status === 400 || e.status === 404)) {
      console.warn('[notes] the website refused a note:', e.message);
      return 'drop';
    }
    return null;
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ ...signedOut(false), wifiOnly: true, quality: 'standard' });
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  /** Replaces a waiting note with the website's copy, or removes it. */
  const settleNote = useCallback((clientId: string, saved: Note | 'drop') => {
    setState((s) => ({
      ...s,
      notes: saved === 'drop' ? s.notes.filter((n) => n.clientId !== clientId || !n.pendingSync) : s.notes.map((n) => (n.pendingSync && n.clientId === clientId ? saved : n)),
    }));
  }, []);

  /** Sends notes written offline. `notes` defaults to the current ones (at start-up, the saved ones). */
  const flushNotes = useCallback(async (notes: Note[] = stateRef.current.notes) => {
    for (const note of notes.filter((n) => n.pendingSync)) {
      const saved = await sendNote(note);
      if (!saved) return; // still offline: try again later
      settleNote(note.clientId!, saved);
    }
  }, [settleNote]);

  const load = useCallback(async (savedNotes?: Note[]) => {
    try {
      await flushNotes(savedNotes).catch((e) => console.warn('[load] notes not synced', e));
      // Only the course list is essential. If a side request fails, its part keeps the data
      // already on the phone, so one hiccup never hides the student's courses.
      const failed: { path: string; message: string }[] = [];
      const part = async <T, R>(path: string, map: (data: T) => R): Promise<R | undefined> => {
        try {
          return map(await api<T>(path));
        } catch (e) {
          console.warn(`[load] ${path} failed:`, e instanceof ApiError ? `${e.status} ${e.code} ${e.message}` : e);
          failed.push({ path: path.split('?')[0], message: messageOf(e) });
          return undefined;
        }
      };
      const [courses, home, notes, notifications, reviews, pdfs] = await Promise.all([
        part('/courses?include=modules', (d: { courses: ApiCourse[] }) => d.courses.map(toCourse)),
        part('/home', (d: ApiHome) => ({
          continueCourseId: d.continueCourse?.id ?? null,
          lessonsDoneThisWeek: d.stats.lessonsDoneThisWeek,
          practicals: d.practicals.map(toPractical),
        })),
        part('/notes', (d: { notes: ApiNote[] }) => d.notes.map(toNote)),
        part('/notifications', (d: { notifications: ApiNotification[] }) => d.notifications.map(toNotification)),
        part('/reviews', (d: { reviews: ApiReview[] }) => d.reviews),
        part('/certificates', (d: { certificates: { courseId: string; downloadPath: string | null }[] }) =>
          new Map(d.certificates.flatMap((c) => (c.downloadPath ? [[c.courseId, c.downloadPath] as const] : []))),
        ),
      ]);
      const withPdfs = courses?.map((c) =>
        c.certificate.kind === 'approved' && pdfs?.has(c.id) ? { ...c, certificate: { ...c.certificate, downloadPath: pdfs.get(c.id) } } : c,
      );
      // In development builds the error names the request that failed, to make problems easy to find.
      const loadError = courses ? null : __DEV__ ? failed.map((f) => `${f.path}: ${f.message}`).join('\n') : failed[0].message;
      setState((s) => {
        if (!s.signedIn) return s;
        // Notes still waiting to sync stay on top.
        const waiting = s.notes.filter((n) => n.pendingSync);
        return {
          ...s,
          ...(withPdfs && { courses: withPdfs }),
          ...(home && { home }),
          ...(notes && { notes: [...waiting, ...notes] }),
          ...(notifications && { notifications }),
          ...(reviews && { reviews }),
          loadError,
        };
      });
    } catch (e) {
      setState((s) => ({ ...s, loadError: messageOf(e) }));
    }
  }, [flushNotes]);

  // Keep the latest data on the phone for the next (possibly offline) start.
  useEffect(() => {
    if (!state.signedIn || !state.restored) return;
    const { courses, home, notes, notifications, reviews } = state;
    writeCache({ courses, home, notes, notifications, reviews } satisfies Cached);
  }, [state]);

  const signOutLocal = useCallback(() => {
    clearCache();
    setState((s) => ({ ...s, ...signedOut(true) }));
  }, []);

  // At start-up: restore the saved session and the last data, then refresh it.
  useEffect(() => {
    setSessionEndedHandler(signOutLocal);
    (async () => {
      const user = await restoreSession();
      if (!user) return setState((s) => ({ ...s, restored: true }));
      const cached = await readCache<Cached>();
      setState((s) => ({ ...s, signedIn: true, student: toStudent(user), ...(cached ?? {}) }));
      // With saved data the app can open straight away; without it, wait for the website.
      const loading = load(cached?.notes);
      if (!cached) await loading;
      setState((s) => ({ ...s, restored: true }));
    })();
  }, [load, signOutLocal]);

  const value = useMemo<State & Actions>(() => {
    const patchCourse = (id: string, fn: (c: Course) => Course) =>
      setState((s) => ({ ...s, courses: s.courses.map((c) => (c.id === id ? fn(c) : c)) }));
    const patchLesson = (courseId: string, lessonId: string, fn: (l: Lesson) => Lesson) =>
      patchCourse(courseId, (c) => ({ ...c, modules: c.modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => (l.id === lessonId ? fn(l) : l)) })) }));

    return {
      ...state,
      signIn: async (email, password) => {
        const user: ApiUser = await signInWithPassword(email, password);
        setState((s) => ({ ...s, signedIn: true, restored: true, student: toStudent(user), loadError: null }));
        await load();
      },
      // Downloads are kept on sign-out; they stay locked until the same student signs in again.
      signOut: () => {
        void signOutSession();
        signOutLocal();
      },
      deleteAccount: async () => {
        await api('/account/delete', { body: { confirm: 'DELETE' } });
        // The website has already signed every phone out; clear this one's session too.
        void signOutSession();
        signOutLocal();
      },
      refresh: () => load(),
      setWifiOnly: (wifiOnly) => setState((s) => ({ ...s, wifiOnly })),
      setQuality: (quality) => setState((s) => ({ ...s, quality })),
      markAllRead: () => {
        setState((s) => ({ ...s, notifications: s.notifications.map((n) => ({ ...n, unread: false })) }));
        void api('/notifications/read', { method: 'POST' }).catch(() => {});
      },
      submitReview: async (courseId, draft) => {
        const existing = state.reviews.find((r) => r.courseId === courseId);
        const kept = draft.photos.filter((p) => existing?.images.includes(p));
        const picked: UploadSource[] = draft.photos
          .filter((p) => !kept.includes(p))
          .map((uri, i) => ({ uri, name: `review-${i + 1}.jpg`, mimeType: 'image/jpeg' }));
        const uploaded = await uploadAll('reviews', picked);
        const body = { rating: draft.rating, comment: draft.comment, anonymous: draft.anonymous };
        const data = existing
          ? await api<{ review: ApiReview }>(`/reviews/${existing.id}`, { method: 'PATCH', body: { ...body, keepImages: kept, newImages: uploaded } })
          : await api<{ review: ApiReview }>(`/courses/${courseId}/review`, { body: { ...body, images: uploaded } });
        setState((s) => ({ ...s, reviews: [data.review, ...s.reviews.filter((r) => r.id !== data.review.id)] }));
        patchCourse(courseId, (c) => ({
          ...c,
          hasReview: true,
          certificate: c.certificate.kind === 'needs_review' ? { kind: 'ready' } : c.certificate,
        }));
        // The "How was this course?" reminder goes away.
        setState((s) => ({ ...s, notifications: s.notifications.filter((n) => !(n.kind === 'review' && n.href === `/review/${courseId}`)) }));
      },
      submitCertificateRequest: async (courseId, draft) => {
        const [signature] = await uploadAll('signatures', [{ dataUri: draft.signaturePng }]);
        await api(`/certificates/${courseId}/request`, { body: { name: draft.name, signature, files: draft.files } });
        patchCourse(courseId, (c) => ({ ...c, certificate: { kind: 'pending' } }));
      },
      addNote: (courseId, lessonId, text, positionSeconds) => {
        const course = state.courses.find((c) => c.id === courseId);
        const lesson = course && allLessons(course).find((l) => l.id === lessonId);
        const clientId = newClientId();
        const now = new Date().toISOString();
        const note: Note = {
          id: clientId,
          clientId,
          courseId,
          lessonId,
          lessonCode: lesson?.code ?? '',
          lessonTitle: lesson?.title ?? '',
          positionSeconds,
          timestamp: noteTimestamp(positionSeconds),
          createdAt: now,
          when: noteWhen(now),
          text: text.trim(),
          pendingSync: true,
        };
        setState((s) => ({ ...s, notes: [note, ...s.notes] }));
        void sendNote(note).then((saved) => saved && settleNote(clientId, saved));
      },
      openLesson: (lessonId) => {
        void api(`/lessons/${lessonId}/open`, { method: 'POST' }).catch(() => {});
      },
      savePosition: (courseId, lessonId, seconds) => {
        const position = Math.floor(seconds);
        patchLesson(courseId, lessonId, (l) => {
          if (l.status === 'completed' || !l.minutes) return { ...l, positionSeconds: position };
          const total = l.minutes * 60;
          return { ...l, positionSeconds: position, watchedPct: Math.min(99, Math.round((position / total) * 100)), minutesLeft: Math.max(1, Math.ceil((total - position) / 60)) };
        });
        void postProgress(lessonId, { positionSeconds: position });
      },
      setUnderstood: (courseId, lessonId, understood) => {
        patchLesson(courseId, lessonId, (l) => ({ ...l, understood }));
        void postProgress(lessonId, { understood });
      },
      openFile: async (courseId, lesson) => {
        const file = await api<{ url: string }>(`/lessons/${lesson.id}/file`);
        void api(`/lessons/${lesson.id}/open`, { method: 'POST' }).catch(() => {});
        await openSite(file.url);
      },
      completeLesson: (courseId, lessonId, positionSeconds) => {
        const course = state.courses.find((c) => c.id === courseId);
        if (!course) return undefined;
        const list = allLessons(course);
        const at = list.findIndex((l) => l.id === lessonId);
        const next = list.slice(at + 1).find((l) => l.status !== 'completed');
        patchCourse(courseId, (c) => {
          const modules = c.modules.map((m) => ({
            ...m,
            lessons: m.lessons.map((l): Lesson => {
              if (l.id === lessonId) return { ...l, status: 'completed', minutesLeft: undefined, watchedPct: undefined };
              if (next && l.id === next.id) return { ...l, status: 'current', lockedReason: undefined };
              if (l.status === 'current') return { ...l, status: 'available' };
              return l;
            }),
          }));
          const all = modules.flatMap((m) => m.lessons);
          const done = all.filter((l) => l.status === 'completed').length;
          return { ...c, modules, progressPct: Math.round((done / all.length) * 100) };
        });
        void postProgress(lessonId, { completed: true, ...(positionSeconds !== undefined ? { positionSeconds: Math.floor(positionSeconds) } : {}) }).then((r) => {
          // Finishing the course changes certificate and Home: fetch the website's view.
          if (r?.courseCompleted) void load();
        });
        if (next) void api(`/lessons/${next.id}/open`, { method: 'POST' }).catch(() => {});
        return next;
      },
    };
  }, [state, load, signOutLocal, settleNote]);

  return (
    <Ctx.Provider value={value}>
      <DownloadsProvider signedIn={state.signedIn} userId={state.student.userId} wifiOnly={state.wifiOnly} courses={state.courses}>
        {children}
      </DownloadsProvider>
    </Ctx.Provider>
  );
}

/** The app's data. Lessons carry their saved / downloading state from the downloads store. */
export function useApp() {
  const v = useContext(Ctx);
  const courses = useDownloadsOptional()?.courses;
  const merged = useMemo(() => (v && courses && courses !== v.courses ? { ...v, courses } : v), [v, courses]);
  if (!merged) throw new Error('useApp must be used inside <AppProvider>');
  return merged;
}

export function useCourse(id: string | undefined) {
  const { courses } = useApp();
  return courses.find((c) => c.id === id) ?? courses[0];
}

/* ---------- Derived numbers shown across the screens ---------- */

export const allLessons = (c: Course): Lesson[] => c.modules.flatMap((m) => m.lessons);
export const lessonsDone = (c: Course) => allLessons(c).filter((l) => l.status === 'completed').length;
export const lessonCount = (c: Course) => allLessons(c).length;
export const savedLessons = (c: Course) => allLessons(c).filter((l) => l.download === 'saved');
export const currentLesson = (c: Course) => allLessons(c).find((l) => l.status === 'current');
export const moduleOf = (c: Course, lessonId: string) => c.modules.find((m) => m.lessons.some((l) => l.id === lessonId));
export const isComplete = (c: Course) => c.progressPct >= 100;

export function formatSize(mb: number) {
  return mb >= 1000 ? `${(mb / 1000).toFixed(1)} GB` : `${Math.round(mb)} MB`;
}

export function lessonMeta(l: Lesson) {
  if (l.kind === 'pdf') return l.pages ? `PDF · ${l.pages} pages` : 'PDF';
  return l.minutes ? `Video · ${l.minutes} min` : 'Video';
}
