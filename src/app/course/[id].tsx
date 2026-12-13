import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { Card, ProgressBar, Screen, back, go } from '@/components/ui';
import { formatBytes, useDownloads } from '@/data/downloads';
import { allLessons, lessonCount, lessonsDone, lessonMeta, savedLessons, useApp, useCourse } from '@/data/store';
import type { Course, Lesson, Module } from '@/data/types';
import { colors } from '@/theme';

/** Design "04 Course curriculum + download states". */
export default function CourseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const course = useCourse(id);
  const { refresh } = useApp();
  const saved = savedLessons(course).length;
  const total = lessonCount(course);
  // Only videos are saved for offline; PDFs open from the website.
  const videos = allLessons(course).filter((l) => l.kind === 'video').length;
  const needMb = allLessons(course)
    .filter((l) => l.download !== 'saved')
    .reduce((n, l) => n + l.sizeMb, 0);
  const openModule = course.modules.find((m) => m.lessons.some((l) => l.status === 'current')) ?? course.modules[0];
  const [open, setOpen] = useState<string | null>(openModule?.id ?? null);

  return (
    <Screen top={52} gap={14} px={16} onRefresh={refresh}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => back('/courses')} style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginLeft: -8 }}>
          <Icon name="chevronLeft" size={22} color={colors.foreground} />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={19} weight={700} lh={1.2} accessibilityRole="header">
            {course.title}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
            <ProgressBar pct={course.progressPct} height={5} style={{ flex: 1 }} />
            <Txt size={12} weight={600} color={colors.primary}>
              {lessonsDone(course)}/{total} done
            </Txt>
          </View>
        </View>
      </View>

      {saved < videos ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => go({ pathname: '/download/[id]', params: { id: course.id } })}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, backgroundColor: pressed ? colors.primaryDark : colors.primary })}>
          <Icon name="download" size={22} color={colors.white} />
          <View style={{ flex: 1 }}>
            <Txt size={15} weight={600} lh={1.3} color={colors.white}>
              Download course for offline
            </Txt>
            <Txt size={14} lh={1.3} color={colors.primaryOnDark}>
              {saved} of {videos} saved{needMb ? ` · ${formatBytes(needMb * 1_000_000)} more needed` : ''}
            </Txt>
          </View>
          <Icon name="chevronRight" size={18} color={colors.white} />
        </Pressable>
      ) : null}

      <Card style={{ overflow: 'hidden' }}>
        {course.modules.map((m, i) => (
          <ModuleBlock key={m.id} course={course} module={m} open={open === m.id} onToggle={() => setOpen(open === m.id ? null : m.id)} first={i === 0} />
        ))}
      </Card>

      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 4 }}>
        <Icon name="shieldCheck" size={14} color={colors.success} strokeWidth={2.2} />
        <Txt size={12} color={colors.muted}>
          Saved lessons play only inside this app.
        </Txt>
      </View>
    </Screen>
  );
}

function ModuleBlock({ course, module: m, open, onToggle, first }: { course: Course; module: Module; open: boolean; onToggle: () => void; first: boolean }) {
  const done = m.lessons.every((l) => l.status === 'completed');
  const allSaved = m.lessons.every((l) => l.kind !== 'video' || l.download === 'saved');
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderTopColor: colors.borderSoft }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 14, backgroundColor: open ? colors.primaryTint : colors.white, borderBottomWidth: open ? 1 : 0, borderBottomColor: colors.borderSoft }}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={onToggle}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingLeft: 14 }}>
          <View style={{ flex: 1 }}>
            <Txt size={12} color={colors.muted}>
              Module {m.number} · {m.lessons.length} lessons
            </Txt>
            <Txt size={15} weight={600}>
              {m.title}
            </Txt>
          </View>
          {done ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="circleCheck" size={14} color={colors.success} strokeWidth={2.4} />
              <Txt size={12} weight={600} color={colors.success}>
                Completed
              </Txt>
            </View>
          ) : null}
        </Pressable>
        {!done && open && !allSaved ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Download module ${m.number}`}
            onPress={() => go({ pathname: '/download/[id]', params: { id: course.id, module: m.id } })}
            style={{ height: 32, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: '#E4D7EC', backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon name="download" size={14} color={colors.primary} strokeWidth={2.4} />
            <Txt size={12} weight={600} color={colors.primary}>
              Module
            </Txt>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel={open ? 'Collapse module' : 'Expand module'} onPress={onToggle} hitSlop={8}>
          <Icon name={open ? 'chevronUp' : 'chevronDown'} size={18} color={colors.muted} />
        </Pressable>
      </View>
      {open ? m.lessons.map((l) => <LessonRow key={l.id} course={course} lesson={l} />) : null}
    </View>
  );
}

function LessonRow({ course, lesson: l }: { course: Course; lesson: Lesson }) {
  const current = l.status === 'current';
  const locked = l.status === 'locked';
  const { openFile } = useApp();
  const play = () =>
    l.kind === 'pdf'
      ? void openFile(course.id, l).catch((e) => Alert.alert("Couldn't open this file", e.message))
      : go({ pathname: '/player/[course]/[lesson]', params: { course: course.id, lesson: l.id } });

  let sub = lessonMeta(l);
  let subColor: string = colors.muted;
  let subWeight: 400 | 500 = 400;
  if (locked) sub = l.lockedReason ?? 'Locked';
  else if (current && l.minutesLeft) sub = `${lessonMeta(l)} · ${l.minutesLeft} min left`;
  else if (l.download === 'downloading') {
    sub = `${l.downloadPaused ? 'Paused' : 'Downloading'} · ${l.downloadPct ?? 0}% of ${formatBytes(l.sizeMb * 1_000_000)}`;
    subColor = colors.primary;
    subWeight = 500;
  } else if (l.download === 'queued') sub = `Waiting to download${l.sizeMb ? ` · ${formatBytes(l.sizeMb * 1_000_000)}` : ''}`;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 14, backgroundColor: current ? colors.primaryLight : colors.white, opacity: locked ? 0.85 : 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: locked }}
        disabled={locked}
        onPress={play}
        style={({ pressed }) => ({ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingLeft: 14, opacity: pressed ? 0.7 : 1 })}>
        <StatusIcon lesson={l} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={14} weight={current ? 600 : 500} color={current ? colors.primary : locked ? colors.body : colors.foreground}>
            {l.code} {l.title}
          </Txt>
          <Txt size={12} weight={subWeight} color={subColor}>
            {sub}
          </Txt>
        </View>
      </Pressable>
      {l.kind === 'video' && !locked ? <DownloadControl course={course} lesson={l} /> : null}
    </View>
  );
}

function StatusIcon({ lesson: l }: { lesson: Lesson }) {
  if (l.status === 'completed') return <Icon name="circleCheck" size={20} color={colors.success} />;
  if (l.status === 'locked') return <Icon name="lock" size={20} color={colors.muted} />;
  if (l.status === 'current')
    return (
      <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="play" size={9} color={colors.white} />
      </View>
    );
  return <Icon name="circle" size={20} color="#A1A1AA" />;
}

function DownloadControl({ course, lesson: l }: { course: Course; lesson: Lesson }) {
  const { quality } = useApp();
  const { save, pause, resume, cancel } = useDownloads();
  if (l.download === 'saved')
    return (
      <View accessibilityLabel="Saved offline" style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: colors.successBg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="shieldCheck" size={18} color={colors.success} strokeWidth={2.2} />
      </View>
    );
  if (l.download === 'downloading') {
    const c = 2 * Math.PI * 15;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={l.downloadPaused ? 'Resume download' : 'Pause download'}
        onPress={() => (l.downloadPaused ? resume(l.id) : pause(l.id))}
        style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={32} height={32} viewBox="0 0 36 36" style={{ position: 'absolute', left: 2, top: 2 }}>
          <Circle cx={18} cy={18} r={15} fill="none" stroke={colors.borderSoft} strokeWidth={3} />
          <Circle cx={18} cy={18} r={15} fill="none" stroke={colors.primary} strokeWidth={3} strokeLinecap="round" strokeDasharray={`${((l.downloadPct ?? 0) / 100) * c} ${c}`} transform="rotate(-90 18 18)" />
        </Svg>
        <Icon name={l.downloadPaused ? 'play' : 'pause'} size={12} color={colors.primary} />
      </Pressable>
    );
  }
  if (l.download === 'queued')
    return (
      <Pressable accessibilityRole="button" accessibilityLabel="Cancel download" onPress={() => cancel(l.id)} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: colors.chip, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="clock" size={16} color={colors.muted} strokeWidth={2.2} />
      </Pressable>
    );
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Download lesson ${l.code}`} onPress={() => save(course.id, [l.id], quality === 'high' ? 'hd' : 'standard')} style={{ width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="download" size={18} color={colors.primary} strokeWidth={2.2} />
    </Pressable>
  );
}
