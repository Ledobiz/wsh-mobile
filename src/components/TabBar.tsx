import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Home', icon: 'home' },
  courses: { label: 'My courses', icon: 'bookOpen' },
  downloads: { label: 'Downloads', icon: 'download' },
  profile: { label: 'Profile', icon: 'user' },
};

/** Design "Component: tab bar": 84px tall, 4 equal columns, purple when active. */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: colors.white,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        paddingTop: 8,
        paddingHorizontal: 8,
        // The design reserves 24px for the home indicator on an 844pt iPhone (34pt inset).
        paddingBottom: Math.max(insets.bottom - 10, 12),
      }}>
      {state.routes.map((route, i) => {
        const tab = TABS[route.name];
        if (!tab) return null;
        const active = state.index === i;
        const color = active ? colors.primary : colors.muted;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
            onPress={() => {
              if (!active) navigateToTab(route.key);
            }}
            style={{ flex: 1, height: 52, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <Icon name={tab.icon} size={22} color={color} />
            <Txt size={11} weight={500} color={color}>
              {tab.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
