import { useEvent, useEventListener } from 'expo';
import { router, useLocalSearchParams } from 'expo-router';
import { useNetworkState } from 'expo-network';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { NoteSheet } from '@/components/NoteSheet';
import { Txt } from '@/components/Txt';
import { Footer, PrimaryButton, back, go, useTopPad } from '@/components/ui';
import { useDownloads } from '@/data/downloads';
import { allLessons, moduleOf, useApp, useCourse } from '@/data/store';
import type { Course, Lesson } from '@/data/types';
import { offlineMessage } from '@/lib/offline';
import { useLessonProtection } from '@/lib/protect';
import { clock, useLessonStream } from '@/lib/video';
import { colors } from '@/theme';

const SPEEDS = [1, 1.25, 1.5, 2, 0.75];
/** A dark see-through layer behind the controls, so they stay readable over bright video. */
const SCRIM = 'rgba(0,0,0,0.55)';

// The player is a native object that is controlled by setting its properties.
function seekTo(player: VideoPlayer, seconds: number) {
  player.currentTime = seconds;
}
function setRate(player: VideoPlayer, rate: number) {
  player.playbackRate = rate;
}

/** How often the watch position is saved while a video plays. */
const SAVE_EVERY_MS = 15_000;

/** Designs "05 Video player" and, with no internet, "08 Offline playback". */
export default function Player() {
  // `at`: seconds to start from (e.g. the moment a note was written), instead of where she stopped.
  const params = useLocalSearchParams<{ course: string; lesson: string; note?: string; at?: string }>();
  const startAt = params.at && Number.isFinite(Number(params.at)) ? Math.max(0, Number(params.at)) : undefined;
  // A fresh player for each lesson, so its position and answers never carry over.
  return <LessonPlayer key={params.lesson} courseId={params.course} lessonId={params.lesson} startWithNote={params.note === '1'} startAt={startAt} />;
}

function LessonPlayer({ courseId, lessonId, startWithNote, startAt }: { courseId: string; lessonId: string; startWithNote: boolean; startAt?: number }) {
  const params = { course: courseId, lesson: lessonId };
  const course = useCourse(params.course);
  const { completeLesson, openLesson, savePosition, setUnderstood: saveUnderstood, student, addNote } = useApp();
  const lessons = allLessons(course);
  const lesson = lessons.find((l) => l.id === params.lesson) ?? lessons[0];
  const mod = moduleOf(course, lesson.id);
  const net = useNetworkState();
  const offline = net.isConnected === false || net.isInternetReachable === false;

  useLessonProtection(() => go('/protection'));

  const player = useVideoPlayer(null, (p) => {
    p.timeUpdateEventInterval = 0.5;
  });
  // A saved lesson plays from the phone (no data used); others stream from the website.
  const { playableUri, licence } = useDownloads();
  const localUri = lesson.download === 'saved' ? playableUri(lesson.id) : null;
  const remote = useLessonStream(lesson, offline || !!localUri);
  const stream = localUri
    ? { url: localUri, error: null }
    : offline && lesson.download === 'saved'
      ? { url: null, error: offlineMessage(licence) }
      : remote;

  // Load the signed stream, then pick up where the student stopped (unless they'd finished).
  const resumeAt = useRef(startAt ?? (lesson.status === 'completed' ? 0 : lesson.positionSeconds ?? 0));
  // The phone's player can fail after the address loads (e.g. the video host refuses it).
  // Show that instead of a silent black screen; development builds add the player's reason.
  // The error belongs to the address that failed, so a new address starts clean.
  const [failed, setFailed] = useState<{ url: string | null; message: string } | null>(null);
  const playError = failed && failed.url === stream.url ? failed.message : null;
  const showPlayError = (reason?: string) => {
    console.warn('[player] video failed:', reason);
    setFailed({ url: stream.url, message: `This video couldn't play. Please try again.${__DEV__ && reason ? `\n\n${reason}` : ''}` });
  };
  useEffect(() => {
    if (stream.url) {
      player
        .replaceAsync({ uri: stream.url })
        .then(() => player.play())
        .catch((e: unknown) => showPlayError(e instanceof Error ? e.message : String(e)));
    }
    // showPlayError is fresh each render; the one from this address's render is the right one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player, stream.url]);
  useEventListener(player, 'statusChange', ({ status, error }) => {
    if (status === 'error') return showPlayError(error?.message);
    if (status !== 'readyToPlay' || resumeAt.current < 5) return;
    seekTo(player, resumeAt.current);
    resumeAt.current = 0;
  });

  // This is now the lesson to resume from Home.
  useEffect(() => {
    if (!offline) openLesson(lesson.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id]);
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  // "loading" covers both the first load and buffering mid-lesson.
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const loadingVideo = !stream.error && !playError && (!stream.url || status === 'loading');
  const { currentTime } = useEvent(player, 'timeUpdate', { currentTime: player.currentTime, currentLiveTimestamp: null, currentOffsetFromLive: null, bufferedPosition: 0 });
  const [speed, setSpeed] = useState(0);
  // "Add note" pauses the video and pins the note to that moment.
  const [noteAt, setNoteAt] = useState<number | null>(startWithNote ? 0 : null);
  const startNote = () => {
    player.pause();
    setNoteAt(Math.floor(player.currentTime || 0));
  };
  const [understood, setUnderstood] = useState<'yes' | 'no' | null>(lesson.understood === undefined ? null : lesson.understood ? 'yes' : 'no');
  const answer = (yes: boolean) => {
    setUnderstood(yes ? 'yes' : 'no');
    saveUnderstood(course.id, lesson.id, yes);
  };

  // Save the watch position every so often while playing, and when leaving the lesson.
  const time = useRef({ now: 0, saved: lesson.positionSeconds ?? 0 });
  useEffect(() => {
    time.current.now = currentTime;
  }, [currentTime]);
  const saveWatchPosition = useEffectEvent(() => {
    const { now, saved } = time.current;
    if (lesson.status === 'completed' || now < 5 || Math.abs(now - saved) < 5) return;
    time.current.saved = now;
    savePosition(course.id, lesson.id, now);
  });
  useEffect(() => {
    const t = setInterval(saveWatchPosition, SAVE_EVERY_MS);
    return () => {
      clearInterval(t);
      saveWatchPosition();
    };
  }, []);
  const videoRef = useRef<VideoView>(null);
  const [barWidth, setBarWidth] = useState(1);

  const { width, height } = useWindowDimensions();
  const portraitTop = useTopPad(52);
  // The student can turn the video sideways; the rest of the app stays upright.
  const [wantLandscape, setWantLandscape] = useState(false);
  const wide = width > height;
  const rotate = (toLandscape: boolean) => {
    setWantLandscape(toLandscape);
    ScreenOrientation.lockAsync(toLandscape ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  };
  // Back upright when leaving the player.
  useEffect(() => () => void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {}), []);
  // In landscape, Android's back button turns the phone upright before it leaves the lesson.
  useEffect(() => {
    if (!wantLandscape) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      rotate(false);
      return true;
    });
    return () => sub.remove();
  }, [wantLandscape]);
  const paddingTop = wide ? 0 : portraitTop;
  const videoHeight = wide ? height : Math.round((width * 219) / 390);
  const duration = player.duration || (lesson.minutes ?? 0) * 60;
  const pct = duration ? Math.min(100, (currentTime / duration) * 100) : 0;

  const index = lessons.indexOf(lesson);
  const prev = lessons.slice(0, index).reverse().find((l) => l.status !== 'locked' && l.kind === 'video');
  const next = lessons.slice(index + 1).find((l) => l.status !== 'locked' && l.kind === 'video');
  const open = (l: Lesson) => router.replace({ pathname: '/player/[course]/[lesson]', params: { course: course.id, lesson: l.id } });
  const toCourse = () => back(offline ? '/downloads' : { pathname: '/course/[id]', params: { id: course.id } });

  const finish = () => {
    time.current.saved = time.current.now; // completion saves the position too
    // Only a position from actual playing is worth keeping.
    const upNext = completeLesson(course.id, lesson.id, time.current.now >= 5 ? time.current.now : undefined);
    if (upNext && upNext.status !== 'locked' && upNext.kind === 'video') open(upNext);
    else toCourse();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <StatusBar style="light" hidden={wide} />
      <View style={{ backgroundColor: colors.dark, paddingTop }}>
        {offline ? (
          <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 14, backgroundColor: colors.amber }}>
            <Icon name="wifiOff" size={16} color={colors.amberText} strokeWidth={2.2} />
            <Txt size={13} weight={600} color={colors.amberText}>
              You&apos;re offline. Playing your saved lessons.
            </Txt>
          </View>
        ) : null}

        <View style={{ width, height: videoHeight, backgroundColor: '#1E1726', alignItems: 'center', justifyContent: 'center' }}>
          <VideoView
            ref={videoRef}
            player={player}
            nativeControls={false}
            contentFit="contain"
            allowsPictureInPicture={false}
            fullscreenOptions={{ enable: true }}
            style={{ position: 'absolute', inset: 0 }}
          />
          {/* Faint student ID, so a filmed screen can be traced back. */}
          <Txt pointerEvents="none" size={11} weight={500} color="rgba(255,255,255,0.14)" style={{ position: 'absolute', right: 16, top: '42%' }}>
            {student.id}
          </Txt>

          <Pressable accessibilityRole="button" accessibilityLabel={offline ? 'Back to downloads' : 'Back to course'} onPress={toCourse} style={{ position: 'absolute', top: 10, left: 10, width: 40, height: 40, borderRadius: 12, backgroundColor: SCRIM, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="chevronLeft" size={20} color={colors.white} />
          </Pressable>
          {!offline && localUri ? (
            <View style={{ position: 'absolute', top: 16, right: 12, flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4, paddingHorizontal: 9, borderRadius: 99, backgroundColor: SCRIM }}>
              <Icon name="shield" size={12} color="#7FD9A9" strokeWidth={2.4} />
              <Txt size={11} weight={600} color={colors.white}>
                Playing from device
              </Txt>
            </View>
          ) : null}

          {stream.error || playError ? (
            <Txt size={13} lh={1.45} color="#E9E4EE" align="center" accessibilityRole="alert" style={{ maxWidth: 260, padding: 12, borderRadius: 12, backgroundColor: SCRIM }}>
              {stream.error ?? playError}
            </Txt>
          ) : loadingVideo ? (
            <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading video" style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: SCRIM, alignItems: 'center', justifyContent: 'center' }}>
              <ActivityIndicator size="large" color={colors.white} />
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              onPress={() => (isPlaying ? player.pause() : player.play())}
              style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: SCRIM, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={isPlaying ? 'pause' : 'play'} size={isPlaying ? 24 : 22} color={colors.white} />
            </Pressable>
          )}

          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 10, backgroundColor: SCRIM, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Txt size={12} color={colors.white}>
              {clock(currentTime)}
            </Txt>
            <Pressable
              accessibilityRole="adjustable"
              accessibilityLabel="Seek"
              accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
              onLayout={(e) => setBarWidth(e.nativeEvent.layout.width || 1)}
              onPress={(e) => {
                if (duration) seekTo(player, (e.nativeEvent.locationX / barWidth) * duration);
              }}
              hitSlop={{ top: 12, bottom: 12 }}
              style={{ flex: 1, height: 4, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.25)' }}>
              <View style={{ width: `${pct}%`, height: 4, borderRadius: 99, backgroundColor: colors.amber }} />
              {!offline ? <View style={{ position: 'absolute', left: `${pct}%`, top: -4, width: 12, height: 12, marginLeft: -6, borderRadius: 6, backgroundColor: colors.amber }} /> : null}
            </Pressable>
            <Txt size={12} color={colors.white}>
              {clock(duration)}
            </Txt>
            {!offline ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Playback speed"
                  hitSlop={8}
                  onPress={() => {
                    const n = (speed + 1) % SPEEDS.length;
                    setSpeed(n);
                    setRate(player, SPEEDS[n]);
                  }}>
                  <Txt size={12} weight={600} color={colors.white}>
                    {SPEEDS[speed]}x
                  </Txt>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={wantLandscape ? 'Turn to portrait' : 'Turn to landscape'} hitSlop={8} onPress={() => rotate(!wantLandscape)}>
                  <Icon name="smartphone" size={18} color={colors.white} style={{ transform: [{ rotate: wantLandscape ? '0deg' : '90deg' }] }} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Full screen" hitSlop={8} onPress={() => videoRef.current?.enterFullscreen()}>
                  <Icon name="maximize" size={18} color={colors.white} />
                </Pressable>
              </>
            ) : null}
          </View>
        </View>
      </View>

      {wide ? null : (
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 16, paddingTop: 18, paddingHorizontal: 20, paddingBottom: 20 }}>
        <View>
          <Txt size={13} color={colors.muted}>
            {offline ? `${course.title} · Module ${mod?.number}` : `Module ${mod?.number} · Lesson ${(mod?.lessons.indexOf(lesson) ?? 0) + 1} of ${mod?.lessons.length}`}
          </Txt>
          <Txt size={21} weight={700} lh={1.25} style={{ marginTop: 2 }} accessibilityRole="header">
            {lesson.title}
          </Txt>
        </View>

        {offline ? <OfflineBody course={course} lesson={lesson} onOpen={open} /> : (
          <>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <NavSquare icon="chevronLeft" label="Previous lesson" disabled={!prev} onPress={() => prev && open(prev)} />
              <Pressable
                accessibilityRole="button"
                onPress={() => go({ pathname: '/lessons/[id]', params: { id: course.id, lesson: lesson.id } })}
                style={({ pressed }) => ({ flex: 1, height: 48, borderRadius: 12, backgroundColor: pressed ? '#EADFF1' : colors.primaryLight, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 })}>
                <Icon name="list" size={18} color={colors.primary} strokeWidth={2.2} />
                <Txt size={15} weight={600} color={colors.primary}>
                  All lessons{' '}
                  <Txt size={15} weight={500} color="#7B4A9A">
                    · {index + 1} of {lessons.length}
                  </Txt>
                </Txt>
              </Pressable>
              <NavSquare icon="chevronRight" label="Next lesson" disabled={!next} onPress={() => next && open(next)} />
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              {lesson.download === 'saved' ? (
                <Chip icon="shieldCheck" label="Saved offline" bg={colors.successBg} fg={colors.successInk} onPress={() => go('/downloads')} />
              ) : (
                <Chip icon="download" label="Save offline" bg={colors.primaryLight} fg={colors.primary} onPress={() => go({ pathname: '/download/[id]', params: { id: course.id, module: mod?.id, ...(lesson.kind === 'video' && { lesson: lesson.id }) } })} />
              )}
              <Chip icon="penLine" label="Add note" bg={colors.chip} fg={colors.foreground} onPress={startNote} />
              <Chip
                icon="fileText"
                label="Resources"
                bg={colors.chip}
                fg={colors.foreground}
                onPress={() => go({ pathname: '/notes', params: { course: course.id } })}
              />
            </View>

            <View style={{ borderRadius: 14, borderWidth: 1, borderColor: colors.borderSoft, padding: 14, gap: 10 }}>
              <Txt size={15} weight={600} accessibilityRole="header">
                Did you understand this lesson?
              </Txt>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Answer label="Yes, I did" on={understood === 'yes'} onPress={() => answer(true)} />
                <Answer label="Not quite" on={understood === 'no'} onPress={() => answer(false)} />
              </View>
              <Txt size={12} color={colors.muted}>
                Answers made offline are sent when you reconnect.
              </Txt>
            </View>
          </>
        )}
      </ScrollView>
      )}

      {noteAt !== null ? (
        <NoteSheet
          lesson={`${lesson.code} ${lesson.title}`}
          timestamp={noteAt > 0 ? clock(noteAt).padStart(5, '0') : ''}
          onSave={(text) => addNote(course.id, lesson.id, text, noteAt > 0 ? noteAt : undefined)}
          onClose={() => setNoteAt(null)}
        />
      ) : null}

      {wide ? null : (
        <Footer>
          <PrimaryButton label="Mark complete & continue" iconRight="chevronRight" onPress={finish} flat={offline} />
        </Footer>
      )}
    </View>
  );
}

function OfflineBody({ course, lesson, onOpen }: { course: Course; lesson: Lesson; onOpen: (l: Lesson) => void }) {
  const mod = moduleOf(course, lesson.id);
  const after = (mod?.lessons ?? []).slice((mod?.lessons.indexOf(lesson) ?? 0) + 1).filter((l) => l.status !== 'locked');
  // Saved lessons first: they're the ones that can play right now.
  const upNext = [...after.filter((l) => l.download === 'saved'), ...after.filter((l) => l.download !== 'saved')];
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: 12, backgroundColor: colors.primaryLight }}>
        <Icon name="refresh" size={18} color={colors.primary} style={{ marginTop: 1 }} />
        <Txt size={13} lh={1.45} color="#3F3F46" style={{ flex: 1 }}>
          Your progress, notes and answers are saved on this phone and sync when you&apos;re back online.
        </Txt>
      </View>
      {upNext.length ? (
        <View style={{ gap: 4 }}>
          <Txt size={15} weight={600} style={{ marginBottom: 6 }} accessibilityRole="header">
            Up next in this module
          </Txt>
          {upNext.map((l, i) => {
            const saved = l.download === 'saved';
            const pdf = l.kind === 'pdf';
            return (
              <Pressable
                key={l.id}
                accessibilityRole="button"
                disabled={!saved || pdf}
                onPress={() => onOpen(l)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: i === upNext.length - 1 ? 0 : 1, borderBottomColor: colors.borderSoft }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: !saved ? colors.chip : pdf ? colors.primaryLight : colors.primary }}>
                  {!saved ? <Icon name="wifiOffLow" size={14} color={colors.muted} /> : pdf ? <Icon name="file" size={14} color={colors.primary} /> : <Icon name="play" size={10} color={colors.white} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Txt size={14} weight={500} color={saved ? colors.foreground : colors.body}>
                    {l.code} {l.title}
                  </Txt>
                  <Txt size={12} weight={saved ? 500 : 400} color={saved ? colors.success : colors.muted}>
                    {!saved ? 'Not saved · needs internet' : pdf ? 'Saved · opens in app' : 'Saved · ready offline'}
                  </Txt>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </>
  );
}

function NavSquare({ icon, label, disabled, onPress }: { icon: IconName; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.chip : colors.white, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 })}>
      <Icon name={icon} size={20} color={colors.foreground} />
    </Pressable>
  );
}

function Chip({ icon, label, bg, fg, onPress }: { icon: IconName; label: string; bg: string; fg: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 4, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 12, backgroundColor: bg, opacity: pressed ? 0.8 : 1 })}>
      <Icon name={icon} size={20} color={fg} />
      <Txt size={12} weight={600} color={fg}>
        {label}
      </Txt>
    </Pressable>
  );
}

function Answer({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={{ flex: 1, height: 44, borderRadius: 10, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primaryLight : colors.white, alignItems: 'center', justifyContent: 'center' }}>
      <Txt size={14} weight={on ? 600 : 500} color={on ? colors.primary : colors.foreground}>
        {label}
      </Txt>
    </Pressable>
  );
}
