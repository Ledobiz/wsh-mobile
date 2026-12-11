import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/components/TabBar';

/** Home, My courses, Downloads and Profile, with the design's own tab bar. */
export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="courses" />
      <Tabs.Screen name="downloads" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
