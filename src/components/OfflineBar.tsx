import { useNetworkState } from 'expo-network';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme';
import { Icon } from './Icon';
import { Txt } from './Txt';

/** How long "Back online" stays up after the connection returns. */
const BACK_ONLINE_MS = 2500;

/**
 * A strip along the bottom of the app, like YouTube's: "No connection" while offline, then
 * "Back online" for a moment. The app above it shrinks to make room, so it never covers a
 * button, and the strip itself takes the space of the phone's home indicator.
 */
export function WithOfflineBar({ children, hidden }: { children: ReactNode; hidden?: boolean }) {
  const insets = useSafeAreaInsets();
  const net = useNetworkState();
  // Unknown (still checking) counts as online, so the bar never flashes at start-up.
  const online = net.isConnected !== false && net.isInternetReachable !== false;

  // "Back online" shows when the connection returns, until its timer runs out.
  const [backOnline, setBackOnline] = useState(false);
  const [wasOnline, setWasOnline] = useState(online);
  if (online !== wasOnline) {
    setWasOnline(online);
    setBackOnline(online);
  }
  useEffect(() => {
    if (!backOnline) return;
    const t = setTimeout(() => setBackOnline(false), BACK_ONLINE_MS);
    return () => clearTimeout(t);
  }, [backOnline]);

  const show = !hidden && (!online || backOnline);
  return (
    <View style={{ flex: 1 }}>
      {/* While the strip is up, it sits under the app and owns the home indicator space. */}
      <SafeAreaInsetsContext.Provider value={show ? { ...insets, bottom: 0 } : insets}>
        <View style={{ flex: 1 }}>{children}</View>
      </SafeAreaInsetsContext.Provider>
      {show ? (
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            paddingTop: 8,
            paddingBottom: Math.max(insets.bottom, 8),
            backgroundColor: online ? colors.success : '#2B2730',
          }}>
          <Icon name={online ? 'check' : 'wifiOff'} size={15} color={colors.white} strokeWidth={2.2} />
          <Txt size={13} weight={500} color={colors.white}>
            {online ? 'Back online' : 'No connection'}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}
