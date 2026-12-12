import {
  Outfit_300Light,
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  useFonts,
} from '@expo-google-fonts/outfit';
import { Hind_500Medium } from '@expo-google-fonts/hind';
import { Playball_400Regular } from '@expo-google-fonts/playball';
import { ZillaSlab_700Bold } from '@expo-google-fonts/zilla-slab';
import { Stack } from 'expo-router/stack';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SplashView } from '@/components/SplashView';
import { AppProvider, useApp } from '@/data/store';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();
// The app is upright everywhere; only the video player can turn sideways (it unlocks this itself).
ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});

/** How long the branded splash ("Getting your lessons ready") stays up after fonts load. */
const SPLASH_MS = 1200;

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Outfit_300Light, Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold,
    // Certificate preview only, to match the printed certificate.
    Playball_400Regular, ZillaSlab_700Bold, Hind_500Medium,
  });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!fontsLoaded) return;
    SplashScreen.hideAsync();
    const t = setTimeout(() => setReady(true), SPLASH_MS);
    return () => clearTimeout(t);
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <AppProvider>
        <Gate splashDone={ready} />
      </AppProvider>
    </SafeAreaProvider>
  );
}

/** Keeps the splash up until the saved session and courses are restored. */
function Gate({ splashDone }: { splashDone: boolean }) {
  const { restored } = useApp();
  return splashDone && restored ? <Navigator /> : <SplashView />;
}

function Navigator() {
  const { signedIn } = useApp();
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="course/[id]" />
          <Stack.Screen name="download/[id]" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
          <Stack.Screen name="player/[course]/[lesson]" />
          <Stack.Screen name="lessons/[id]" options={{ presentation: 'transparentModal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: 'transparent' } }} />
          <Stack.Screen name="protection" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="renew" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
          <Stack.Screen name="notes" />
          <Stack.Screen name="certificates" />
          <Stack.Screen name="review-first/[id]" />
          <Stack.Screen name="certificate-request/[id]" />
          <Stack.Screen name="review/[id]" />
          <Stack.Screen name="delete-account" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
