import type { ApiUser } from '@/lib/api';

import type { ApiCourse, ApiLesson, ApiNote, ApiNotification, ApiPractical } from './api-types';
import type { AppNotification, CertificateState, Course, Lesson, Note, Practical, Student } from './types';

/** Course cards use the design's three soft tints, in turn. */
const TINTS: [string, string][] = [
  ['#F4EEF7', '#6A1B9A'],
  ['#FEF3DE', '#8A5600'],
  ['#E7F5EE', '#1E6B45'],
];
const PRACTICAL_TINTS = ['#FEF3DE', '#F4EEF7', '#E7F5EE', '#FDECEC'];

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function toLesson(l: ApiLesson): Lesson {
  return {
    id: l.id,
    code: l.code,
    title: l.title,
    // Lesson files (PDF, Word, spreadsheets) all open in the document viewer.
    kind: l.kind === 'video' ? 'video' : 'pdf',
    minutes: l.minutes ?? undefined,
    // Sizes arrive with offline downloads; 0 means not known yet.
    sizeMb: 0,
    status: l.status,
    minutesLeft: l.minutesLeft ?? undefined,
    watchedPct: l.watchedPct ?? undefined,
    positionSeconds: l.positionSeconds ?? undefined,
    understood: l.status === 'completed' || l.understood ? l.understood : undefined,
    download: 'none',
  };
}

function toCertificate(c: ApiCourse): CertificateState {
  const cert = c.certificate;
  if (!cert) return { kind: 'none' };
  if (cert.kind === 'approved') return { kind: 'approved', approvedOn: shortDate(cert.approvedOn) };
  if (cert.kind === 'pending' || cert.kind === 'needs_changes') return cert;
  // As in the app design, the certificate opens once every lesson is done.
  if (!c.completed) return { kind: 'locked', lessonsLeft: Math.max(1, c.progress.total - c.progress.completed) };
  return cert;
}

export function toCourse(c: ApiCourse, index: number): Course {
  const [tint, tintInk] = TINTS[index % TINTS.length];
  return {
    id: c.id,
    title: c.title,
    shortTitle: c.title,
    category: c.category ?? '',
    tint,
    tintInk,
    progressPct: c.completed ? 100 : Math.min(99, c.progress.pct),
    completedOn: c.completedOn ? shortDate(c.completedOn) : undefined,
    telegramGroup: c.telegramUrl ? `${c.title} group` : undefined,
    telegramUrl: c.telegramUrl ?? undefined,
    modules: (c.modules ?? []).map((m) => ({ id: m.id, number: m.number, title: m.title, lessons: m.lessons.map(toLesson) })),
    certificate: toCertificate(c),
    hasReview: c.hasReview,
  };
}

/** A Cloudinary video's first frame as a still image, so video practicals show a picture too. */
const stillOf = (p: ApiPractical) =>
  p.type === 'image' ? p.url : p.url.includes('/video/upload/') ? p.url.replace(/\.[a-z0-9]+(\?.*)?$/i, '.jpg') : undefined;

export function toPractical(p: ApiPractical, index: number): Practical {
  return { id: p.id, name: p.studentName, course: p.course.title, tint: PRACTICAL_TINTS[index % PRACTICAL_TINTS.length], imageUrl: stillOf(p) };
}

export function toStudent(u: ApiUser): Student {
  const parts = (u.name ?? '').trim().split(/\s+/).filter(Boolean);
  return {
    id: u.watermark,
    firstName: parts[0] ?? '',
    lastName: parts.slice(1).join(' '),
    email: u.email,
    since: new Date(u.createdAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
  };
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysAgo = (iso: string) => Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / 86_400_000);

/** "Today", "Mon" within the week, otherwise "2 Dec" (as on My notes). */
export function noteWhen(iso: string) {
  const days = daysAgo(iso);
  if (days <= 0) return 'Today';
  if (days < 7) return new Date(iso).toLocaleDateString('en-GB', { weekday: 'short' });
  return shortDate(iso);
}

/** 494 → "08:14" */
export const noteTimestamp = (seconds?: number | null) =>
  seconds == null ? '' : `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function toNote(n: ApiNote): Note {
  return {
    id: n.id,
    clientId: n.clientId ?? undefined,
    courseId: n.courseId,
    lessonId: n.lessonId,
    lessonCode: n.lessonCode ?? '',
    lessonTitle: n.lessonTitle,
    positionSeconds: n.positionSeconds ?? undefined,
    timestamp: noteTimestamp(n.positionSeconds),
    createdAt: n.createdAt,
    when: noteWhen(n.createdAt),
    text: n.text,
  };
}

export function toNotification(n: ApiNotification): AppNotification {
  const days = daysAgo(n.at);
  const when =
    days <= 0
      ? new Date(n.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
      : days === 1
        ? 'Yesterday'
        : days < 7
          ? new Date(n.at).toLocaleDateString('en-GB', { weekday: 'short' })
          : shortDate(n.at);
  return { id: n.id, kind: n.kind, title: n.title, body: n.body, when, group: days <= 0 ? 'today' : 'earlier', unread: n.unread, href: n.href };
}
