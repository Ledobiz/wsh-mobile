import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { Sheet, back, useTopPad } from '@/components/ui';
import { lessonCount, lessonMeta, lessonsDone, moduleOf, useApp, useCourse } from '@/data/store';
import type { Lesson } from '@/data/types';
import { colors } from '@/theme';

/** Design "05b All lessons" sheet, opened from the player. */
export default function LessonPicker() {
  const { id, lesson: playingId } = useLocalSearchParams<{ id: string; lesson?: string }>();
  const course = useCourse(id);
  const playing = course.modules.flatMap((m) => m.lessons).find((l) => l.id === playingId);
  const startModule = (playing && moduleOf(course, playing.id)) ?? course.modules[0];
  const [moduleId, setModuleId] = useState(startModule.id);
  const mod = course.modules.find((m) => m.id === moduleId) ?? startModule;
  const top = useTopPad(196);
  const close = () => back({ pathname: '/course/[id]', params: { id: course.id } });

  const { openFile } = useApp();
  const play = (l: Lesson) => {
    if (l.kind === 'pdf') return void openFile(course.id, l).catch((e) => Alert.alert("Couldn't open this file", e.message));
    router.dismissTo({ pathname: '/player/[course]/[lesson]', params: { course: course.id, lesson: l.id } });
  };

  return (
    <Sheet onClose={close} top={top} dim={false} gap={14}>
      <View style={{ flex: 1, gap: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20 }}>
          <View style={{ flex: 1 }}>
            <Txt size={20} weight={700} accessibilityRole="header">
              Course lessons
            </Txt>
            <Txt size={13} color={colors.muted}>
              {course.title} · {lessonsDone(course)} of {lessonCount(course)} done
            </Txt>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.chip, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="x" size={18} color={colors.foreground} />
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }} accessibilityRole="tablist">
          {course.modules.map((m) => {
            const on = m.id === mod.id;
            const done = m.lessons.every((l) => l.status === 'completed');
            return (
              <Pressable
                key={m.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => setModuleId(m.id)}
                style={{
                  height: 38,
                  paddingHorizontal: done && !on ? 12 : 14,
                  borderRadius: 99,
                  borderWidth: on ? 0 : 1,
                  borderColor: colors.border,
                  backgroundColor: on ? colors.primary : colors.white,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                }}>
                {done && !on ? <Icon name="check" size={13} color={colors.success} strokeWidth={2.8} /> : null}
                <Txt size={13} weight={on ? 600 : 500} color={on ? colors.white : colors.foreground}>
                  Module {m.number}
                </Txt>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={{ paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Txt size={15} weight={600}>
            {mod.title}
          </Txt>
          <Txt size={12} color={colors.muted}>
            {mod.lessons.filter((l) => l.status === 'completed').length} of {mod.lessons.length} done
          </Txt>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 34 }}>
          {mod.lessons.map((l) => (
            <Row key={l.id} lesson={l} playing={l.id === playingId} onPress={() => play(l)} />
          ))}
        </ScrollView>
      </View>
    </Sheet>
  );
}

function Row({ lesson: l, playing, onPress }: { lesson: Lesson; playing: boolean; onPress: () => void }) {
  const locked = l.status === 'locked';
  const done = l.status === 'completed';
  let sub = lessonMeta(l);
  if (locked) sub = l.lockedReason ?? 'Locked';
  else if (playing) sub = l.minutesLeft ? `Now playing · ${l.minutesLeft} min left` : 'Now playing';
  else if (done) sub = `${lessonMeta(l)} · Watched`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: locked, selected: playing }}
      disabled={locked}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 10,
        paddingRight: 20,
        paddingLeft: playing ? 17 : 20,
        borderLeftWidth: playing ? 3 : 0,
        borderLeftColor: colors.primary,
        backgroundColor: playing ? colors.primaryLight : pressed ? colors.primaryTint : colors.white,
      })}>
      {playing ? (
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="play" size={10} color={colors.white} />
        </View>
      ) : done ? (
        <Icon name="circleCheck" size={22} color={colors.success} />
      ) : locked ? (
        <Icon name="lock" size={22} color={colors.muted} />
      ) : (
        <Icon name="circle" size={22} color="#A1A1AA" />
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt size={15} weight={playing ? 600 : 500} color={playing ? colors.primary : locked ? colors.body : colors.foreground}>
          {l.code} {l.title}
        </Txt>
        <Txt size={12} color={playing ? colors.primary : colors.muted}>
          {sub}
        </Txt>
      </View>
      {l.download === 'saved' ? (
        <Icon name="shield" size={16} color={colors.success} strokeWidth={2.2} />
      ) : !playing && !done && l.watchedPct ? (
        <Txt size={12} weight={600} color={colors.primary}>
          {l.watchedPct}%
        </Txt>
      ) : null}
    </Pressable>
  );
}
