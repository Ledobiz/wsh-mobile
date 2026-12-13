import { Image } from 'expo-image';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { ActionRow, OutlineButton, ProgressBar, Screen, go } from '@/components/ui';
import { currentLesson, isComplete, moduleOf, savedLessons, useApp } from '@/data/store';
import { colors, shadows } from '@/theme';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Design "02 Home", or "02b Home with no courses" when the account has none. */
export default function Home() {
  const { courses, notifications, signOut, student, home, refresh, loadError } = useApp();
  const hasUnread = notifications.some((n) => n.unread);
  const [refreshing, setRefreshing] = useState(false);
  const refreshCourses = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  if (courses.length === 0) {
    return (
      <Screen gap={20} onRefresh={refresh}>
        <Header kicker={`Welcome, ${student.firstName}`} title="Let's get you started" dot={hasUnread} />
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 22, paddingHorizontal: 20, paddingBottom: 20, borderRadius: 20, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft }}>
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="bookOpen" size={24} color={colors.primary} />
          </View>
          <Txt size={19} weight={700}>
            {loadError ? "Couldn't load your courses" : 'No courses yet'}
          </Txt>
          <Txt size={14} lh={1.5} color={colors.body} align="center">
            {loadError ?? 'Courses on your account show up here, ready to watch and save for offline.'}
          </Txt>
          <OutlineButton
            label={refreshing ? 'Checking…' : loadError ? 'Try again' : 'Just paid? Refresh my courses'}
            icon="refresh"
            height={46}
            onPress={refreshCourses}
            style={{ alignSelf: 'stretch', marginTop: 4 }}
          />
        </View>
        <View style={{ gap: 10 }}>
          <Txt size={17} weight={600}>
            What you can do in the app
          </Txt>
          <ActionRow icon="download" tileBg={colors.primaryLight} tileColor={colors.primary} title="Watch without data" subtitle="Save lessons and play them offline" chevron={false} />
          <ActionRow icon="penLine" tileBg={colors.amberBg} tileColor={colors.amberDeep} title="Take notes as you learn" subtitle="Pinned to the exact moment in the video" chevron={false} />
          <ActionRow icon="award" tileBg={colors.successBg} tileColor={colors.successInk} title="Earn your certificate" subtitle="Send your practicals straight from your phone" chevron={false} />
        </View>
        <Txt size={14} lh={1.5} color={colors.muted} align="center" style={{ paddingHorizontal: 12 }}>
          Used a different email for your courses?{' '}
          <Txt size={14} lh={1.5} weight={600} color={colors.primary} onPress={signOut} accessibilityRole="link">
            Switch account
          </Txt>
        </Txt>
      </Screen>
    );
  }

  const inProgress = courses.filter((c) => !isComplete(c));
  // The course the student touched last, as the website works it out.
  const hero = inProgress.find((c) => c.id === home.continueCourseId) ?? inProgress[0] ?? courses[0];
  const lesson = currentLesson(hero);
  const mod = lesson ? moduleOf(hero, lesson.id) : undefined;
  const saved = courses.reduce((n, c) => n + savedLessons(c).length, 0);
  const certificateNext = courses.find((c) => c.certificate.kind === 'needs_review' || c.certificate.kind === 'ready');
  const telegram = [...inProgress].reverse().find((c) => c.telegramGroup);

  return (
    <Screen gap={14} onRefresh={refresh}>
      <Header kicker={`${greeting()}, ${student.firstName}`} title="Ready to learn today?" dot={hasUnread} logo />

      <View style={{ backgroundColor: colors.primary, borderRadius: 20, padding: 18, gap: 14, boxShadow: shadows.hero }}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <View style={{ width: 64, height: 64, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="cake" size={28} color={colors.white} />
          </View>
          <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
            <Txt size={18} weight={600} lh={1.25} color={colors.white}>
              {hero.title}
            </Txt>
            {lesson && mod ? (
              <Txt size={13} color={colors.primaryOnDark}>
                Continue · Module {mod.number}, {lesson.title}
              </Txt>
            ) : null}
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <ProgressBar pct={hero.progressPct} track="rgba(255,255,255,0.22)" fill={colors.amber} style={{ flex: 1 }} />
          <Txt size={13} weight={600} color={colors.white}>
            {hero.progressPct}%
          </Txt>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => lesson && go({ pathname: '/player/[course]/[lesson]', params: { course: hero.id, lesson: lesson.id } })}
          style={({ pressed }) => ({ height: 48, borderRadius: 12, backgroundColor: pressed ? '#E89A14' : colors.amber, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 })}>
          <Icon name="play" size={16} color={colors.amberText} />
          <Txt size={15} weight={600} color={colors.amberText}>
            Resume lesson
          </Txt>
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <StatTile icon="shieldCheck" bg={colors.primaryLight} color={colors.primary} value={`${saved} ${saved === 1 ? 'lesson' : 'lessons'}`} label="Ready offline" onPress={() => go('/downloads')} />
        <StatTile icon="flame" bg={colors.amberBg} color={colors.amberDeep} value={`${home.lessonsDoneThisWeek} ${home.lessonsDoneThisWeek === 1 ? 'lesson' : 'lessons'}`} label="Done this week" onPress={() => go('/courses')} />
      </View>

      <View style={{ gap: 10 }}>
        <Txt size={17} weight={600} accessibilityRole="header">
          Your next steps
        </Txt>
        {certificateNext ? (
          <ActionRow
            icon="award"
            tileBg={colors.successBg}
            tileColor={colors.successInk}
            title="Get your certificate"
            subtitle={`${certificateNext.title} is complete`}
            onPress={() =>
              certificateNext.hasReview
                ? go({ pathname: '/certificate-request/[id]', params: { id: certificateNext.id } })
                : go({ pathname: '/review-first/[id]', params: { id: certificateNext.id } })
            }
          />
        ) : null}
        {telegram ? (
          <ActionRow
            icon="send"
            tileBg={colors.primaryLight}
            tileColor={colors.primary}
            title="Join your class on Telegram"
            subtitle={telegram.telegramGroup ?? ''}
            onPress={() => telegram.telegramUrl && Linking.openURL(telegram.telegramUrl)}
          />
        ) : null}
      </View>

      {home.practicals.length ? (
      <View style={{ gap: 10 }}>
        <Txt size={17} weight={600} accessibilityRole="header">
          Made by our students
        </Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
          {home.practicals.map((p) => (
            <View key={p.id} accessibilityLabel={`${p.name}, ${p.course} practical`} style={{ width: 120, height: 120, borderRadius: 14, overflow: 'hidden', backgroundColor: p.tint }}>
              {p.imageUrl ? (
                <Image source={{ uri: p.imageUrl }} style={{ position: 'absolute', inset: 0 }} contentFit="cover" transition={150} />
              ) : (
                <Txt size={11} color={colors.muted} align="center" style={{ marginTop: 30 }}>
                  Practical photo
                </Txt>
              )}
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 18, paddingHorizontal: 9, paddingBottom: 8, backgroundImage: 'linear-gradient(to top, rgba(14,11,18,0.72), rgba(14,11,18,0))' }}>
                <Txt size={12} weight={600} lh={1.2} color={colors.white}>
                  {p.name}
                </Txt>
                <Txt size={11} lh={1.2} color="#E9E4EE">
                  {p.course}
                </Txt>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
      ) : null}
    </Screen>
  );
}

function Header({ kicker, title, dot, logo = true }: { kicker: string; title: string; dot: boolean; logo?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
        {logo ? <Image source={require('@/assets/images/logo-mark.png')} style={{ width: 40, height: 42 }} contentFit="contain" accessibilityLabel="Women Skills Hub" /> : null}
        <View style={{ gap: 2, flexShrink: 1 }}>
          <Txt size={14} color={colors.muted}>
            {kicker}
          </Txt>
          <Txt size={22} weight={700} ls={-0.01} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">
            {title}
          </Txt>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dot ? 'Notifications, new' : 'Notifications'}
        onPress={() => go('/notifications')}
        style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.chip : colors.white, alignItems: 'center', justifyContent: 'center' })}>
        <Icon name="bell" size={20} color={colors.foreground} />
        {dot ? <View style={{ position: 'absolute', top: 10, right: 11, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.amber }} /> : null}
      </Pressable>
    </View>
  );
}

function StatTile({ icon, bg, color, value, label, onPress }: { icon: 'shieldCheck' | 'flame'; bg: string; color: string; value: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ flex: 1, padding: 12, borderRadius: 16, backgroundColor: pressed ? colors.primaryTint : colors.white, borderWidth: 1, borderColor: colors.borderSoft, flexDirection: 'row', alignItems: 'center', gap: 10 })}>
      <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={18} color={color} />
      </View>
      <View>
        <Txt size={17} weight={700} lh={1.25}>
          {value}
        </Txt>
        <Txt size={12} lh={1.25} color={colors.muted}>
          {label}
        </Txt>
      </View>
    </Pressable>
  );
}
