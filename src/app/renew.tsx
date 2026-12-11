import { useNetworkState } from 'expo-network';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { PrimaryButton, back, useBottomPad, useTopPad } from '@/components/ui';
import { stats } from '@/data/sample';
import { savedLessons, useApp } from '@/data/store';
import { colors } from '@/theme';

const CHECK_IN_DAYS = 30;

/** Design "10 Licence renewal" dialog: saved lessons need a check-in every 30 days. */
export default function Renew() {
  const { courses } = useApp();
  const net = useNetworkState();
  const top = useTopPad(180);
  const bottom = useBottomPad(44);
  const saved = courses.reduce((n, c) => n + savedLessons(c).length, 0);
  const { daysLeft, lastCheckIn, daysAgo } = stats.offlineCheckIn;
  const close = () => back('/downloads');
  // The real check-in calls the website's licence endpoint; until then, being online is enough.
  const checkIn = () => close();

  return (
    <View style={{ flex: 1 }}>
      <Pressable accessibilityLabel="Close" onPress={close} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(14,11,18,0.55)' }} />
      <View
        accessibilityRole="alert"
        accessibilityViewIsModal
        style={{ position: 'absolute', left: 20, right: 20, top, backgroundColor: colors.white, borderRadius: 24, paddingTop: 26, paddingHorizontal: 22, paddingBottom: 22, alignItems: 'center', gap: 12, boxShadow: '0 24px 48px -12px rgba(14,11,18,0.4)' }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="refresh" size={28} color={colors.primary} />
        </View>
        <Txt size={21} weight={700} lh={1.25} align="center" style={{ marginTop: 4 }} accessibilityRole="header">
          Go online to keep your lessons
        </Txt>
        <Txt size={15} lh={1.5} color={colors.body} align="center">
          Saved lessons need a quick check-in once every 30 days. Connect to the internet for a few seconds and they&apos;ll stay playable offline.
        </Txt>
        <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 6, padding: 14, borderRadius: 14, backgroundColor: colors.amberBg }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt size={14} weight={600} color={colors.amberInk}>
              {daysLeft} days left
            </Txt>
            <Txt size={14} color={colors.amberInk}>
              {saved} lessons
            </Txt>
          </View>
          <View style={{ height: 6, borderRadius: 99, backgroundColor: 'rgba(107,66,0,0.15)' }}>
            <View style={{ width: `${Math.round((daysAgo / CHECK_IN_DAYS) * 100)}%`, height: 6, borderRadius: 99, backgroundColor: colors.amber }} />
          </View>
          <Txt size={12} color={colors.amberInk}>
            Last check-in: {lastCheckIn}, {daysAgo} days ago
          </Txt>
        </View>
        <PrimaryButton label="Check in now" onPress={checkIn} disabled={net.isInternetReachable === false} style={{ alignSelf: 'stretch', marginTop: 8 }} />
        <Pressable accessibilityRole="button" onPress={close} style={{ alignSelf: 'stretch', height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
          <Txt size={15} weight={500}>
            Remind me later
          </Txt>
        </Pressable>
      </View>
      <Txt pointerEvents="none" size={13} lh={1.5} color={colors.primaryLight} align="center" style={{ position: 'absolute', left: 32, right: 32, bottom }}>
        After 30 days without a check-in, saved lessons pause until you reconnect. Nothing is deleted.
      </Txt>
    </View>
  );
}
