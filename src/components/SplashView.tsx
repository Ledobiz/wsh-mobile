import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, shadows } from '@/theme';
import { Txt } from './Txt';

/** Design "00 Splash": purple screen, logo in a white circle, tagline and a loading bar. */
export function SplashView() {
  const { bottom } = useSafeAreaInsets();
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
        <View accessibilityRole="progressbar" accessibilityLabel="Loading" style={{ width: 120, height: 4, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.2)' }}>
          <View style={{ width: '40%', height: 4, borderRadius: 99, backgroundColor: colors.amber }} />
        </View>
        <Txt size={13} color={colors.primaryOnDark}>
          Getting your lessons ready
        </Txt>
      </View>
    </View>
  );
}
