import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { Card, ProgressBar, Screen, go } from '@/components/ui';
import { stats } from '@/data/sample';
import { allLessons, formatSize, savedLessons, useApp } from '@/data/store';
import type { Course, Lesson } from '@/data/types';
import { colors } from '@/theme';

/** Design "07 Downloads library". */
export default function Downloads() {
  const { courses } = useApp();
  const [editing, setEditing] = useState(false);
  const withSaved = courses.filter((c) => savedLessons(c).length > 0);
  const usedMb = withSaved.reduce((n, c) => n + savedLessons(c).reduce((m, l) => m + l.sizeMb, 0), 0);
  const active = courses.flatMap((c) => allLessons(c).filter((l) => l.download === 'downloading' || l.download === 'queued'));
  const totalGb = stats.storage.freeGb / (1 - stats.storage.otherAppsPct / 100 - 0.12);
  const lessonsPct = Math.min(40, (usedMb / 1000 / totalGb) * 100);

  return (
    <Screen gap={16}>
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
            {formatSize(usedMb)} used by lessons
          </Txt>
          <Txt size={13} color={colors.muted}>
            {stats.storage.freeGb} GB free
          </Txt>
        </View>
        <View style={{ height: 8, borderRadius: 99, backgroundColor: colors.borderSoft, flexDirection: 'row', overflow: 'hidden' }}>
          <View style={{ width: `${stats.storage.otherAppsPct}%`, backgroundColor: '#A1A1AA' }} />
          <View style={{ width: `${lessonsPct}%`, backgroundColor: colors.primary }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="shieldCheck" size={15} color={colors.successInk} strokeWidth={2.2} />
          <Txt size={13} color={colors.successInk}>
            Protected and playable offline until {stats.offlineCheckIn.playableUntil}
          </Txt>
        </View>
      </Card>

      {active.length > 0 ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Txt size={16} weight={600} accessibilityRole="header">
              Downloading ({active.length})
            </Txt>
            <Pressable accessibilityRole="button" hitSlop={8}>
              <Txt size={14} weight={500} color={colors.primary}>
                Pause all
              </Txt>
            </Pressable>
          </View>
          {active.map((l) => (
            <DownloadingRow key={l.id} lesson={l} />
          ))}
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <Txt size={16} weight={600} accessibilityRole="header">
          Saved on this phone
        </Txt>
        {withSaved.map((c, i) => (
          <SavedCourse key={c.id} course={c} startOpen={i === 0} editing={editing} />
        ))}
      </View>
    </Screen>
  );
}

function DownloadingRow({ lesson: l }: { lesson: Lesson }) {
  const downloading = l.download === 'downloading';
  const doneMb = Math.round(((l.downloadPct ?? 0) / 100) * l.sizeMb);
  return (
    <Card radius={14} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
      <View style={{ width: 56, height: 40, borderRadius: 8, backgroundColor: colors.darkCard }} />
      <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
        <Txt size={14} weight={500}>
          {l.code} {l.title}
        </Txt>
        {downloading ? <ProgressBar pct={l.downloadPct ?? 0} height={4} /> : null}
        <Txt size={12} color={colors.muted}>
          {downloading ? `${doneMb} of ${l.sizeMb} MB · about 2 min` : `Waiting to download · ${l.sizeMb} MB`}
        </Txt>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={downloading ? 'Pause download' : 'Cancel download'} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: downloading ? colors.primaryLight : colors.chip, alignItems: 'center', justifyContent: 'center' }}>
        {downloading ? <Icon name="pause" size={13} color={colors.primary} /> : <Icon name="clock" size={18} color={colors.muted} />}
      </Pressable>
    </Card>
  );
}

function SavedCourse({ course: c, startOpen, editing }: { course: Course; startOpen: boolean; editing: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [showAll, setShowAll] = useState(false);
  const saved = savedLessons(c);
  const mb = saved.reduce((n, l) => n + l.sizeMb, 0);
  // Most recent first: the lesson in progress, then finished ones.
  const ordered = [...saved].sort((a, b) => (a.status === 'current' ? -1 : b.status === 'current' ? 1 : b.code.localeCompare(a.code)));
  const shown = showAll ? ordered : ordered.slice(0, 2);

  const header = (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen((o) => !o)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: open ? 1 : 0, borderBottomColor: colors.borderSoft }}>
      <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: c.tint }} />
      <View style={{ flex: 1 }}>
        <Txt size={15} weight={600}>
          {c.title}
        </Txt>
        <Txt size={12} color={colors.muted}>
          {saved.length} lessons · {formatSize(mb)}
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
                      {l.kind === 'pdf' ? 'PDF' : `${l.minutes} min`} · {l.sizeMb} MB · {current ? `${l.minutesLeft} min left` : 'Watched'}
                    </Txt>
                  </View>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Delete download" style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: editing ? colors.dangerBg : 'transparent' }}>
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
