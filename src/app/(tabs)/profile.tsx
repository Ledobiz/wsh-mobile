import { Image } from 'expo-image';
import { useEffect, type ReactNode } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { Badge, Screen, SectionLabel, Toggle, go } from '@/components/ui';
import { formatBytes, useDownloads } from '@/data/downloads';
import { useApp } from '@/data/store';
import { links, openSite, SITE } from '@/lib/links';
import { colors } from '@/theme';

/** Design "13 Profile + download settings". */
export default function Profile() {
  const { courses, notes, reviews, wifiOnly, setWifiOnly, quality, setQuality, signOut, student, refresh } = useApp();
  const certificatesReady = courses.filter((c) => c.certificate.kind === 'approved').length;
  const reviewsToWrite = courses.filter((c) => c.progressPct >= 100 && !c.hasReview).length;
  const initials = `${student.firstName[0] ?? ''}${student.lastName[0] ?? ''}`.toUpperCase();
  const { usedBytes, phones, loadPhones, managePhones, removeAll } = useDownloads();
  // How many phones hold saved lessons; quietly skipped when offline.
  useEffect(() => {
    loadPhones().catch(() => {});
  }, [loadPhones]);
  const phonesWithLessons = phones ? phones.filter((p) => p.hasDownloads).length : null;

  const confirmLogout = () =>
    Alert.alert('Log out?', 'Your downloads stay on this phone, locked, until you sign in again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: signOut },
    ]);

  return (
    <Screen top={52} gap={14} onRefresh={() => Promise.all([refresh(), loadPhones()])}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, overflow: 'hidden', backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
          {student.photo ? (
            <Image source={{ uri: student.photo }} style={{ width: 56, height: 56 }} contentFit="cover" accessibilityLabel="Your profile photo" />
          ) : (
            <Txt size={20} weight={700} color={colors.primary}>
              {initials}
            </Txt>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={20} weight={700} accessibilityRole="header">
            {student.firstName} {student.lastName}
          </Txt>
          <Txt size={13} color={colors.muted}>
            Student since {student.since}
          </Txt>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Edit profile" onPress={() => go('/profile-edit')} style={{ height: 36, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, justifyContent: 'center' }}>
          <Txt size={13} weight={500}>
            Edit
          </Txt>
        </Pressable>
      </View>

      <Group label="Learning">
        <Row icon="penLine" label="My notes" value={String(notes.length)} onPress={() => go('/notes')} />
        <Row icon="award" label="Certificates" value={certificatesReady ? `${certificatesReady} ready` : undefined} onPress={() => go('/certificates')} />
        <Row
          icon="star"
          label="My reviews"
          badge={reviewsToWrite ? `${reviewsToWrite} to write` : undefined}
          value={!reviewsToWrite && reviews.length ? String(reviews.length) : undefined}
          onPress={() => go('/reviews')}
          last
        />
      </Group>

      <Group label="Downloads">
        <Row label="Video quality" value={quality === 'standard' ? 'Standard' : 'High (HD)'} onPress={() => setQuality(quality === 'standard' ? 'high' : 'standard')} />
        <View style={{ height: 46, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.borderSoft }}>
          <Txt size={15} style={{ flex: 1 }}>
            Download on Wi‑Fi only
          </Txt>
          <Toggle value={wifiOnly} onChange={setWifiOnly} label="Download on Wi-Fi only" />
        </View>
        <Row label="Devices with downloads" value={phonesWithLessons === null ? undefined : `${phonesWithLessons} of 2`} onPress={() => void managePhones()} />
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            Alert.alert('Delete all downloads?', 'Saved lessons will be removed from this phone. You can download them again.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete', style: 'destructive', onPress: () => void removeAll() },
            ])
          }
          style={({ pressed }) => ({ height: 46, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: pressed ? colors.chip : colors.white })}>
          <Icon name="trash" size={18} color={colors.danger} />
          <Txt size={15} color={colors.danger} style={{ flex: 1 }}>
            Delete all downloads
          </Txt>
          <Txt size={13} color={colors.muted}>
            {formatBytes(usedBytes)}
          </Txt>
        </Pressable>
      </Group>

      <Group label="Account">
        <Row label="Payments & receipts" onPress={() => openSite(`${SITE}/learners/payments`)} />
        <Row label="Help & support" onPress={() => openSite(links.contact)} />
        <Pressable accessibilityRole="button" onPress={confirmLogout} style={({ pressed }) => ({ height: 46, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.borderSoft, backgroundColor: pressed ? colors.chip : colors.white })}>
          <Txt size={15} style={{ flex: 1 }}>
            Log out
          </Txt>
          <Txt size={12} color={colors.muted}>
            Downloads stay locked
          </Txt>
        </Pressable>
        <Row icon="userX" iconColor={colors.danger} iconSize={18} label="Delete account" labelColor={colors.danger} onPress={() => go('/delete-account')} last />
      </Group>
    </Screen>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <SectionLabel style={{ marginHorizontal: 4 }}>{label}</SectionLabel>
      <View style={{ borderRadius: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft, overflow: 'hidden' }}>{children}</View>
    </View>
  );
}

function Row({
  icon,
  iconColor = colors.primary,
  iconSize = 19,
  label,
  labelColor,
  value,
  badge,
  onPress,
  last,
}: {
  icon?: IconName;
  iconColor?: string;
  iconSize?: number;
  label: string;
  labelColor?: string;
  value?: string;
  badge?: string;
  onPress?: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        height: 46,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.borderSoft,
        backgroundColor: pressed ? colors.chip : colors.white,
      })}>
      {icon ? <Icon name={icon} size={iconSize} color={iconColor} /> : null}
      <Txt size={15} color={labelColor} style={{ flex: 1 }}>
        {label}
      </Txt>
      {value ? (
        <Txt size={13} color={colors.muted}>
          {value}
        </Txt>
      ) : null}
      {badge ? <Badge label={badge} bg={colors.amberBg} color={colors.amberInk} py={3} px={8} /> : null}
      <Icon name="chevronRight" size={16} color="#A1A1AA" />
    </Pressable>
  );
}
