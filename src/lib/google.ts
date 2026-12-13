import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import type * as GoogleModule from '@react-native-google-signin/google-signin';

// "Continue with Google" on the sign-in screen. Google's own account picker opens, and the
// ID token it returns goes to the website (/auth/google), which checks it with Google and
// signs the student in to the matching account, or makes one.
//
// The token is asked for the website's Google client (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, the
// same id as the website's NEXT_PUBLIC_GOOGLE_CLIENT_ID), so the website accepts it as it is.
// Google recognises the app itself from the Android and iOS clients made in Google Cloud.

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';

/**
 * Google sign-in is native code, so it exists only in a build of this app: not on the web and
 * not in Expo Go (loading it there would crash). It also needs the client ids above.
 */
export const googleAvailable =
  Platform.OS !== 'web' &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient &&
  WEB_CLIENT_ID.length > 0 &&
  (Platform.OS !== 'ios' || IOS_CLIENT_ID.length > 0);

let sdk: typeof GoogleModule | null = null;

if (googleAvailable) {
  // Loaded only here, so Expo Go and the web never touch the native module.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  sdk = require('@react-native-google-signin/google-signin') as typeof GoogleModule;
  sdk.GoogleSignin.configure({
    webClientId: WEB_CLIENT_ID,
    ...(IOS_CLIENT_ID ? { iosClientId: IOS_CLIENT_ID } : {}),
    // Only who she is: name, email address and picture.
    scopes: ['profile', 'email'],
  });
} else if (__DEV__ && Platform.OS !== 'web') {
  console.info('[google] off here: needs a development build and the EXPO_PUBLIC_GOOGLE_* client ids');
}

/**
 * Opens Google's account picker and returns the ID token for the chosen account, or null if
 * she closed the picker. Throws an Error with a message to show.
 */
export async function pickGoogleAccount(): Promise<string | null> {
  if (!sdk) throw new Error('Google sign-in is not available in this version of the app. Sign in with your email address and password.');
  const { GoogleSignin, isCancelledResponse, isErrorWithCode, statusCodes } = sdk;
  let response: GoogleModule.SignInResponse;
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    response = await GoogleSignin.signIn();
  } catch (e) {
    if (isErrorWithCode(e)) {
      if (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS) return null;
      if (e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Google sign-in needs Google Play services on this phone. Sign in with your email address and password instead.');
      }
      // Code "10" (DEVELOPER_ERROR) means Google doesn't know this build: its SHA-1 isn't in Google Cloud.
      if (__DEV__) console.warn('[google] sign-in failed', e.code, e.message);
    }
    throw new Error("Couldn't sign in with Google. Please try again, or sign in with your email address and password.");
  }
  if (isCancelledResponse(response)) return null;
  if (!response.data.idToken) throw new Error('Google did not send your sign-in details. Please try again.');
  return response.data.idToken;
}

/** Forgets the Google account on this phone, so the next sign-in shows the account picker again. */
export function googleSignOut() {
  if (sdk) void sdk.GoogleSignin.signOut().catch(() => {});
}
