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
import { useSegments } from 'expo-router';
import { Stack } from 'expo-router/stack';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { WithOfflineBar } from '@/components/OfflineBar';
import { SplashView } from '@/components/SplashView';
import { AppProvider, useApp } from '@/data/store';
import { useDownloadNoticeTaps } from '@/lib/download-notice';
import { usePushNotifications } from '@/lib/push';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();
// The app is upright everywhere; only the video player can turn sideways (it unlocks this itself).
ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Outfit_300Light, Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold,
    // Certificate preview only, to match the printed certificate.
    Playball_400Regular, ZillaSlab_700Bold, Hind_500Medium,
  });
  // The phone's own splash hands over to the branded one as soon as the fonts are in.
  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <AppProvider>
        <Gate />
      </AppProvider>
    </SafeAreaProvider>
  );
}

/** Keeps the splash up until the saved session and courses are restored and its bar has filled. */
function Gate() {
  const { restored, startup } = useApp();
  const [barFull, setBarFull] = useState(false);
  return restored && barFull ? <Navigator /> : <SplashView step={startup} onDone={() => setBarFull(true)} />;
}

function Navigator() {
  const { signedIn, refresh } = useApp();
  // A tapped push opens its screen; one that arrives while the app is open refreshes the list.
  usePushNotifications(refresh);
  useDownloadNoticeTaps();
  // The video player shows its own offline notice and can fill the screen sideways.
  const inPlayer = useSegments()[0] === 'player';
  return (
    <WithOfflineBar hidden={inPlayer}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="forgot-password" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="course/[id]" />
          <Stack.Screen name="download/[id]" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
          <Stack.Screen name="player/[course]/[lesson]" />
          <Stack.Screen name="file/[course]/[lesson]" />
          <Stack.Screen name="lessons/[id]" options={{ presentation: 'transparentModal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: 'transparent' } }} />
          <Stack.Screen name="protection" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="renew" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
          <Stack.Screen name="notes" />
          <Stack.Screen name="certificates" />
          <Stack.Screen name="review-first/[id]" />
          <Stack.Screen name="certificate-request/[id]" />
          <Stack.Screen name="reviews" />
          <Stack.Screen name="review/[id]" />
          <Stack.Screen name="delete-account" />
          <Stack.Screen name="profile-edit" />
        </Stack.Protected>
      </Stack>
    </WithOfflineBar>
  );
}
