export type LessonKind = 'video' | 'pdf';
export type LessonStatus = 'completed' | 'current' | 'available' | 'locked';
export type DownloadState = 'saved' | 'downloading' | 'queued' | 'none';

export type Lesson = {
  id: string;
  /** e.g. "3.2" */
  code: string;
  title: string;
  kind: LessonKind;
  minutes?: number;
  pages?: number;
  sizeMb: number;
  status: LessonStatus;
  /** Shown under a locked lesson, e.g. "Finish 3.3 to unlock". */
  lockedReason?: string;
  minutesLeft?: number;
  watchedPct?: number;
  download: DownloadState;
  downloadPct?: number;
  /** A download the student paused. */
  downloadPaused?: boolean;
  /** Where the student stopped in the video, to resume from there. */
  positionSeconds?: number;
  /** "Did you understand this lesson?": true = yes, false = not quite. */
  understood?: boolean;
};

export type Module = {
  id: string;
  number: number;
  title: string;
  lessons: Lesson[];
};

export type CertificateState =
  /** The course doesn't award a certificate. */
  | { kind: 'none' }
  | { kind: 'needs_review' }
  | { kind: 'ready' }
  | { kind: 'pending' }
  | { kind: 'needs_changes'; reason: string }
  | {
      kind: 'approved';
      approvedOn: string;
      /** Website path of the PDF, which accepts the app's sign-in. */
      downloadPath?: string;
      /** The ID printed on the certificate, e.g. WSH-1A2B-3C4D-5E6F. */
      code?: string;
      /** Website path of the public page where anyone can check the certificate. */
      verifyPath?: string;
    };

export type Course = {
  id: string;
  title: string;
  /** Shorter title used in notes filters and practical captions. */
  shortTitle: string;
  category: string;
  tint: string;
  tintInk: string;
  /** The course picture from the website, if it has one. */
  thumbnail?: string;
  progressPct: number;
  completedOn?: string;
  telegramGroup?: string;
  /** The class's Telegram invite link, from the website. */
  telegramUrl?: string;
  modules: Module[];
  certificate: CertificateState;
  hasReview: boolean;
};

export type Note = {
  /** The website's id, or the app's own id while the note waits to sync. */
  id: string;
  /** The app's id for the note, sent with it so a retried upload is saved once. */
  clientId?: string;
  courseId: string;
  lessonId: string;
  positionSeconds?: number;
  createdAt: string;
  lessonCode: string;
  lessonTitle: string;
  timestamp: string;
  when: string;
  text: string;
  pendingSync?: boolean;
};

/** `announcement` is a message from the team (sent from the website's admin). */
export type NotificationKind = 'certificate' | 'checkin' | 'download' | 'changes' | 'review' | 'lesson' | 'announcement';

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  when: string;
  group: 'today' | 'earlier';
  unread: boolean;
  href: string;
};

export type Student = {
  /** The faint id drawn over videos, e.g. "WSH-1A2B3C4D". */
  id: string;
  /** The website account's id (saved-lesson licences name it). */
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  since: string;
  /** Profile photo address, if one was added. */
  photo: string | null;
};

export type Practical = {
  id: string;
  name: string;
  course: string;
  tint: string;
  /** Photo of the student's work (for a video, a still from it). */
  imageUrl?: string;
};
