import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationPriority } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Saving lessons shows in the phone's notification panel: a silent "Saving lessons" notice
 * that updates as lessons download (Android), then "Lessons saved" when they are done.
 * These are made on the phone; pushes from the website go through OneSignal (lib/push.ts).
 */

const CHANNEL = 'downloads';
const PROGRESS_ID = 'downloads-progress';
const DONE_ID = 'downloads-done';
const supported = Platform.OS === 'android' || Platform.OS === 'ios';

let ready: Promise<boolean> | null = null;

/** Sets up the quiet channel and asks to show notifications (once). */
function prepare(): Promise<boolean> {
  ready ??= (async () => {
    if (!supported) return false;
    try {
      Notifications.setNotificationHandler({
        // Only this file posts through expo-notifications, so these rules cover download notices only.
        handleNotification: async (n) => {
          const done = n.request.identifier === DONE_ID;
          return { shouldShowBanner: done, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false };
        },
      });
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHANNEL, {
          name: 'Lesson downloads',
          description: 'Shows lessons being saved for offline viewing.',
          importance: AndroidImportance.LOW,
          sound: null,
          vibrationPattern: null,
          enableVibrate: false,
          showBadge: false,
        });
      }
      const current = await Notifications.getPermissionsAsync();
      if (current.granted) return true;
      if (!current.canAskAgain) return false;
      return (await Notifications.requestPermissionsAsync()).granted;
    } catch (e) {
      console.warn('[download-notice] not available', e);
      return false;
    }
  })();
  return ready;
}

let lastProgressAt = 0;
let lastProgressText = '';

export type ProgressNotice = {
  courseTitle: string;
  /** Lessons finished in this round of downloads. */
  done: number;
  total: number;
  /** Percent of the lesson downloading now. */
  pct: number;
  waitingFor: 'wifi' | 'internet' | null;
};

/** Updates the "Saving lessons" notice. Android only: iPhones don't show progress notices. */
export async function showDownloadProgress(p: ProgressNotice) {
  if (Platform.OS !== 'android' || !(await prepare())) return;
  const body = p.waitingFor
    ? `Waiting for ${p.waitingFor === 'wifi' ? 'Wi‑Fi' : 'internet'} · ${p.done} of ${p.total} saved`
    : `Lesson ${Math.min(p.done + 1, p.total)} of ${p.total} · ${p.pct}%`;
  const t = Date.now();
  // Updating too often makes the phone drop updates; every 1.5 s is plenty.
  if (body === lastProgressText || (t - lastProgressAt < 1500 && !p.waitingFor)) return;
  lastProgressAt = t;
  lastProgressText = body;
  await Notifications.scheduleNotificationAsync({
    identifier: PROGRESS_ID,
    content: {
      title: `Saving ${p.courseTitle}`,
      body,
      data: { href: '/downloads' },
      sticky: true,
      autoDismiss: false,
      sound: false,
      priority: AndroidNotificationPriority.LOW,
    },
    trigger: { channelId: CHANNEL },
  }).catch((e) => console.warn('[download-notice] progress', e));
}

export async function clearDownloadProgress() {
  lastProgressText = '';
  if (!supported) return;
  await Notifications.dismissNotificationAsync(PROGRESS_ID).catch(() => {});
}

/** "4 lessons saved": shown once a round of downloads is finished. */
export async function showDownloadsDone(count: number, courseTitle: string) {
  await clearDownloadProgress();
  if (!count || !(await prepare())) return;
  await Notifications.scheduleNotificationAsync({
    identifier: DONE_ID,
    content: {
      title: count === 1 ? 'Lesson saved' : `${count} lessons saved`,
      body: `${courseTitle} is ready to watch offline, even without internet.`,
      data: { href: '/downloads' },
      sound: false,
    },
    trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
  }).catch((e) => console.warn('[download-notice] done', e));
}

/** Tapping a download notice opens the Downloads tab. */
export function useDownloadNoticeTaps() {
  useEffect(() => {
    if (!supported) return;
    const open = (r: Notifications.NotificationResponse | null) => {
      const href = r?.notification.request.content.data?.href;
      if (typeof href !== 'string' || !href.startsWith('/')) return;
      Notifications.clearLastNotificationResponse(); // so the next app start doesn't open it again
      router.push(href as Href);
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
}
