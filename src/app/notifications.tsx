import type { Href } from 'expo-router';
import { Pressable, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { Icon, type IconName } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { BackHeader, Screen, SectionLabel, back, go } from '@/components/ui';
import { useApp } from '@/data/store';
import type { AppNotification, NotificationKind } from '@/data/types';
import { colors } from '@/theme';

const LOOK: Record<NotificationKind, { icon: IconName; bg: string; fg: string }> = {
  certificate: { icon: 'award', bg: colors.successBg, fg: colors.successInk },
  checkin: { icon: 'refresh', bg: colors.amberBg, fg: colors.amberDeep },
  download: { icon: 'download', bg: colors.primaryLight, fg: colors.primary },
  changes: { icon: 'alertTriangle', bg: colors.dangerBg, fg: colors.danger },
  review: { icon: 'star', bg: colors.primaryLight, fg: colors.primary },
  lesson: { icon: 'bookOpen', bg: colors.successBg, fg: colors.successInk },
};

/** Design "02c Notifications". */
export default function Notifications() {
  const { notifications, markAllRead } = useApp();
  const today = notifications.filter((n) => n.group === 'today');
  const earlier = notifications.filter((n) => n.group === 'earlier');

  return (
    <Screen top={52} gap={12} px={0}>
      <View style={{ paddingHorizontal: 20 }}>
        <BackHeader
          title="Notifications"
          onBack={() => back('/')}
          right={
            <Pressable accessibilityRole="button" onPress={markAllRead} hitSlop={8} style={{ height: 36, paddingHorizontal: 4, justifyContent: 'center' }}>
              <Txt size={14} weight={500} color={colors.primary}>
                Mark all read
              </Txt>
            </Pressable>
          }
        />
      </View>

      {notifications.length === 0 ? (
        <View style={{ paddingHorizontal: 20 }}>
          <EmptyState icon="bell" title="You're all caught up" body="News about your lessons, reviews and certificates will show up here." />
        </View>
      ) : null}
      {today.length ? <Group label="Today" items={today} first /> : null}
      {earlier.length ? <Group label="Earlier" items={earlier} /> : null}

      <Pressable accessibilityRole="button" onPress={() => go('/profile')} style={{ marginTop: 6, marginHorizontal: 20, height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <Icon name="settings" size={16} color={colors.primary} />
        <Txt size={14} weight={500} color={colors.primary}>
          Notification settings
        </Txt>
      </Pressable>
    </Screen>
  );
}

function Group({ label, items, first }: { label: string; items: AppNotification[]; first?: boolean }) {
  return (
    <>
      <SectionLabel style={{ marginTop: first ? 4 : 8, marginHorizontal: 20 }}>{label}</SectionLabel>
      <View style={{ backgroundColor: colors.white, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.borderSoft }}>
        {items.map((n, i) => {
          const look = LOOK[n.kind];
          return (
            <Pressable
              key={n.id}
              accessibilityRole="button"
              accessibilityLabel={`${n.unread ? 'Unread. ' : ''}${n.title}. ${n.body}`}
              onPress={() => go(n.href as Href)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                gap: 12,
                paddingVertical: 12,
                paddingHorizontal: 20,
                backgroundColor: pressed ? colors.chip : n.unread ? colors.primaryTint : colors.white,
                borderBottomWidth: i === items.length - 1 ? 0 : 1,
                borderBottomColor: colors.borderSoft,
              })}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: look.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={look.icon} size={19} color={look.fg} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt size={14} weight={600} lh={1.35}>
                  {n.title}
                </Txt>
                <Txt size={13} lh={1.35} color={colors.body}>
                  {n.body}
                </Txt>
                <Txt size={12} lh={1.35} color={colors.muted}>
                  {n.when}
                </Txt>
              </View>
              {n.unread ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary, marginTop: 6 }} /> : null}
            </Pressable>
          );
        })}
      </View>
    </>
  );
}
