import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { StartupStep } from '@/data/store';
import { colors, shadows } from '@/theme';
import { Txt } from './Txt';

const BAR_WIDTH = 120;

/** How far along the bar is at each start-up step, and what it says. */
const STEPS: Record<StartupStep, { at: number; label: string }> = {
  session: { at: 0.3, label: 'Checking your account' },
  saved: { at: 0.6, label: 'Getting your lessons ready' },
  courses: { at: 0.7, label: 'Loading your courses' },
  ready: { at: 1, label: 'Getting your lessons ready' },
};

/**
 * Design "00 Splash": purple screen, logo in a white circle, tagline and a loading bar.
 * The bar follows start-up: it moves to each step's place, keeps creeping slowly while a
 * step waits (e.g. on a slow connection), and fills up before `onDone` opens the app.
 */
export function SplashView({ step = 'session', onDone }: { step?: StartupStep; onDone?: () => void }) {
  const { bottom } = useSafeAreaInsets();
  // Created once; the animation drives it outside of React.
  const [progress] = useState(() => new Animated.Value(0));
  const [translateX] = useState(() => progress.interpolate({ inputRange: [0, 1], outputRange: [-BAR_WIDTH, 0], extrapolate: 'clamp' }));
  const finish = useRef(onDone);
  useEffect(() => {
    finish.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const { at } = STEPS[step];
    if (at >= 1) {
      const fill = Animated.timing(progress, { toValue: 1, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: true });
      fill.start(({ finished }) => finished && finish.current?.());
      return () => fill.stop();
    }
    // Reach this step quickly, then creep on towards the next one so a long wait never looks stuck.
    const run = Animated.sequence([
      Animated.timing(progress, { toValue: at, duration: 500, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(progress, { toValue: Math.min(at + 0.2, 0.92), duration: 12_000, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    run.start();
    return () => run.stop();
  }, [step, progress]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, overflow: 'hidden' }}>
      <StatusBar style="light" />
      {/* Two faint rings, centred 40px above the middle of the screen. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: '50%', left: '50%', width: 520, height: 520, marginTop: -300, marginLeft: -260, borderRadius: 260, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: '50%', left: '50%', width: 380, height: 380, marginTop: -230, marginLeft: -190, borderRadius: 190, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }} />

      <View style={{ alignItems: 'center', gap: 20, marginTop: -60 }}>
        <View style={{ width: 148, height: 148, borderRadius: 74, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: shadows.logo }}>
          <Image source={require('@/assets/images/logo-full.jpeg')} style={{ width: 142, height: 142 }} contentFit="contain" accessibilityLabel="Women Skills Hub logo" />
        </View>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Txt size={30} weight={700} ls={-0.01} color={colors.white} align="center">
            Women Skills Hub
          </Txt>
          <Txt size={15} color={colors.primaryOnDark} align="center">
            Building Confidence Through Skills
          </Txt>
        </View>
      </View>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 72 + Math.max(0, bottom - 34), alignItems: 'center', gap: 12 }}>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={STEPS[step].label}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(STEPS[step].at * 100) }}
          style={{ width: BAR_WIDTH, height: 4, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
          {/* A full-width bar slid in from the left, so it can animate on the native thread. */}
          <Animated.View style={{ width: BAR_WIDTH, height: 4, borderRadius: 99, backgroundColor: colors.amber, transform: [{ translateX }] }} />
        </View>
        <Txt size={13} color={colors.primaryOnDark}>
          {STEPS[step].label}
        </Txt>
      </View>
    </View>
  );
}
