/**
 * Sample data that mirrors the app's UI design. It stands in for the website's API until
 * the mobile endpoints exist; swap `src/data/api.ts` to fetch the real thing.
 */
import type { AppNotification, Course, Lesson, Module, Note, Practical, Student } from './types';

export const student: Student = {
  id: 'WSH-24817',
  firstName: 'Amaka',
  lastName: 'Okafor',
  email: 'amaka@example.com',
  since: 'March 2026',
};

/** Builds a simple module for courses whose lessons the design doesn't spell out. */
function simpleModule(courseId: string, number: number, title: string, count: number, done: number): Module {
  const lessons: Lesson[] = Array.from({ length: count }, (_, i) => ({
    id: `${courseId}-${number}-${i + 1}`,
    code: `${number}.${i + 1}`,
    title: `Lesson ${number}.${i + 1}`,
    kind: 'video',
    minutes: 12,
    sizeMb: 150,
    status: i < done ? 'completed' : i === done ? 'current' : 'available',
    download: 'none',
  }));
  return { id: `${courseId}-m${number}`, number, title, lessons };
}

const cakeModule3: Module = {
  id: 'cake-m3',
  number: 3,
  title: 'Frostings & fillings',
  lessons: [
    { id: 'cake-3-1', code: '3.1', title: 'Buttercream basics', kind: 'video', minutes: 12, sizeMb: 160, status: 'completed', download: 'saved' },
    { id: 'cake-3-2', code: '3.2', title: 'Stabilising buttercream', kind: 'video', minutes: 18, sizeMb: 240, status: 'current', minutesLeft: 6, download: 'saved' },
    { id: 'cake-3-3', code: '3.3', title: 'Swiss meringue frosting', kind: 'video', minutes: 15, sizeMb: 210, status: 'available', watchedPct: 45, download: 'downloading', downloadPct: 45 },
    { id: 'cake-3-4', code: '3.4', title: 'Ganache drips', kind: 'video', minutes: 11, sizeMb: 160, status: 'available', download: 'queued' },
    { id: 'cake-3-5', code: '3.5', title: 'Frosting recipe sheet', kind: 'pdf', pages: 4, sizeMb: 2, status: 'available', download: 'none' },
    { id: 'cake-3-6', code: '3.6', title: 'Covering a cake', kind: 'video', minutes: 14, sizeMb: 190, status: 'locked', lockedReason: 'Finish 3.3 to unlock', download: 'none' },
  ],
};

function completedModule(courseId: string, number: number, title: string, count: number, saved = 0): Module {
  const m = simpleModule(courseId, number, title, count, count);
  m.lessons.forEach((l, i) => {
    l.download = i < saved ? 'saved' : 'none';
  });
  return m;
}

export const courses: Course[] = [
  {
    id: 'cake',
    title: 'Professional Cake Baking',
    shortTitle: 'Cake Baking',
    category: 'Baking',
    tint: '#F4EEF7',
    tintInk: '#6A1B9A',
    progressPct: 64,
    telegramGroup: 'Professional Cake Baking group',
    hasReview: false,
    certificate: { kind: 'locked', lessonsLeft: 8 },
    modules: [
      completedModule('cake', 1, 'Baking basics & tools', 6, 2),
      completedModule('cake', 2, 'Sponges & bases', 7, 1),
      cakeModule3,
      { ...simpleModule('cake', 4, 'Decorating & piping', 3, 0), lessons: simpleModule('cake', 4, 'Decorating & piping', 3, 0).lessons.map((l) => ({ ...l, status: 'locked' as const, lockedReason: 'Finish Module 3 to unlock' })) },
    ],
  },
  {
    id: 'mixology',
    title: 'Mixology & Mocktails',
    shortTitle: 'Mixology',
    category: 'Drinks',
    tint: '#FEF3DE',
    tintInk: '#8A5600',
    progressPct: 30,
    telegramGroup: 'Mixology & Mocktails group',
    hasReview: false,
    certificate: { kind: 'locked', lessonsLeft: 14 },
    modules: [
      completedModule('mixology', 1, 'Bar tools & basics', 6),
      simpleModule('mixology', 2, 'Syrups & mocktails', 6, 0),
      simpleModule('mixology', 3, 'Party punches', 8, 0),
    ],
  },
  {
    id: 'soap',
    title: 'Soap & Candle Making',
    shortTitle: 'Soap & Candles',
    category: 'Crafts',
    tint: '#E7F5EE',
    tintInk: '#1E6B45',
    progressPct: 8,
    hasReview: false,
    certificate: { kind: 'locked', lessonsLeft: 23 },
    modules: [simpleModule('soap', 1, 'Safety & supplies', 6, 2), simpleModule('soap', 2, 'Cold process soap', 8, 0), simpleModule('soap', 3, 'Candles', 11, 0)],
  },
  {
    id: 'paper',
    title: 'Paper Crafts & Gift Boxes',
    shortTitle: 'Paper Crafts',
    category: 'Crafts',
    tint: '#F4EEF7',
    tintInk: '#6A1B9A',
    progressPct: 100,
    completedOn: '26 Nov',
    hasReview: false,
    certificate: { kind: 'approved', approvedOn: '28 Nov' },
    modules: [completedModule('paper', 1, 'Folding & cutting', 6, 3), completedModule('paper', 2, 'Gift boxes', 6)],
  },
  {
    id: 'smallchops',
    title: 'Small Chops & Catering',
    shortTitle: 'Small Chops',
    category: 'Catering',
    tint: '#FEF3DE',
    tintInk: '#8A5600',
    progressPct: 100,
    completedOn: '3 Dec',
    hasReview: false,
    certificate: { kind: 'needs_review' },
    modules: [completedModule('smallchops', 1, 'Puff-puff & buns', 6), completedModule('smallchops', 2, 'Samosa & spring rolls', 6)],
  },
  {
    id: 'beads',
    title: 'Bead Jewellery Making',
    shortTitle: 'Bead Jewellery',
    category: 'Crafts',
    tint: '#E7F5EE',
    tintInk: '#1E6B45',
    progressPct: 100,
    completedOn: '18 Nov',
    hasReview: true,
    certificate: { kind: 'needs_changes', reason: 'Please add a clear photo of the finished necklace clasp.' },
    modules: [completedModule('beads', 1, 'Beads & tools', 6), completedModule('beads', 2, 'Necklaces', 6)],
  },
];

export const notes: Note[] = [
  {
    id: 'n1',
    courseId: 'cake',
    lessonCode: '3.2',
    lessonTitle: 'Stabilising buttercream',
    timestamp: '08:14',
    when: 'Today',
    text: 'Use 1 part butter to 2 parts icing sugar. Chill 15 min before the crumb coat so it holds in hot weather.',
  },
  {
    id: 'n2',
    courseId: 'cake',
    lessonCode: '3.1',
    lessonTitle: 'Buttercream basics',
    timestamp: '03:40',
    when: 'Mon',
    text: 'Beat butter alone for 5 minutes first, until pale.',
    pendingSync: true,
  },
  {
    id: 'n3',
    courseId: 'mixology',
    lessonCode: '2.4',
    lessonTitle: 'Mocktail syrups',
    timestamp: '11:02',
    when: '2 Dec',
    text: 'Simple syrup keeps 2 weeks in the fridge. Label the date on the bottle.',
  },
];

export const notifications: AppNotification[] = [
  { id: 'a1', kind: 'certificate', title: 'Your certificate is ready', body: 'Paper Crafts & Gift Boxes was approved. Download or share it now.', when: '9:14 AM', group: 'today', unread: true, href: '/certificates' },
  { id: 'a2', kind: 'checkin', title: 'Go online in the next 2 days', body: 'Your 8 saved lessons need a quick check-in to keep playing offline.', when: '8:00 AM', group: 'today', unread: true, href: '/renew' },
  { id: 'a3', kind: 'download', title: 'Module 3 is ready offline', body: '5 lessons from Professional Cake Baking finished downloading.', when: '7:42 AM', group: 'today', unread: false, href: '/downloads' },
  { id: 'a4', kind: 'changes', title: 'Certificate needs changes', body: 'Bead Jewellery Making: see what to fix and re-submit.', when: 'Yesterday', group: 'earlier', unread: false, href: '/certificates' },
  { id: 'a5', kind: 'review', title: 'How was Paper Crafts?', body: 'You finished the course. Leave a quick review to help other students.', when: 'Mon', group: 'earlier', unread: false, href: '/review/paper' },
  { id: 'a6', kind: 'lesson', title: 'New lesson in your course', body: 'Mixology & Mocktails: "Layered party punch" was added.', when: '2 Dec', group: 'earlier', unread: false, href: '/course/mixology' },
];

export const practicals: Practical[] = [
  { id: 'p1', name: 'Bisi A.', course: 'Cake Baking', tint: '#FEF3DE' },
  { id: 'p2', name: 'Ngozi O.', course: 'Paper Crafts', tint: '#F4EEF7' },
  { id: 'p3', name: 'Halima S.', course: 'Small Chops', tint: '#E7F5EE' },
  { id: 'p4', name: 'Tolu M.', course: 'Mixology', tint: '#FDECEC' },
];

export const stats = {
  lessonsDoneThisWeek: 5,
  offlineCheckIn: { daysLeft: 2, lastCheckIn: '13 Nov', daysAgo: 28, playableUntil: '10 Jan' },
  storage: { freeGb: 6.2, otherAppsPct: 58 },
  devices: { used: 1, max: 2 },
};
