import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { PrimaryButton, Sheet, Toggle, back } from '@/components/ui';
import { formatBytes, useDownloads } from '@/data/downloads';
import { allLessons, useApp, useCourse } from '@/data/store';
import type { Lesson } from '@/data/types';
import { colors } from '@/theme';

type Sizes = ReturnType<typeof useDownloads>['sizes'];

/** Video lessons that can be saved now: open, not saved or on the way, and with a file to save. */
const toSave = (lessons: Lesson[], sizes: Sizes) =>
  lessons.filter((l) => l.kind === 'video' && l.status !== 'locked' && l.download === 'none' && sizes[l.id]?.standard);
const bytesOf = (lessons: Lesson[], sizes: Sizes, hd: boolean) =>
  lessons.reduce((n, l) => n + ((hd ? sizes[l.id]?.hd : null) ?? sizes[l.id]?.standard ?? 0), 0);

/** Design "06 Download for offline" sheet. */
export default function DownloadSheet() {
  // `lesson` is set when the sheet opens from a lesson: that lesson is offered first.
  const { id, module, lesson: lessonId } = useLocalSearchParams<{ id: string; module?: string; lesson?: string }>();
  const course = useCourse(id);
  const { wifiOnly, setWifiOnly, quality, setQuality } = useApp();
  const { sizes, loadSizes, save, space, usedBytes } = useDownloads();
  const mod = course.modules.find((m) => m.id === module) ?? course.modules.find((m) => m.lessons.some((l) => l.status === 'current'));
  const lesson = lessonId ? allLessons(course).find((l) => l.id === lessonId && l.kind === 'video') : undefined;
  const [picked, setScope] = useState<'lesson' | 'module' | 'course'>(lesson ? 'lesson' : module ? 'module' : 'course');

  // Sizes come from the website (it checks the video files), once per course.
  const known = allLessons(course).some((l) => sizes[l.id]);
  const [sizeState, setSizeState] = useState<'loading' | 'ready' | string>(known ? 'ready' : 'loading');
  useEffect(() => {
    let live = true;
    loadSizes(course.id).then(
      () => live && setSizeState('ready'),
      (e: unknown) => live && !known && setSizeState(e instanceof Error ? e.message : "Couldn't check the lesson sizes."),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id]);

  const loading = sizeState === 'loading';
  const courseLessons = toSave(allLessons(course), sizes);
  const moduleLessons = mod ? toSave(mod.lessons, sizes) : [];
  const lessonLessons = lesson ? toSave([lesson], sizes) : [];
  const moduleHasVideos = !!mod?.lessons.some((l) => l.kind === 'video' && l.status !== 'locked');
  // Why this lesson can't be chosen, once the sizes are in.
  const lessonNote = !lesson || loading || lessonLessons.length
    ? null
    : lesson.download === 'saved'
      ? 'Already saved'
      : lesson.download === 'none'
        ? 'Not available offline yet'
        : 'Saving now';
  // The lesson turned out to be saved already, or has no file: offer the module instead.
  const scope = picked === 'lesson' && lessonNote ? (moduleLessons.length ? 'module' : 'course') : picked;
  const chosen = scope === 'lesson' ? lessonLessons : scope === 'module' ? moduleLessons : courseLessons;
  const hd = quality === 'high';
  const size = (lessons: Lesson[], asHd = hd) => formatBytes(bytesOf(lessons, sizes, asHd));
  const chosenBytes = bytesOf(chosen, sizes, hd);
  const close = () => back({ pathname: '/course/[id]', params: { id: course.id } });
  const start = () => {
    if (save(course.id, chosen.map((l) => l.id), hd ? 'hd' : 'standard')) close();
  };

  // Storage bar: other apps, lessons already saved, and this download.
  const total = space.total || 1; // unknown storage hides the bar below
  const pctOf = (bytes: number) => Math.max(0, Math.min(100, (bytes / total) * 100));
  const lessonsPct = pctOf(usedBytes);
  const otherPct = Math.min(100 - lessonsPct, pctOf(space.total - space.free - usedBytes));
  const newPct = Math.min(100 - otherPct - lessonsPct, pctOf(chosenBytes));

  return (
    <Sheet onClose={close}>
      <View style={{ paddingHorizontal: 20, gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Txt size={21} weight={700} accessibilityRole="header">
              Download for offline
            </Txt>
            <Txt size={14} color={colors.muted}>
              {course.title}
            </Txt>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.chip, alignItems: 'center', justifyContent: 'center', marginTop: -4 }}>
            <Icon name="x" size={18} color={colors.foreground} />
          </Pressable>
        </View>

        <View style={{ gap: 8 }}>
          <Txt size={14} weight={600}>
            What to download
          </Txt>
          {loading ? (
            <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Txt size={13} color={colors.muted}>
                Checking the lesson sizes. This can take a moment for a long course.
              </Txt>
            </View>
          ) : null}
          {lesson ? (
            <Radio
              on={scope === 'lesson'}
              onPress={() => setScope('lesson')}
              disabled={!!lessonNote}
              title="This lesson only"
              detail={lesson.title}
              sub={loading ? '…' : lessonNote ?? size(lessonLessons)}
            />
          ) : null}
          {mod && (loading ? moduleHasVideos : moduleLessons.length > 0) ? (
            <Radio on={scope === 'module'} onPress={() => setScope('module')} title={`Module ${mod.number} only`} sub={loading ? '…' : `${moduleLessons.length} ${moduleLessons.length === 1 ? 'lesson' : 'lessons'} · ${size(moduleLessons)}`} />
          ) : null}
          <Radio on={scope === 'course'} onPress={() => setScope('course')} title="Whole course" sub={loading ? '…' : `${courseLessons.length} ${courseLessons.length === 1 ? 'lesson' : 'lessons'} · ${size(courseLessons)}`} />
        </View>

        <View style={{ gap: 8 }}>
          <Txt size={14} weight={600}>
            Video quality
          </Txt>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, backgroundColor: colors.segment }}>
            {(
              [
                ['standard', 'Standard', loading ? 'Saves data' : `Saves data · ${size(chosen, false)}`],
                ['high', 'High (HD)', loading ? 'Sharper' : `Sharper · ${size(chosen, true)}`],
              ] as const
            ).map(([q, title, sub]) => {
              const on = quality === q;
              return (
                <Pressable
                  key={q}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setQuality(q)}
                  style={{ flex: 1, height: 52, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.white : 'transparent', boxShadow: on ? '0 1px 3px rgba(28,28,34,0.08)' : undefined }}>
                  <Txt size={14} weight={on ? 600 : 500} color={on ? colors.primary : colors.foreground}>
                    {title}
                  </Txt>
                  <Txt size={12} color={colors.muted}>
                    {sub}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Txt size={15} style={{ flex: 1 }}>
            Download on Wi‑Fi only
          </Txt>
          <Toggle value={wifiOnly} onChange={setWifiOnly} large label="Download on Wi-Fi only" />
        </View>

        {/* Hidden where the phone's storage can't be read (the web preview). */}
        {space.total > 0 ? (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt size={13} color={colors.muted}>
              Phone storage
            </Txt>
            <Txt size={13} weight={500}>
              {formatBytes(space.free)} free
            </Txt>
          </View>
          <View style={{ height: 8, borderRadius: 99, backgroundColor: colors.borderSoft, flexDirection: 'row', overflow: 'hidden' }}>
            <View style={{ width: `${otherPct}%`, backgroundColor: '#A1A1AA' }} />
            <View style={{ width: `${lessonsPct}%`, backgroundColor: colors.primary }} />
            <View style={{ width: `${newPct}%`, backgroundColor: colors.amber }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
            <Legend color="#A1A1AA" label="Other apps" />
            <Legend color={colors.primary} label="WSH lessons" />
            <Legend color={colors.amber} label="This download" />
          </View>
        </View>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: 12, backgroundColor: '#FAF9FB' }}>
          <Icon name="lock" size={20} color={colors.primary} />
          <Txt size={13} lh={1.45} color={colors.body} style={{ flex: 1 }}>
            Lessons are saved privately inside this app. They won&apos;t show in your gallery or files and can&apos;t be shared from the app.
          </Txt>
        </View>

        {sizeState !== 'ready' && sizeState !== 'loading' ? (
          <Txt size={13} color={colors.danger} accessibilityRole="alert">
            {sizeState}
          </Txt>
        ) : null}
        <PrimaryButton
          label={loading ? 'Checking lesson sizes…' : chosen.length === 0 ? 'Nothing left to save' : `Download ${chosen.length} ${chosen.length === 1 ? 'lesson' : 'lessons'}`}
          icon="download"
          disabled={sizeState !== 'ready' || chosen.length === 0}
          onPress={start}
        />
      </View>
    </Sheet>
  );
}

function Radio({ on, onPress, title, detail, sub, disabled }: { on: boolean; onPress: () => void; title: string; detail?: string; sub: string; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, borderWidth: on ? 1.5 : 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primaryLight : colors.white, opacity: disabled ? 0.6 : 1 }}>
      <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: on ? 5 : 1.5, borderColor: on ? colors.primary : '#8A8A94', backgroundColor: colors.white }} />
      <View style={{ flex: 1 }}>
        <Txt size={15} weight={on ? 600 : 500}>
          {title}
        </Txt>
        {detail ? (
          <Txt size={13} color={colors.muted} numberOfLines={1}>
            {detail}
          </Txt>
        ) : null}
      </View>
      <Txt size={13} color={colors.muted}>
        {sub}
      </Txt>
    </Pressable>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: color }} />
      <Txt size={12} color={colors.muted}>
        {label}
      </Txt>
    </View>
  );
}
