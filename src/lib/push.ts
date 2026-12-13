import Constants, { ExecutionEnvironment } from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { Platform } from 'react-native';
import type * as OneSignalModule from 'react-native-onesignal';

// Push notifications through OneSignal: messages the team sends from the website's admin
// (App Notifications) reach the phone even when the app is closed. The website sends to the
// OneSignal subscription id this phone reports, and only while the student is signed in here.

const APP_ID = process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID ?? '';

/**
 * OneSignal is native code, so it exists only in a build of this app: not on the web and not
 * in Expo Go (loading it there would crash). Without an app id there is nothing to talk to.
 */
const available = Platform.OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient && APP_ID.length > 0;

let sdk: typeof OneSignalModule.OneSignal | null = null;
/** Screen to open for a tapped push, kept until the app's screens are ready. */
let pendingHref: Href | null = null;
const tapListeners = new Set<() => void>();
const arrivalListeners = new Set<() => void>();

if (available) {
  // Loaded only here, so Expo Go and the web never touch the native module.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  sdk = (require('react-native-onesignal') as typeof OneSignalModule).OneSignal;
  sdk.initialize(APP_ID);
  // Added at start-up so a tap that launched the app is not missed.
  sdk.Notifications.addEventListener('click', (event: OneSignalModule.NotificationClickEvent) => {
    const href = (event.notification.additionalData as { href?: unknown } | undefined)?.href;
    pendingHref = (typeof href === 'string' && href.startsWith('/') ? href : '/notifications') as Href;
    tapListeners.forEach((fn) => fn());
  });
  // With the app open the push still shows as a banner; the Notifications list refreshes too.
  sdk.Notifications.addEventListener('foregroundWillDisplay', () => arrivalListeners.forEach((fn) => fn()));
} else if (__DEV__ && Platform.OS !== 'web') {
  console.info('[push] off here: needs a development build and EXPO_PUBLIC_ONESIGNAL_APP_ID');
}

/**
 * Links this phone to the signed-in student, asks to show notifications (the phone remembers
 * the answer), and reports this phone's subscription id, or null while pushes are off.
 * Returns a function that stops listening.
 */
export function pushSignIn(userId: string, report: (subscriptionId: string | null) => void): () => void {
  const onesignal = sdk;
  if (!onesignal) return () => {};
  onesignal.login(userId);

  let last: string | null | undefined;
  const send = (id: string | null | undefined, optedIn: boolean) => {
    const next = optedIn && id ? id : null;
    if (next === last) return;
    last = next;
    report(next);
  };
  const onChange = ({ current }: OneSignalModule.PushSubscriptionChangedState) => send(current.id, current.optedIn);
  onesignal.User.pushSubscription.addEventListener('change', onChange);

  void (async () => {
    await onesignal.Notifications.requestPermission(false);
    const [id, optedIn] = await Promise.all([onesignal.User.pushSubscription.getIdAsync(), onesignal.User.pushSubscription.getOptedInAsync()]);
    send(id, optedIn);
  })().catch((e) => console.warn('[push] could not set up', e));

  return () => onesignal.User.pushSubscription.removeEventListener('change', onChange);
}

/** Unlinks this phone from the student, so pushes for her stop arriving here. */
export function pushSignOut() {
  sdk?.logout();
}

/**
 * Opens the screen a tapped push names (Notifications by default), including a tap that
 * started the app, and calls `onReceived` when a push arrives while the app is open.
 * Use where the signed-in screens exist.
 */
export function usePushNotifications(onReceived: () => void) {
  const openPending = useEffectEvent(() => {
    if (!pendingHref) return;
    const href = pendingHref;
    pendingHref = null;
    onReceived();
    router.push(href);
  });
  const arrived = useEffectEvent(() => onReceived());

  useEffect(() => {
    const tap = () => openPending();
    const arrival = () => arrived();
    tap(); // a tap that started the app
    tapListeners.add(tap);
    arrivalListeners.add(arrival);
    return () => {
      tapListeners.delete(tap);
      arrivalListeners.delete(arrival);
    };
  }, []);
}
