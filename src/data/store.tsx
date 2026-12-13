import { useNetworkState } from 'expo-network';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { api, ApiError, restoreSession, setSessionEndedHandler, signInWithGoogle, signInWithPassword, signOutSession, updateStoredUser, type ApiUser } from '@/lib/api';
import { clearCache, readCache, writeCache } from '@/lib/cache';
import { googleSignOut } from '@/lib/google';
import { pushSignIn, pushSignOut } from '@/lib/push';
import { uploadAll, type UploadedAsset, type UploadSource } from '@/lib/uploads';

import { DownloadsProvider, useDownloadsOptional } from './downloads';
import type { ApiCourse, ApiHome, ApiNote, ApiNotification, ApiProgress, ApiReview } from './api-types';
import { noteTimestamp, noteWhen, toCourse, toNote, toNotification, toPractical, toStudent } from './mappers';
import type { AppNotification, Course, Lesson, Note, Practical, Student } from './types';

export type VideoQuality = 'standard' | 'high';

type Home = { continueCourseId: string | null; lessonsDoneThisWeek: number; practicals: Practical[] };

/** A "Did you understand this lesson?" answer the website hasn't received yet. */
type PendingAnswer = { courseId: string; lessonId: string; understood: boolean; at: string };

/** Data kept on the phone, so the app opens with it even offline. */
type Cached = { courses: Course[]; home: Home; notes?: Note[]; notifications?: AppNotification[]; reviews?: ApiReview[]; pendingAnswers?: PendingAnswer[] };

/** What start-up is doing, for the splash screen's loading bar. */
export type StartupStep = 'session' | 'saved' | 'courses' | 'ready';

type State = {
  /** False until the saved session (if any) has been read at start-up. */
  restored: boolean;
  startup: StartupStep;
  signedIn: boolean;
  student: Student;
  courses: Course[];
  home: Home;
  /** Newest first. Notes written offline have `pendingSync` until they reach the website. */
  notes: Note[];
  notifications: AppNotification[];
  /** The student's own course reviews. */
  reviews: ApiReview[];
  /** Lesson answers made offline, sent when the phone is back online. */
  pendingAnswers: PendingAnswer[];
  /** Set when the latest load from the website failed (e.g. no internet). */
  loadError: string | null;
  wifiOnly: boolean;
  quality: VideoQuality;
};

export type ReviewDraft = { rating: number; comment: string; anonymous: boolean; /** Photo addresses: ones already on the review, or newly picked files. */ photos: string[] };

export type ProfileDraft = {
  name: string;
  phone: string;
  gender: 'male' | 'female';
  city: string;
  state: string;
  country: string;
  /** A newly picked photo on the phone; leave out to keep the current one. */
  newPhoto?: string;
};

export type CertificateDraft = { name: string; signaturePng: string; files: UploadedAsset[] };

type Actions = {
  /** Signs in with the website account. Throws ApiError with a message to show. */
  signIn: (email: string, password: string) => Promise<void>;
  /** Signs in with the Google account chosen in Google's picker. Throws ApiError with a message to show. */
  signInGoogle: (idToken: string) => Promise<void>;
  signOut: () => void;
  /** Saves profile changes on the website and returns the updated account. Throws with a message to show. */
  updateProfile: (draft: ProfileDraft) => Promise<ApiUser>;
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
  /** Changes a note's text. Throws with a message to show. */
  editNote: (noteId: string, text: string) => Promise<void>;
  /** Deletes a note. Throws with a message to show. */
  deleteNote: (noteId: string) => Promise<void>;
  /** Marks a lesson done and makes the next open lesson the current one. Returns that next lesson. */
  completeLesson: (courseId: string, lessonId: string, positionSeconds?: number) => Lesson | undefined;
  /** Remembers this lesson as the place to resume. */
  openLesson: (lessonId: string) => void;
  /** Saves where the student stopped in a video. */
  savePosition: (courseId: string, lessonId: string, seconds: number) => void;
  /** "Did you understand this lesson?" */
  setUnderstood: (courseId: string, lessonId: string, understood: boolean) => void;
};

const Ctx = createContext<(State & Actions) | null>(null);

const EMPTY_HOME: Home = { continueCourseId: null, lessonsDoneThisWeek: 0, practicals: [] };
const NO_STUDENT: Student = { id: '', userId: '', firstName: '', lastName: '', email: '', since: '', photo: null };

const signedOut = (restored: boolean): Omit<State, 'wifiOnly' | 'quality'> => ({
  restored,
  startup: restored ? 'ready' : 'session',
  signedIn: false,
  student: NO_STUDENT,
  courses: [],
  home: EMPTY_HOME,
  notes: [],
  notifications: [],
  reviews: [],
  pendingAnswers: [],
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

/** Sends one lesson answer: 'sent', 'drop' (the website will never take it) or 'wait' (try again later). */
async function sendAnswer(a: PendingAnswer): Promise<'sent' | 'drop' | 'wait'> {
  try {
    await api<ApiProgress>(`/lessons/${a.lessonId}/progress`, { body: { understood: a.understood, at: a.at } });
    return 'sent';
  } catch (e) {
    if (e instanceof ApiError && (e.status === 400 || e.status === 404)) {
      console.warn('[progress] the website refused an answer:', e.message);
      return 'drop';
    }
    return 'wait';
  }
}

/** Puts answers still waiting to be sent back on the lessons, so a reload never undoes them. */
function withAnswers(courses: Course[], answers: PendingAnswer[]): Course[] {
  if (!answers.length) return courses;
  const byLesson = new Map(answers.map((a) => [a.lessonId, a.understood]));
  return courses.map((c) => ({
    ...c,
    modules: c.modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => (byLesson.has(l.id) ? { ...l, understood: byLesson.get(l.id) } : l)) })),
  }));
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ ...signedOut(false), wifiOnly: true, quality: 'standard' });
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  /** Replaces a waiting note with the website's copy, or removes it. */
  const settleNote = useCallback((clientId: string, saved: Note | 'drop') => {
    const local = stateRef.current.notes.find((n) => n.pendingSync && n.clientId === clientId);
    if (saved !== 'drop') {
      // Deleted or edited on the phone while it was on its way: do the same on the website.
      if (!local) {
        void api(`/notes/${saved.id}`, { method: 'DELETE' }).catch((e) => console.warn('[notes] not deleted', e));
        return;
      }
      if (local.text !== saved.text) {
        void api(`/notes/${saved.id}`, { method: 'PATCH', body: { text: local.text } }).catch((e) => console.warn('[notes] edit not saved', e));
        saved = { ...saved, text: local.text };
      }
    }
    const settled = saved;
    setState((s) => ({
      ...s,
      notes: settled === 'drop' ? s.notes.filter((n) => n.clientId !== clientId || !n.pendingSync) : s.notes.map((n) => (n.pendingSync && n.clientId === clientId ? settled : n)),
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

  /** Removes a sent (or refused) answer, unless a newer one for that lesson replaced it. */
  const settleAnswer = useCallback((a: PendingAnswer) => {
    setState((s) => ({ ...s, pendingAnswers: s.pendingAnswers.filter((p) => !(p.lessonId === a.lessonId && p.at === a.at)) }));
  }, []);

  /** Sends lesson answers made offline. `answers` defaults to the current ones (at start-up, the saved ones). */
  const flushAnswers = useCallback(async (answers: PendingAnswer[] = stateRef.current.pendingAnswers) => {
    for (const a of answers) {
      const result = await sendAnswer(a);
      if (result === 'wait') return; // still offline: try again later
      settleAnswer(a);
    }
  }, [settleAnswer]);

  const load = useCallback(async (saved?: { notes?: Note[]; answers?: PendingAnswer[] }) => {
    try {
      await flushNotes(saved?.notes).catch((e) => console.warn('[load] notes not synced', e));
      await flushAnswers(saved?.answers).catch((e) => console.warn('[load] answers not synced', e));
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
        part('/certificates', (d: { certificates: { courseId: string; downloadPath: string | null; code?: string | null; verifyPath?: string | null }[] }) =>
          new Map(
            d.certificates.flatMap((c) =>
              c.downloadPath ? [[c.courseId, { downloadPath: c.downloadPath, code: c.code ?? undefined, verifyPath: c.verifyPath ?? undefined }] as const] : [],
            ),
          ),
        ),
      ]);
      const withPdfs = courses?.map((c) =>
        c.certificate.kind === 'approved' && pdfs?.has(c.id) ? { ...c, certificate: { ...c.certificate, ...pdfs.get(c.id) } } : c,
      );
      // In development builds the error names the request that failed, to make problems easy to find.
      const loadError = courses ? null : __DEV__ ? failed.map((f) => `${f.path}: ${f.message}`).join('\n') : failed[0].message;
      setState((s) => {
        if (!s.signedIn) return s;
        // Notes still waiting to sync stay on top.
        const waiting = s.notes.filter((n) => n.pendingSync);
        return {
          ...s,
          ...(withPdfs && { courses: withAnswers(withPdfs, s.pendingAnswers) }),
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
  }, [flushNotes, flushAnswers]);

  // Back online: send notes and answers made offline straight away.
  const net = useNetworkState();
  const online = net.isConnected !== false && net.isInternetReachable !== false;
  const wasOnline = useRef(online);
  useEffect(() => {
    const cameBack = online && !wasOnline.current;
    wasOnline.current = online;
    if (!cameBack || !state.signedIn) return;
    void flushNotes().catch((e) => console.warn('[sync] notes not synced', e));
    void flushAnswers().catch((e) => console.warn('[sync] answers not synced', e));
  }, [online, state.signedIn, flushNotes, flushAnswers]);

  // Once signed in: link this phone to the student for pushes and tell the website its
  // OneSignal subscription (or that pushes are off).
  const pushUserId = state.signedIn && state.restored ? state.student.userId : '';
  useEffect(() => {
    if (!pushUserId) return;
    return pushSignIn(pushUserId, (subscriptionId) => {
      api('/devices/push-token', { body: { subscriptionId } }).catch((e) => console.warn('[push] not saved', e instanceof ApiError ? e.code : e));
    });
  }, [pushUserId]);

  // Keep the latest data on the phone for the next (possibly offline) start.
  useEffect(() => {
    if (!state.signedIn || !state.restored) return;
    const { courses, home, notes, notifications, reviews, pendingAnswers } = state;
    writeCache({ courses, home, notes, notifications, reviews, pendingAnswers } satisfies Cached);
  }, [state]);

  const signOutLocal = useCallback(() => {
    pushSignOut();
    googleSignOut();
    clearCache();
    setState((s) => ({ ...s, ...signedOut(true) }));
  }, []);

  // At start-up: restore the saved session and the last data, then refresh it.
  useEffect(() => {
    setSessionEndedHandler(signOutLocal);
    (async () => {
      const user = await restoreSession();
      if (!user) return setState((s) => ({ ...s, restored: true, startup: 'ready' }));
      setState((s) => ({ ...s, startup: 'saved' }));
      const cached = await readCache<Cached>();
      // Data saved by an older version may have no waiting answers.
      setState((s) => ({ ...s, signedIn: true, student: toStudent(user), ...(cached ?? {}), pendingAnswers: cached?.pendingAnswers ?? [], startup: cached ? 'saved' : 'courses' }));
      // With saved data the app can open straight away; without it, wait for the website.
      const loading = load({ notes: cached?.notes, answers: cached?.pendingAnswers });
      if (!cached) await loading;
      setState((s) => ({ ...s, restored: true, startup: 'ready' }));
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
        setState((s) => ({ ...s, signedIn: true, restored: true, startup: 'ready', student: toStudent(user), loadError: null }));
        await load();
      },
      signInGoogle: async (idToken) => {
        const user: ApiUser = await signInWithGoogle(idToken);
        setState((s) => ({ ...s, signedIn: true, restored: true, startup: 'ready', student: toStudent(user), loadError: null }));
        await load();
      },
      // Downloads are kept on sign-out; they stay locked until the same student signs in again.
      signOut: () => {
        void signOutSession();
        signOutLocal();
      },
      updateProfile: async ({ newPhoto, ...details }) => {
        const [photo] = newPhoto ? await uploadAll('avatars', [{ uri: newPhoto, name: 'profile.jpg', mimeType: 'image/jpeg' }]) : [];
        const { user } = await api<{ user: ApiUser }>('/me', { method: 'PATCH', body: { ...details, ...(photo && { photo }) } });
        updateStoredUser(user);
        setState((s) => ({ ...s, student: toStudent(user) }));
        return user;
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
      editNote: async (noteId, text) => {
        const note = state.notes.find((n) => n.id === noteId);
        const clean = text.trim();
        if (!note || !clean) return;
        // Not on the website yet: it goes up with the new text.
        if (!note.pendingSync) {
          try {
            await api(`/notes/${noteId}`, { method: 'PATCH', body: { text: clean } });
          } catch (e) {
            throw new Error(e instanceof ApiError && e.code === 'offline' ? 'You are offline. Connect to the internet to edit this note.' : messageOf(e));
          }
        }
        setState((s) => ({ ...s, notes: s.notes.map((n) => (n.id === noteId ? { ...n, text: clean } : n)) }));
      },
      deleteNote: async (noteId) => {
        const note = state.notes.find((n) => n.id === noteId);
        if (!note) return;
        if (!note.pendingSync) {
          try {
            await api(`/notes/${noteId}`, { method: 'DELETE' });
          } catch (e) {
            // Already gone from the website: just remove it here too.
            if (!(e instanceof ApiError && e.code === 'note_not_found'))
              throw new Error(e instanceof ApiError && e.code === 'offline' ? 'You are offline. Connect to the internet to delete this note.' : messageOf(e));
          }
        }
        setState((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== noteId) }));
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
      // Kept on the phone until the website has it, so an answer made offline is sent later.
      setUnderstood: (courseId, lessonId, understood) => {
        const answer: PendingAnswer = { courseId, lessonId, understood, at: new Date().toISOString() };
        patchLesson(courseId, lessonId, (l) => ({ ...l, understood }));
        setState((s) => ({ ...s, pendingAnswers: [...s.pendingAnswers.filter((p) => p.lessonId !== lessonId), answer] }));
        void sendAnswer(answer).then((result) => result !== 'wait' && settleAnswer(answer));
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
  }, [state, load, signOutLocal, settleNote, settleAnswer]);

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
