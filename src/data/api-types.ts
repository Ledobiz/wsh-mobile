/** Shapes returned by the website's /api/mobile/v1 endpoints. */

export type ApiLesson = {
  id: string;
  code: string;
  title: string;
  kind: 'video' | 'file';
  fileType: string | null;
  minutes: number | null;
  status: 'completed' | 'current' | 'available';
  positionSeconds: number | null;
  watchedPct: number | null;
  minutesLeft: number | null;
  understood: boolean;
};

export type ApiModule = { id: string; number: number; title: string; lessons: ApiLesson[] };

export type ApiCertificate =
  | { kind: 'needs_review' }
  | { kind: 'ready' }
  | { kind: 'pending' }
  | { kind: 'needs_changes'; reason: string }
  | { kind: 'approved'; approvedOn: string };

export type ApiCourse = {
  id: string;
  title: string;
  category: string | null;
  thumbnail: string | null;
  telegramUrl: string | null;
  completed: boolean;
  completedOn: string | null;
  progress: { completed: number; total: number; pct: number };
  hasReview: boolean;
  certificate: ApiCertificate | null;
  modules?: ApiModule[];
};

export type ApiPractical = {
  id: string;
  url: string;
  type: 'image' | 'video';
  studentName: string;
  course: { title: string; slug: string };
};

export type ApiHome = {
  continueCourse: ApiCourse | null;
  stats: { lessonsDoneThisWeek: number };
  practicals: ApiPractical[];
};

export type ApiProgress = {
  lessonId: string;
  status: 'ongoing' | 'completed';
  positionSeconds: number | null;
  courseCompleted: boolean;
};
