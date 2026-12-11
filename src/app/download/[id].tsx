import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { PrimaryButton, Sheet, Toggle, back } from '@/components/ui';
import { stats } from '@/data/sample';
import { allLessons, formatSize, useApp, useCourse } from '@/data/store';
import type { Lesson } from '@/data/types';
import { colors } from '@/theme';

/** HD files are about 2.4× the size of standard ones. */
const HD_FACTOR = 2.4;

const notSaved = (lessons: Lesson[]) => lessons.filter((l) => l.download !== 'saved' && l.status !== 'locked');
const mbOf = (lessons: Lesson[]) => lessons.reduce((n, l) => n + l.sizeMb, 0);

/** Design "06 Download for offline" sheet. */
export default function DownloadSheet() {
  const { id, module } = useLocalSearchParams<{ id: string; module?: string }>();
  const course = useCourse(id);
  const { wifiOnly, setWifiOnly, quality, setQuality } = useApp();
  const mod = course.modules.find((m) => m.id === module) ?? course.modules.find((m) => m.lessons.some((l) => l.status === 'current'));
  const [scope, setScope] = useState<'course' | 'module'>(module ? 'module' : 'course');

  const courseLessons = notSaved(allLessons(course));
  const moduleLessons = mod ? notSaved(mod.lessons) : [];
  const chosen = scope === 'course' ? courseLessons : moduleLessons;
  const factor = quality === 'high' ? HD_FACTOR : 1;
  const chosenMb = mbOf(chosen) * factor;
  const close = () => back({ pathname: '/course/[id]', params: { id: course.id } });

  // Storage bar: other apps, lessons already saved, and this download.
  const totalGb = stats.storage.freeGb / (1 - stats.storage.otherAppsPct / 100 - 0.09);
  const newPct = Math.min(30, (chosenMb / 1000 / totalGb) * 100);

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
          <Radio on={scope === 'course'} onPress={() => setScope('course')} title="Whole course" sub={`${courseLessons.length} lessons · ${formatSize(mbOf(courseLessons) * factor)}`} />
          {mod && moduleLessons.length ? (
            <Radio on={scope === 'module'} onPress={() => setScope('module')} title={`Module ${mod.number} only`} sub={`${moduleLessons.length} lessons · ${formatSize(mbOf(moduleLessons) * factor)}`} />
          ) : null}
        </View>

        <View style={{ gap: 8 }}>
          <Txt size={14} weight={600}>
            Video quality
          </Txt>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, backgroundColor: colors.segment }}>
            {(
              [
                ['standard', 'Standard', `Saves data · ${formatSize(mbOf(chosen))}`],
                ['high', 'High (HD)', `Sharper · ${formatSize(mbOf(chosen) * HD_FACTOR)}`],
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

        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt size={13} color={colors.muted}>
              Phone storage
            </Txt>
            <Txt size={13} weight={500}>
              {stats.storage.freeGb} GB free
            </Txt>
          </View>
          <View style={{ height: 8, borderRadius: 99, backgroundColor: colors.borderSoft, flexDirection: 'row', overflow: 'hidden' }}>
            <View style={{ width: `${stats.storage.otherAppsPct}%`, backgroundColor: '#A1A1AA' }} />
            <View style={{ width: '9%', backgroundColor: colors.primary }} />
            <View style={{ width: `${newPct}%`, backgroundColor: colors.amber }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
            <Legend color="#A1A1AA" label="Other apps" />
            <Legend color={colors.primary} label="WSH lessons" />
            <Legend color={colors.amber} label="This download" />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: 12, backgroundColor: '#FAF9FB' }}>
          <Icon name="lock" size={20} color={colors.primary} />
          <Txt size={13} lh={1.45} color={colors.body} style={{ flex: 1 }}>
            Lessons are saved encrypted inside this app. They won&apos;t show in your gallery or files and can&apos;t be shared or played anywhere else.
          </Txt>
        </View>

        <PrimaryButton label={`Download ${chosen.length} lessons`} icon="download" disabled={chosen.length === 0} onPress={close} />
      </View>
    </Sheet>
  );
}

function Radio({ on, onPress, title, sub }: { on: boolean; onPress: () => void; title: string; sub: string }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, borderWidth: on ? 1.5 : 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primaryLight : colors.white }}>
      <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: on ? 5 : 1.5, borderColor: on ? colors.primary : '#8A8A94', backgroundColor: colors.white }} />
      <Txt size={15} weight={on ? 600 : 500} style={{ flex: 1 }}>
        {title}
      </Txt>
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
