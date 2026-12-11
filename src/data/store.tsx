import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api, ApiError, restoreSession, setSessionEndedHandler, signInWithPassword, signOutSession, type ApiUser } from '@/lib/api';
import { clearCache, readCache, writeCache } from '@/lib/cache';
import { openSite } from '@/lib/links';

import type { ApiCourse, ApiHome, ApiProgress } from './api-types';
import { toCourse, toPractical, toStudent } from './mappers';
import * as sample from './sample';
import type { AppNotification, Course, Lesson, Note, Practical, Student } from './types';

export type VideoQuality = 'standard' | 'high';

type Home = { continueCourseId: string | null; lessonsDoneThisWeek: number; practicals: Practical[] };

/** Course data kept on the phone, so the app opens with it even offline. */
type Cached = { courses: Course[]; home: Home };

type State = {
  /** False until the saved session (if any) has been read at start-up. */
  restored: boolean;
  signedIn: boolean;
  student: Student;
  courses: Course[];
  home: Home;
  /** Set when the latest load from the website failed (e.g. no internet). */
  loadError: string | null;
  // Not on the website yet (later phases): still sample data.
  notes: Note[];
  notifications: AppNotification[];
  wifiOnly: boolean;
  quality: VideoQuality;
};

type Actions = {
  /** Signs in with the website account. Throws ApiError with a message to show. */
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
  /** Reloads courses and Home from the website. */
  refresh: () => Promise<void>;
  setWifiOnly: (v: boolean) => void;
  setQuality: (q: VideoQuality) => void;
  markAllRead: () => void;
  submitReview: (courseId: string) => void;
  submitCertificateRequest: (courseId: string) => void;
  addNote: (note: Omit<Note, 'id'>) => void;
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
const NO_STUDENT: Student = { id: '', firstName: '', lastName: '', email: '', since: '' };

const signedOut = (restored: boolean): Omit<State, 'wifiOnly' | 'quality'> => ({
  restored,
  signedIn: false,
  student: NO_STUDENT,
  courses: [],
  home: EMPTY_HOME,
  loadError: null,
  notes: sample.notes,
  notifications: sample.notifications,
});

/** Sends a progress update; a failure is kept quiet (the screen already shows the change). */
function postProgress(lessonId: string, body: Record<string, unknown>) {
  return api<ApiProgress>(`/lessons/${lessonId}/progress`, { body: { ...body, at: new Date().toISOString() } }).catch((e) => {
    console.warn('[progress] not saved', e instanceof ApiError ? e.code : e);
    return null;
  });
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ ...signedOut(false), wifiOnly: true, quality: 'standard' });

  const load = useCallback(async () => {
    try {
      const [list, home] = await Promise.all([
        api<{ courses: ApiCourse[] }>('/courses?include=modules'),
        api<ApiHome>('/home'),
      ]);
      const cached: Cached = {
        courses: list.courses.map(toCourse),
        home: {
          continueCourseId: home.continueCourse?.id ?? null,
          lessonsDoneThisWeek: home.stats.lessonsDoneThisWeek,
          practicals: home.practicals.map(toPractical),
        },
      };
      writeCache(cached);
      setState((s) => (s.signedIn ? { ...s, ...cached, loadError: null } : s));
    } catch (e) {
      const message = e instanceof ApiError ? e.message : 'Something went wrong. Please try again.';
      setState((s) => ({ ...s, loadError: message }));
    }
  }, []);

  const signOutLocal = useCallback(() => {
    clearCache();
    setState((s) => ({ ...s, ...signedOut(true) }));
  }, []);

  // At start-up: restore the saved session and the last course data, then refresh it.
  useEffect(() => {
    setSessionEndedHandler(signOutLocal);
    (async () => {
      const user = await restoreSession();
      if (!user) return setState((s) => ({ ...s, restored: true }));
      const cached = await readCache<Cached>();
      setState((s) => ({ ...s, signedIn: true, student: toStudent(user), ...(cached ?? {}) }));
      // With saved data the app can open straight away; without it, wait for the website.
      const loading = load();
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
        setState((s) => ({ ...s, signedIn: true, student: toStudent(user), loadError: null }));
        await load();
      },
      // Downloads are kept on sign-out; they stay locked until the same student signs in again.
      signOut: () => {
        void signOutSession();
        signOutLocal();
      },
      refresh: load,
      setWifiOnly: (wifiOnly) => setState((s) => ({ ...s, wifiOnly })),
      setQuality: (quality) => setState((s) => ({ ...s, quality })),
      markAllRead: () => setState((s) => ({ ...s, notifications: s.notifications.map((n) => ({ ...n, unread: false })) })),
      submitReview: (id) =>
        patchCourse(id, (c) => ({
          ...c,
          hasReview: true,
          certificate: c.certificate.kind === 'needs_review' ? { kind: 'ready' } : c.certificate,
        })),
      submitCertificateRequest: (id) => patchCourse(id, (c) => ({ ...c, certificate: { kind: 'pending' } })),
      addNote: (note) => setState((s) => ({ ...s, notes: [{ ...note, id: `n${Date.now()}` }, ...s.notes] })),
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
  }, [state, load, signOutLocal]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside <AppProvider>');
  return v;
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
