import { useNetworkState } from 'expo-network';
import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { ActionRow, go } from '@/components/ui';
import { useDownloads } from '@/data/downloads';
import { allLessons, currentLesson, isComplete, lessonMeta, moduleOf, savedLessons, useApp } from '@/data/store';
import type { Course, Lesson } from '@/data/types';
import { downloadsSupported } from '@/lib/offline';
import { secure } from '@/lib/secure';
import { colors } from '@/theme';

// The home screen's sections beyond the Continue card (design "02 Home").

/** Opens a lesson: videos in the player, PDFs and documents in the file viewer. */
export function openLesson(course: Course, lesson: Lesson, at?: number) {
  if (lesson.kind === 'pdf') return go({ pathname: '/file/[course]/[lesson]', params: { course: course.id, lesson: lesson.id } });
  go({ pathname: '/player/[course]/[lesson]', params: { course: course.id, lesson: lesson.id, ...(at !== undefined && { at: String(at) }) } });
}

function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
      <Txt size={17} weight={600} accessibilityRole="header">
        {title}
      </Txt>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8}>
          <Txt size={14} weight={500} color={colors.primary}>
            {action}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

/** "You're offline · 12 lessons ready to watch", while the phone has no internet. */
export function OfflineBanner() {
  const { courses } = useApp();
  const net = useNetworkState();
  // Unknown (still checking) counts as online, so the banner never flashes at start-up.
  const offline = net.isConnected === false || net.isInternetReachable === false;
  if (!offline) return null;
  const saved = courses.reduce((n, c) => n + savedLessons(c).length, 0);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLiveRegion="polite"
      onPress={() => go('/downloads')}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: pressed ? '#3A3540' : '#2B2730' })}>
      <Icon name="wifiOff" size={20} color={colors.white} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt size={15} weight={600} color={colors.white}>
          You&apos;re offline
        </Txt>
        <Txt size={13} lh={1.4} color="rgba(255,255,255,0.75)">
          {saved ? `${saved} saved ${saved === 1 ? 'lesson is' : 'lessons are'} ready to watch` : 'Lessons you save for offline play here without internet'}
        </Txt>
      </View>
      {saved ? <Icon name="chevronRight" size={18} color={colors.white} /> : null}
    </Pressable>
  );
}

const DISMISSED_KEY = 'wsh.home.dismissedMessage';

/** The newest message from the team (sent from the website's App Notifications). */
export function TeamMessage() {
  const { notifications } = useApp();
  const latest = notifications.find((n) => n.kind === 'announcement');
  // Undefined until the phone has said which message was closed, so a closed one never flashes.
  const [dismissed, setDismissed] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    void secure.get(DISMISSED_KEY).then((id) => setDismissed(id), () => setDismissed(null));
  }, []);

  if (!latest || dismissed === undefined || dismissed === latest.id) return null;
  const close = () => {
    setDismissed(latest.id);
    void secure.set(DISMISSED_KEY, latest.id).catch(() => {});
  };

  return (
    <View style={{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: 16, backgroundColor: colors.amberBg, borderWidth: 1, borderColor: '#F3D9A6' }}>
      <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="megaphone" size={18} color={colors.amberDeep} />
      </View>
      <Pressable accessibilityRole="button" onPress={() => go((latest.href?.startsWith('/') ? latest.href : '/notifications') as Href)} style={{ flex: 1, gap: 3 }}>
        <Txt size={12} weight={600} color={colors.amberDeep}>
          From the Women Skills Hub team · {latest.when}
        </Txt>
        <Txt size={15} weight={600} lh={1.3}>
          {latest.title}
        </Txt>
        {latest.body ? (
          <Txt size={14} lh={1.45} color={colors.body} numberOfLines={3}>
            {latest.body}
          </Txt>
        ) : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Close message" onPress={close} hitSlop={8} style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginTop: -4, marginRight: -4 }}>
        <Icon name="x" size={16} color={colors.muted} />
      </Pressable>
    </View>
  );
}

/** The next few lessons after the one she's on, so she can see what's coming and jump ahead. */
export function UpNext({ course }: { course: Course }) {
  const lessons = allLessons(course);
  const current = currentLesson(course);
  const from = current ? lessons.indexOf(current) + 1 : 0;
  const next = lessons.slice(from).filter((l) => l.status !== 'completed').slice(0, 3);
  if (!next.length) return null;

  return (
    <View style={{ gap: 10 }}>
      <SectionTitle title="Up next" action="All lessons" onAction={() => go({ pathname: '/course/[id]', params: { id: course.id } })} />
      <View style={{ backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.borderSoft, overflow: 'hidden' }}>
        {next.map((l, i) => {
          const locked = l.status === 'locked';
          const saved = l.download === 'saved';
          return (
            <Pressable
              key={l.id}
              accessibilityRole="button"
              accessibilityState={{ disabled: locked }}
              accessibilityHint={locked ? l.lockedReason : undefined}
              disabled={locked}
              onPress={() => openLesson(course, l)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 12,
                paddingHorizontal: 14,
                backgroundColor: pressed ? colors.primaryTint : colors.white,
                borderTopWidth: i ? 1 : 0,
                borderTopColor: colors.borderSoft,
              })}>
              <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: locked ? colors.chip : colors.primaryLight }}>
                <Icon name={locked ? 'lock' : l.kind === 'pdf' ? 'file' : 'play'} size={locked || l.kind === 'pdf' ? 15 : 12} color={locked ? colors.muted : colors.primary} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt size={14} weight={500} numberOfLines={1} color={locked ? colors.muted : colors.foreground}>
                  {l.code} · {l.title}
                </Txt>
                <Txt size={12} color={colors.muted} numberOfLines={1}>
                  {locked ? l.lockedReason ?? 'Locked' : lessonMeta(l)}
                </Txt>
              </View>
              {saved && !locked ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, backgroundColor: colors.successBg }}>
                  <Icon name="shieldCheck" size={12} color={colors.successInk} />
                  <Txt size={11} weight={500} color={colors.successInk}>
                    Saved
                  </Txt>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

type Step = { key: string; icon: IconName; bg: string; fg: string; title: string; subtitle: string; onPress: () => void };

/** A short to-do list worked out from what she's doing; hidden when there's nothing to do. */
export function NextSteps({ hero }: { hero: Course }) {
  const { courses } = useApp();
  const { licence } = useDownloads();
  const steps: Step[] = [];

  // Certificates: what to do next, course by course.
  for (const c of courses) {
    const cert = c.certificate;
    if (cert.kind === 'needs_review') {
      steps.push({ key: `cert-${c.id}`, icon: 'star', bg: colors.primaryLight, fg: colors.primary, title: 'Review the course to get your certificate', subtitle: `${c.title} is complete`, onPress: () => go({ pathname: '/review-first/[id]', params: { id: c.id } }) });
    } else if (cert.kind === 'ready') {
      steps.push({ key: `cert-${c.id}`, icon: 'award', bg: colors.successBg, fg: colors.successInk, title: 'Get your certificate', subtitle: `${c.title} is complete`, onPress: () => go(c.hasReview ? { pathname: '/certificate-request/[id]', params: { id: c.id } } : { pathname: '/review-first/[id]', params: { id: c.id } }) });
    } else if (cert.kind === 'needs_changes') {
      steps.push({ key: `cert-${c.id}`, icon: 'alertTriangle', bg: colors.dangerBg, fg: colors.danger, title: 'Update your certificate request', subtitle: cert.reason || c.title, onPress: () => go({ pathname: '/certificate-request/[id]', params: { id: c.id } }) });
    }
  }

  // Saved lessons stop playing if the phone doesn't check in; warn a week ahead.
  if (licence.kind === 'expired') {
    steps.push({ key: 'licence', icon: 'wifiOffLow', bg: colors.dangerBg, fg: colors.danger, title: 'Your saved lessons are paused', subtitle: 'Connect to the internet once to play them again', onPress: () => go('/downloads') });
  } else if (licence.kind === 'ok' && licence.daysLeft <= 7) {
    steps.push({ key: 'licence', icon: 'refresh', bg: colors.amberBg, fg: colors.amberDeep, title: 'Go online to keep your saved lessons', subtitle: `They pause in ${licence.daysLeft} ${licence.daysLeft === 1 ? 'day' : 'days'} without a check-in`, onPress: () => go('/downloads') });
  }

  // Lessons she said she didn't quite understand.
  const rewatch = courses.flatMap((c) => allLessons(c).filter((l) => l.understood === false && l.status !== 'locked').map((l) => ({ c, l })));
  if (rewatch.length) {
    const first = rewatch[0];
    steps.push({
      key: 'rewatch',
      icon: 'rotateCcw',
      bg: colors.primaryLight,
      fg: colors.primary,
      title: rewatch.length === 1 ? 'Rewatch a lesson you marked Not quite' : `Rewatch ${rewatch.length} lessons you marked Not quite`,
      subtitle: `${first.l.code} · ${first.l.title}`,
      onPress: () => openLesson(first.c, first.l, 0),
    });
  }

  // Nothing in the module she's on is saved yet: suggest saving it before she's without data.
  const current = isComplete(hero) ? undefined : currentLesson(hero);
  const mod = current ? moduleOf(hero, current.id) : undefined;
  const videos = mod?.lessons.filter((l) => l.kind === 'video' && l.status !== 'locked') ?? [];
  if (downloadsSupported && mod && videos.length && videos.every((l) => l.download === 'none')) {
    steps.push({ key: 'save', icon: 'download', bg: colors.primaryLight, fg: colors.primary, title: `Save Module ${mod.number} for offline`, subtitle: 'Watch it later without using data', onPress: () => go({ pathname: '/download/[id]', params: { id: hero.id, module: mod.id } }) });
  }

  if (!steps.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <SectionTitle title="Your next steps" />
      {steps.slice(0, 4).map((s) => (
        <ActionRow key={s.key} icon={s.icon} tileBg={s.bg} tileColor={s.fg} title={s.title} subtitle={s.subtitle} onPress={s.onPress} />
      ))}
    </View>
  );
}

/** Her last few notes; tapping one opens the video at the moment it was written. */
export function RecentNotes() {
  const { notes, courses } = useApp();
  const recent = [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 2);
  if (!recent.length) return null;

  return (
    <View style={{ gap: 10 }}>
      <SectionTitle title="Your recent notes" action="All notes" onAction={() => go('/notes')} />
      {recent.map((n) => {
        const course = courses.find((c) => c.id === n.courseId);
        const lesson = course && allLessons(course).find((l) => l.id === n.lessonId);
        const canOpen = !!course && !!lesson && lesson.status !== 'locked';
        return (
          <Pressable
            key={n.id}
            accessibilityRole="button"
            disabled={!canOpen}
            onPress={() => course && lesson && openLesson(course, lesson, n.positionSeconds)}
            style={({ pressed }) => ({ gap: 6, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.borderSoft, backgroundColor: pressed ? colors.primaryTint : colors.white })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="penLine" size={14} color={colors.amberDeep} />
              <Txt size={12} weight={500} color={colors.muted} numberOfLines={1} style={{ flex: 1 }}>
                {n.lessonCode} · {n.lessonTitle}
              </Txt>
              {n.positionSeconds !== undefined && lesson?.kind === 'video' ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99, backgroundColor: colors.primaryLight }}>
                  <Icon name="play" size={9} color={colors.primary} />
                  <Txt size={11} weight={600} color={colors.primary}>
                    {n.timestamp}
                  </Txt>
                </View>
              ) : null}
            </View>
            <Txt size={14} lh={1.45} color={colors.body} numberOfLines={2}>
              {n.text}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
