import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { CourseThumb } from '@/components/CourseThumb';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { Card, ProgressBar, Screen, SmallButton, go } from '@/components/ui';
import type { Course } from '@/data/types';
import { allLessons, currentLesson, isComplete, lessonCount, lessonsDone, savedLessons, useApp } from '@/data/store';
import { colors, shadows } from '@/theme';

type Tab = 'progress' | 'completed' | 'all';
const TABS: [Tab, string][] = [
  ['progress', 'In progress'],
  ['completed', 'Completed'],
  ['all', 'All'],
];

const openCourse = (c: Course) => go({ pathname: '/course/[id]', params: { id: c.id } });

/** Design "03 My courses". */
export default function MyCourses() {
  const { courses, refresh } = useApp();
  const [tab, setTab] = useState<Tab>('progress');
  const inProgress = courses.filter((c) => !isComplete(c));
  const completed = courses.filter(isComplete);

  return (
    <Screen gap={18} onRefresh={refresh}>
      <Txt size={26} weight={700} ls={-0.01} accessibilityRole="header">
        My courses
      </Txt>

      <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, backgroundColor: colors.segment }}>
        {TABS.map(([id, label]) => {
          const on = tab === id;
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => setTab(id)}
              style={{ flex: 1, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.white : 'transparent', boxShadow: on ? shadows.segment : undefined }}>
              <Txt size={14} weight={on ? 600 : 500} color={on ? colors.primary : colors.muted}>
                {label}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      {tab === 'progress' && inProgress.length === 0 ? (
        completed.length > 0 ? (
          <EmptyState icon="partyPopper" title="All caught up" body="You've finished every course on your account. Rewatch any lesson from Completed." action={{ label: 'See completed courses', onPress: () => setTab('completed') }} />
        ) : (
          <NoCourses />
        )
      ) : null}

      {tab === 'completed' && completed.length === 0 ? (
        <EmptyState icon="award" title="No completed courses yet" body="Finish every lesson in a course and it moves here, ready for your certificate." />
      ) : null}

      {tab === 'all' && courses.length === 0 ? <NoCourses /> : null}

      {tab === 'progress' ? (
        <View style={{ gap: 18 }}>
          {inProgress.map((c, i) => (i === 0 ? <FeaturedCourse key={c.id} course={c} /> : <CompactCourse key={c.id} course={c} />))}
        </View>
      ) : null}

      {tab === 'completed' ? (
        <View style={{ gap: 14 }}>
          {completed.map((c) => (
            <CompletedCourse key={c.id} course={c} />
          ))}
        </View>
      ) : null}

      {tab === 'all' ? (
        <View style={{ gap: 10 }}>
          {courses.map((c) => {
            const done = isComplete(c);
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                onPress={() => openCourse(c)}
                style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 12, borderRadius: 16, backgroundColor: pressed ? colors.primaryTint : colors.white, borderWidth: 1, borderColor: colors.borderSoft })}>
                <CourseThumb course={c} height={52} />
                <View style={{ flex: 1, gap: 6, minWidth: 0 }}>
                  <Txt size={15} weight={600}>
                    {c.title}
                  </Txt>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <ProgressBar pct={c.progressPct} height={5} fill={done ? colors.success : colors.primary} style={{ flex: 1 }} />
                    <Txt size={12} weight={600} color={done ? colors.successInk : c === courses[0] ? colors.primary : colors.muted}>
                      {done ? 'Done' : `${c.progressPct}%`}
                    </Txt>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </Screen>
  );
}

function NoCourses() {
  const { refresh } = useApp();
  const [checking, setChecking] = useState(false);
  return (
    <EmptyState
      icon="bookOpen"
      title="No courses yet"
      body="Courses on your account show up here, ready to watch and save for offline."
      action={{
        label: checking ? 'Checking…' : 'Just paid? Refresh my courses',
        icon: 'refresh',
        onPress: async () => {
          setChecking(true);
          await refresh();
          setChecking(false);
        },
      }}
    />
  );
}

function FeaturedCourse({ course: c }: { course: Course }) {
  const next = currentLesson(c);
  const saved = savedLessons(c).length;
  return (
    <Pressable accessibilityRole="button" onPress={() => openCourse(c)} style={{ borderRadius: 18, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft, overflow: 'hidden', boxShadow: shadows.card }}>
      <CourseThumb course={c} width="100%" height={120} radius={0}>
        {saved > 0 ? (
          <View style={{ position: 'absolute', top: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 99, backgroundColor: colors.white }}>
            <Icon name="download" size={13} color={colors.primary} strokeWidth={2.4} />
            <Txt size={12} weight={600} color={colors.primary}>
              {saved} saved offline
            </Txt>
          </View>
        ) : null}
      </CourseThumb>
      <View style={{ paddingTop: 14, paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}>
        <Txt size={12} weight={600} color={colors.muted} upper ls={0.06}>
          {c.category}
        </Txt>
        <Txt size={17} weight={600}>
          {c.title}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <ProgressBar pct={c.progressPct} style={{ flex: 1 }} />
          <Txt size={13} weight={600} color={colors.primary}>
            {c.progressPct}%
          </Txt>
        </View>
        <Txt size={13} color={colors.muted}>
          {lessonsDone(c)} of {lessonCount(c)} lessons{next ? ` · Next: ${next.title}` : ''}
        </Txt>
      </View>
    </Pressable>
  );
}

function CompactCourse({ course: c }: { course: Course }) {
  const lessons = allLessons(c);
  const downloading = lessons.filter((l) => l.download === 'downloading' || l.download === 'queued').length;
  const saved = savedLessons(c).length;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => openCourse(c)}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 14, alignItems: 'center', padding: 14, borderRadius: 18, backgroundColor: pressed ? colors.primaryTint : colors.white, borderWidth: 1, borderColor: colors.borderSoft })}>
      <CourseThumb course={c} height={76} />
      <View style={{ flex: 1, gap: 6, minWidth: 0 }}>
        <Txt size={12} weight={600} color={colors.muted} upper ls={0.06}>
          {c.category}
        </Txt>
        <Txt size={16} weight={600}>
          {c.title}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ProgressBar pct={c.progressPct} height={5} style={{ flex: 1 }} />
          <Txt size={12} color={colors.muted}>
            {c.progressPct}%
          </Txt>
        </View>
        {downloading > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon name="download" size={13} color={colors.primary} strokeWidth={2.4} />
            <Txt size={12} weight={500} color={colors.primary}>
              Downloading {saved + 1} of {saved + downloading}
            </Txt>
          </View>
        ) : (
          <Txt size={12} color={colors.muted}>
            {saved > 0 ? `${saved} saved offline` : 'Not downloaded'}
          </Txt>
        )}
      </View>
    </Pressable>
  );
}

function CompletedCourse({ course: c }: { course: Course }) {
  const cert = c.certificate;
  let status = <></>;
  let actions = <></>;
  if (cert.kind === 'approved') {
    status = (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
        <Icon name="check" size={13} color={colors.successInk} strokeWidth={2.8} />
        <Txt size={12} weight={600} color={colors.successInk}>
          Completed {c.completedOn} · Certificate ready
        </Txt>
      </View>
    );
    actions = (
      <>
        <SmallButton label="View certificate" onPress={() => go('/certificates')} />
        <SmallButton label="Rate course" variant="outline" icon="star" iconColor={colors.amber} filledIcon onPress={() => go({ pathname: '/review/[id]', params: { id: c.id } })} />
      </>
    );
  } else if (cert.kind === 'needs_review' || cert.kind === 'ready') {
    status = (
      <Txt size={12} color={colors.muted} style={{ marginTop: 4 }}>
        Completed {c.completedOn} · {c.hasReview ? 'Request your certificate' : 'Review it to get your certificate'}
      </Txt>
    );
    actions = (
      <>
        {c.hasReview ? (
          <SmallButton label="Request certificate" onPress={() => go({ pathname: '/certificate-request/[id]', params: { id: c.id } })} />
        ) : (
          <SmallButton label="Review this course" onPress={() => go({ pathname: '/review-first/[id]', params: { id: c.id } })} />
        )}
        <SmallButton label="Rewatch lessons" variant="outline" onPress={() => openCourse(c)} />
      </>
    );
  } else if (cert.kind === 'none') {
    status = (
      <Txt size={12} color={colors.muted} style={{ marginTop: 4 }}>
        Completed {c.completedOn}
      </Txt>
    );
    actions = <SmallButton label="Rewatch lessons" variant="outline" onPress={() => openCourse(c)} />;
  } else if (cert.kind === 'needs_changes') {
    status = (
      <Txt size={12} weight={600} color={colors.amberInk} style={{ marginTop: 4 }}>
        Completed {c.completedOn} · Certificate needs changes
      </Txt>
    );
    actions = <SmallButton label="See what to fix" variant="outlinePrimary" onPress={() => go('/certificates')} />;
  } else {
    status = (
      <Txt size={12} color={colors.muted} style={{ marginTop: 4 }}>
        Completed {c.completedOn} · Certificate being checked
      </Txt>
    );
    actions = <SmallButton label="Rewatch lessons" variant="outline" onPress={() => openCourse(c)} />;
  }

  return (
    <Card radius={18} style={{ padding: 14, gap: 12 }}>
      <Pressable accessibilityRole="button" onPress={() => openCourse(c)} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <CourseThumb course={c} height={64} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={16} weight={600}>
            {c.title}
          </Txt>
          {status}
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 10 }}>{actions}</View>
    </Card>
  );
}
