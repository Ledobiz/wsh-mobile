import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { CourseThumb } from '@/components/CourseThumb';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { Card, ProgressBar, Screen, go } from '@/components/ui';
import { formatBytes, timeLeft, useDownloads, type ActiveDownload } from '@/data/downloads';
import { allLessons, savedLessons, useApp } from '@/data/store';
import type { Course, Lesson } from '@/data/types';
import { colors } from '@/theme';

/** Design "07 Downloads library". */
export default function Downloads() {
  const { courses, refresh } = useApp();
  const { active: downloads, usedBytes, space, licence, waitingFor, pauseAll, resume, checkIn } = useDownloads();
  const [editing, setEditing] = useState(false);
  const withSaved = courses.filter((c) => savedLessons(c).length > 0);
  const lessonById = new Map(courses.flatMap((c) => allLessons(c).map((l) => [l.id, l] as const)));
  const active = downloads.flatMap((d) => {
    const l = lessonById.get(d.lessonId);
    return l ? [{ lesson: l, download: d }] : [];
  });
  const allPaused = active.length > 0 && active.every((a) => a.download.status === 'paused');
  const total = space.total || 1;
  const lessonsPct = Math.min(100, (usedBytes / total) * 100);
  const otherPct = Math.max(0, Math.min(100 - lessonsPct, ((space.total - space.free - usedBytes) / total) * 100));
  const until = licence.kind === 'ok' ? licence.validUntil.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : null;
  const paused = withSaved.length > 0 && licence.kind !== 'ok';

  // Pulling down also renews the offline check-in.
  return (
    <Screen gap={16} onRefresh={() => Promise.all([refresh(), checkIn()])}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt size={26} weight={700} ls={-0.01} accessibilityRole="header">
          Downloads
        </Txt>
        <Pressable accessibilityRole="button" onPress={() => setEditing((e) => !e)} style={{ height: 36, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, justifyContent: 'center' }}>
          <Txt size={14} weight={500}>
            {editing ? 'Done' : 'Edit'}
          </Txt>
        </Pressable>
      </View>

      <Card style={{ padding: 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Txt size={15} weight={600}>
            {formatBytes(usedBytes)} used by lessons
          </Txt>
          <Txt size={13} color={colors.muted}>
            {space.total > 0 ? `${formatBytes(space.free)} free` : ''}
          </Txt>
        </View>
        <View style={{ height: 8, borderRadius: 99, backgroundColor: colors.borderSoft, flexDirection: 'row', overflow: 'hidden' }}>
          <View style={{ width: `${space.total > 0 ? otherPct : 0}%`, backgroundColor: '#A1A1AA' }} />
          <View style={{ width: `${lessonsPct}%`, backgroundColor: colors.primary }} />
        </View>
        {paused ? (
          <Pressable accessibilityRole="button" onPress={() => go('/renew')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="refresh" size={15} color={colors.amberInk} strokeWidth={2.2} />
            <Txt size={13} weight={500} color={colors.amberInk} style={{ flex: 1 }}>
              {licence.kind === 'clock' ? "Check your phone's date to play saved lessons" : 'Saved lessons are paused · Check in now'}
            </Txt>
          </Pressable>
        ) : until ? (
          <Pressable accessibilityRole="button" onPress={() => go('/renew')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="shieldCheck" size={15} color={colors.successInk} strokeWidth={2.2} />
            <Txt size={13} color={colors.successInk}>
              Protected and playable offline until {until}
            </Txt>
          </Pressable>
        ) : null}
      </Card>

      {active.length > 0 ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Txt size={16} weight={600} accessibilityRole="header">
              Downloading ({active.length})
            </Txt>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => (allPaused ? active.forEach((a) => resume(a.lesson.id)) : pauseAll())}>
              <Txt size={14} weight={500} color={colors.primary}>
                {allPaused ? 'Resume all' : 'Pause all'}
              </Txt>
            </Pressable>
          </View>
          {waitingFor ? (
            <Txt size={13} color={colors.muted}>
              {waitingFor === 'wifi' ? 'Waiting for Wi‑Fi. Turn off “Wi‑Fi only” in Profile to use mobile data.' : 'Waiting for internet. Downloads carry on when you reconnect.'}
            </Txt>
          ) : null}
          {active.map((a) => (
            <DownloadingRow key={a.lesson.id} lesson={a.lesson} download={a.download} />
          ))}
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <Txt size={16} weight={600} accessibilityRole="header">
          Saved on this phone
        </Txt>
        {withSaved.length === 0 && active.length === 0 ? (
          <EmptyState icon="download" title="Nothing saved yet" body="Download lessons from any course to watch them without internet or data." />
        ) : null}
        {withSaved.map((c, i) => (
          <SavedCourse key={c.id} course={c} startOpen={i === 0} editing={editing} />
        ))}
      </View>
    </Screen>
  );
}

function DownloadingRow({ lesson: l, download: d }: { lesson: Lesson; download: ActiveDownload }) {
  const { pause, resume, cancel } = useDownloads();
  const downloading = d.status === 'downloading';
  const isPaused = d.status === 'paused';
  const left = downloading ? timeLeft(d) : null;
  const onPress = () => (downloading ? pause(l.id) : isPaused ? resume(l.id) : cancel(l.id));
  return (
    <Card radius={14} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
      <View style={{ width: 56, height: 40, borderRadius: 8, backgroundColor: colors.darkCard }} />
      <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
        <Txt size={14} weight={500}>
          {l.code} {l.title}
        </Txt>
        {downloading || isPaused ? <ProgressBar pct={l.downloadPct ?? 0} height={4} /> : null}
        <Txt size={12} color={colors.muted}>
          {downloading || isPaused
            ? `${formatBytes(d.written)} of ${formatBytes(d.bytes)}${isPaused ? ' · Paused' : left ? ` · ${left}` : ''}`
            : `Waiting to download · ${formatBytes(d.bytes)}`}
        </Txt>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={downloading ? 'Pause download' : isPaused ? 'Resume download' : 'Cancel download'}
        onPress={onPress}
        style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: downloading || isPaused ? colors.primaryLight : colors.chip, alignItems: 'center', justifyContent: 'center' }}>
        {downloading ? <Icon name="pause" size={13} color={colors.primary} /> : isPaused ? <Icon name="play" size={12} color={colors.primary} /> : <Icon name="clock" size={18} color={colors.muted} />}
      </Pressable>
    </Card>
  );
}

function SavedCourse({ course: c, startOpen, editing }: { course: Course; startOpen: boolean; editing: boolean }) {
  const { remove } = useDownloads();
  const [open, setOpen] = useState(startOpen);
  const [showAll, setShowAll] = useState(false);
  const saved = savedLessons(c);
  const mb = saved.reduce((n, l) => n + l.sizeMb, 0);
  const confirmRemove = (l: Lesson) =>
    Alert.alert('Delete this download?', `${l.code} ${l.title} will be removed from this phone. You can download it again.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove([l.id]) },
    ]);
  // Most recent first: the lesson in progress, then finished ones.
  const ordered = [...saved].sort((a, b) => (a.status === 'current' ? -1 : b.status === 'current' ? 1 : b.code.localeCompare(a.code)));
  const shown = showAll ? ordered : ordered.slice(0, 2);

  const header = (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen((o) => !o)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: open ? 1 : 0, borderBottomColor: colors.borderSoft }}>
      <CourseThumb course={c} height={40} radius={10} />
      <View style={{ flex: 1 }}>
        <Txt size={15} weight={600}>
          {c.title}
        </Txt>
        <Txt size={12} color={colors.muted}>
          {saved.length} {saved.length === 1 ? 'lesson' : 'lessons'} · {formatBytes(mb * 1_000_000)}
        </Txt>
      </View>
      <Icon name={open ? 'chevronUp' : 'chevronDown'} size={18} color={colors.muted} />
    </Pressable>
  );

  return (
    <Card style={{ overflow: 'hidden' }}>
      {header}
      {open ? (
        <>
          {shown.map((l) => {
            const current = l.status === 'current';
            return (
              <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Play ${l.title}`}
                  onPress={() => go({ pathname: '/player/[course]/[lesson]', params: { course: c.id, lesson: l.id } })}
                  style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  {current ? (
                    <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="play" size={10} color={colors.white} />
                    </View>
                  ) : (
                    <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.successBg, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="check" size={14} color={colors.success} strokeWidth={2.6} />
                    </View>
                  )}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt size={14} weight={500}>
                      {l.code} {l.title}
                    </Txt>
                    <Txt size={12} color={colors.muted}>
                      {l.minutes ? `${l.minutes} min · ` : ''}
                      {formatBytes(l.sizeMb * 1_000_000)} · {current ? (l.minutesLeft ? `${l.minutesLeft} min left` : 'Up next') : l.status === 'completed' ? 'Watched' : 'Not watched yet'}
                    </Txt>
                  </View>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Delete download" onPress={() => confirmRemove(l)} style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: editing ? colors.dangerBg : 'transparent' }}>
                  <Icon name="trash" size={17} color={editing ? colors.danger : colors.muted} />
                </Pressable>
              </View>
            );
          })}
          {ordered.length > 2 ? (
            <Pressable accessibilityRole="button" onPress={() => setShowAll((s) => !s)} style={{ paddingTop: 4, paddingHorizontal: 14, paddingBottom: 12 }}>
              <Txt size={13} weight={500} color={colors.primary}>
                {showAll ? 'Show less' : `Show ${ordered.length - 2} more`}
              </Txt>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}
