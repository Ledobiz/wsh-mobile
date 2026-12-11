import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { useBottomPad, useTopPad } from '@/components/ui';
import { colors } from '@/theme';

/** Design "09 Screen recording blocked". */
export default function Protection() {
  const { width } = useWindowDimensions();
  const paddingTop = useTopPad(52);
  const paddingBottom = useBottomPad();
  const resume = () => (router.canGoBack() ? router.back() : router.replace('/courses'));
  const toCourse = () => router.dismissTo('/courses');

  return (
    <View style={{ flex: 1, backgroundColor: colors.dark, paddingTop }}>
      <StatusBar style="light" />
      <View style={{ width, height: Math.round((width * 219) / 390), backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center' }}>
        <Txt size={13} color="#8E8A96">
          Video hidden while recording
        </Txt>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ alignItems: 'center', gap: 14, paddingTop: 28, paddingHorizontal: 28 }}>
        <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: 'rgba(246,168,35,0.14)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="eyeOff" size={34} color={colors.amber} />
        </View>
        <Txt size={24} weight={700} lh={1.2} color={colors.white} align="center" style={{ marginTop: 6 }} accessibilityRole="header">
          Screen recording is on
        </Txt>
        <Txt size={15} lh={1.5} color="#C9C4D1" align="center" style={{ maxWidth: 310 }}>
          Lessons can&apos;t be recorded or screenshotted. Stop the recording and the lesson will continue from where you paused.
        </Txt>
        <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 16 }}>
          <Info icon="smartphone" text="Screenshots of lessons come out black." />
          <Info icon="user" text="Every lesson carries a faint watermark with your student ID." />
        </View>
      </ScrollView>

      <View style={{ paddingTop: 12, paddingHorizontal: 20, paddingBottom, gap: 10 }}>
        <Pressable
          accessibilityRole="button"
          onPress={resume}
          style={({ pressed }) => ({ height: 52, borderRadius: 12, backgroundColor: pressed ? '#E89A14' : colors.amber, alignItems: 'center', justifyContent: 'center' })}>
          <Txt size={16} weight={600} color={colors.amberText}>
            I&apos;ve stopped recording
          </Txt>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={toCourse}
          style={({ pressed }) => ({ height: 48, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: pressed ? 'rgba(255,255,255,0.06)' : 'transparent', alignItems: 'center', justifyContent: 'center' })}>
          <Txt size={15} weight={500} color={colors.white}>
            Back to course
          </Txt>
        </Pressable>
      </View>
    </View>
  );
}

function Info({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.06)' }}>
      <Icon name={icon} size={18} color="#C9A8DD" />
      <Txt size={13} lh={1.4} color="#DCD7E3" style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );
}
