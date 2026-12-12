import { useEffect, useState } from 'react';

import type { Lesson } from '@/data/types';

import { api, ApiError } from './api';

type Stream = { type: 'hls' | 'embed'; url: string; expiresAt: string };

/**
 * The signed address to stream a lesson, fetched from the website each time the player
 * opens (it expires after a few hours). Saved lessons play from their file on the phone
 * instead (see the player), so `offline` is also true for them.
 */
export function useLessonStream(lesson: Lesson, offline: boolean) {
  const [result, setResult] = useState<{ lessonId: string; url: string | null; error: string | null } | null>(null);

  useEffect(() => {
    if (lesson.kind !== 'video' || offline) return;
    let live = true;
    const done = (url: string | null, error: string | null) => live && setResult({ lessonId: lesson.id, url, error });
    api<Stream>(`/lessons/${lesson.id}/stream`, { method: 'POST' })
      // The app plays HLS itself. "embed" means the website hasn't turned on app streaming yet.
      .then((s) => (s.type === 'hls' ? done(s.url, null) : done(null, "Videos can't play in the app yet. Please watch this lesson on the website for now.")))
      .catch((e) => done(null, e instanceof ApiError ? e.message : "This video couldn't load. Please try again."));
    return () => {
      live = false;
    };
  }, [lesson.id, lesson.kind, offline]);

  if (offline) return { url: null, error: 'This lesson needs internet. Saved lessons play offline.' };
  if (!result || result.lessonId !== lesson.id) return { url: null, error: null };
  return result;
}

/** 702 → "11:42" */
export function clock(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
