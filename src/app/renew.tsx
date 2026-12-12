import { useNetworkState } from 'expo-network';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { PrimaryButton, back, useBottomPad, useTopPad } from '@/components/ui';
import { useDownloads } from '@/data/downloads';
import { savedLessons, useApp } from '@/data/store';
import { OFFLINE_DAYS } from '@/lib/offline';
import { colors } from '@/theme';

/** Design "10 Licence renewal" dialog: saved lessons need a check-in every 60 days. */
export default function Renew() {
  const { courses } = useApp();
  const { licence, checkIn: sendCheckIn } = useDownloads();
  const net = useNetworkState();
  const top = useTopPad(180);
  const bottom = useBottomPad(44);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saved = courses.reduce((n, c) => n + savedLessons(c).length, 0);
  const checkedInAt = licence.kind === 'ok' || licence.kind === 'expired' ? licence.checkedInAt : null;
  const daysLeft = licence.kind === 'ok' ? licence.daysLeft : 0;
  const daysAgo = licence.kind === 'ok' ? Math.max(0, OFFLINE_DAYS - licence.daysLeft) : OFFLINE_DAYS;
  const lastCheckIn = checkedInAt ? checkedInAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : null;
  const close = () => back('/downloads');
  const checkIn = async () => {
    setBusy(true);
    setError(null);
    try {
      await sendCheckIn();
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Check-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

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
          Saved lessons need a quick check-in once every {OFFLINE_DAYS} days. Connect to the internet for a few seconds and they&apos;ll stay playable offline.
        </Txt>
        <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 6, padding: 14, borderRadius: 14, backgroundColor: colors.amberBg }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt size={14} weight={600} color={colors.amberInk}>
              {daysLeft === 1 ? '1 day left' : `${daysLeft} days left`}
            </Txt>
            <Txt size={14} color={colors.amberInk}>
              {saved} lessons
            </Txt>
          </View>
          <View style={{ height: 6, borderRadius: 99, backgroundColor: 'rgba(107,66,0,0.15)' }}>
            <View style={{ width: `${Math.min(100, Math.round((daysAgo / OFFLINE_DAYS) * 100))}%`, height: 6, borderRadius: 99, backgroundColor: colors.amber }} />
          </View>
          <Txt size={12} color={colors.amberInk}>
            {lastCheckIn ? `Last check-in: ${lastCheckIn}, ${daysAgo === 0 ? 'today' : daysAgo === 1 ? '1 day ago' : `${daysAgo} days ago`}` : 'Not checked in on this phone yet'}
          </Txt>
        </View>
        {licence.kind === 'clock' ? (
          <Txt size={13} lh={1.45} color={colors.danger} align="center">
            Your phone&apos;s date looks wrong. Set the correct date and time, then check in.
          </Txt>
        ) : null}
        {error ? (
          <Txt size={13} lh={1.45} color={colors.danger} align="center" accessibilityRole="alert">
            {error}
          </Txt>
        ) : null}
        {busy ? (
          <View style={{ alignSelf: 'stretch', height: 52, marginTop: 8, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <PrimaryButton label="Check in now" onPress={checkIn} disabled={net.isInternetReachable === false} style={{ alignSelf: 'stretch', marginTop: 8 }} />
        )}
        <Pressable accessibilityRole="button" onPress={close} style={{ alignSelf: 'stretch', height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
          <Txt size={15} weight={500}>
            Remind me later
          </Txt>
        </Pressable>
      </View>
      <Txt pointerEvents="none" size={13} lh={1.5} color={colors.primaryLight} align="center" style={{ position: 'absolute', left: 32, right: 32, bottom }}>
        After {OFFLINE_DAYS} days without a check-in, saved lessons pause until you reconnect. Nothing is deleted.
      </Txt>
    </View>
  );
}
