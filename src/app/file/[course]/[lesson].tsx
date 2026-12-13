import { Directory, File, Paths } from 'expo-file-system';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, TurboModuleRegistry, View } from 'react-native';
import type * as WebViewModule from 'react-native-webview';

import { EmptyState } from '@/components/EmptyState';
import { Txt } from '@/components/Txt';
import { BackHeader, OutlineButton, PrimaryButton, back, useBottomPad, useTopPad } from '@/components/ui';
import { allLessons, useCourse } from '@/data/store';
import { api } from '@/lib/api';
import { lessonFileHtml, VIEWER_BASE_URL } from '@/lib/lesson-file-html';
import { openSite } from '@/lib/links';
import { colors } from '@/theme';

type State =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'error'; message: string }
  | { kind: 'unsupported'; ext: string | null };

/**
 * The web view is native code. Every screen file is loaded when the app starts, so it is
 * loaded only if this build of the app has it: an older build (or the web preview) would
 * otherwise crash on start. Without it, the file opens in the browser as before.
 */
const WebView: typeof WebViewModule.WebView | null =
  Platform.OS !== 'web' && TurboModuleRegistry.get('RNCWebViewModule')
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('react-native-webview') as typeof WebViewModule).WebView
    : null;

const MIME: Record<string, string> = {
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  doc: 'application/msword',
};

/** A PDF, Word or Excel lesson, shown inside the app instead of being downloaded. */
export default function LessonFile() {
  const { course: courseId, lesson: lessonId } = useLocalSearchParams<{ course: string; lesson: string }>();
  const course = useCourse(courseId);
  const lesson = allLessons(course).find((l) => l.id === lessonId);
  const title = lesson?.title ?? 'Lesson file';
  const paddingTop = useTopPad(52);
  const paddingBottom = useBottomPad(24);

  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let live = true;
    api<{ url: string }>(`/lessons/${lessonId}/file`).then(
      (file) => live && setFileUrl(file.url),
      (e: unknown) => live && setState({ kind: 'error', message: e instanceof Error ? e.message : "Couldn't open this file." }),
    );
    // Counts as opening the lesson, as the website does.
    void api(`/lessons/${lessonId}/open`, { method: 'POST' }).catch(() => {});
    return () => {
      live = false;
    };
  }, [lessonId, attempt]);

  const retry = () => {
    setState({ kind: 'loading' });
    setFileUrl(null);
    setAttempt((n) => n + 1);
  };

  const onMessage = (e: WebViewModule.WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { state: string; unsupported?: boolean; ext?: string | null };
      if (m.state === 'ready') setState({ kind: 'ready' });
      else if (m.unsupported) setState({ kind: 'unsupported', ext: m.ext ?? null });
      else setState({ kind: 'error', message: "Couldn't open this file. Check your internet connection and try again." });
    } catch {
      // Not one of ours.
    }
  };

  // Only for files the viewer can't draw (e.g. PowerPoint): the student chooses another app.
  const openElsewhere = async (ext: string | null) => {
    if (!fileUrl || sharing) return;
    setSharing(true);
    try {
      const dir = new Directory(Paths.cache, 'lesson-files');
      if (!dir.exists) dir.create();
      const name = `${title.replace(/[^\w-]+/g, '-').slice(0, 60) || 'lesson'}${ext ? `.${ext}` : ''}`;
      const file = new File(dir, name);
      if (file.exists) file.delete();
      await File.downloadFileAsync(fileUrl, file);
      await Sharing.shareAsync(file.uri, { mimeType: ext ? MIME[ext] : undefined, dialogTitle: title });
    } catch {
      setState({ kind: 'error', message: "Couldn't open this file. Check your internet connection and try again." });
    } finally {
      setSharing(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingTop, paddingHorizontal: 20, paddingBottom: 8, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.borderSoft }}>
        <BackHeader title={title} size={18} weight={600} subtitle={course.title} onBack={() => back({ pathname: '/course/[id]', params: { id: course.id } })} />
      </View>

      {fileUrl && !WebView ? (
        <View style={{ flex: 1, paddingHorizontal: 20, paddingBottom, justifyContent: 'center', gap: 16 }}>
          <EmptyState icon="file" title="Update the app to read files here" body="This version of the app can't show files yet. You can open this one in your browser." />
          <PrimaryButton label="Open in browser" onPress={() => void openSite(fileUrl)} />
        </View>
      ) : null}

      {fileUrl && WebView && state.kind !== 'error' && state.kind !== 'unsupported' ? (
        <WebView
          key={attempt}
          source={{ html: lessonFileHtml(fileUrl, colors), baseUrl: VIEWER_BASE_URL }}
          originWhitelist={['*']}
          onMessage={onMessage}
          // The page only ever shows the file; a link inside a document opens in the browser.
          onShouldStartLoadWithRequest={(req) => {
            if (req.url === 'about:blank' || req.url.startsWith(VIEWER_BASE_URL) || req.url.startsWith('data:') || req.url.startsWith('blob:')) return true;
            if (req.url.startsWith('https://')) void openSite(req.url);
            return false;
          }}
          setSupportMultipleWindows={false}
          allowFileAccess={false}
          javaScriptEnabled
          scalesPageToFit
          style={{ flex: 1, backgroundColor: colors.background }}
          onError={() => setState({ kind: 'error', message: "Couldn't open this file. Check your internet connection and try again." })}
        />
      ) : null}

      {state.kind === 'loading' && (!fileUrl || WebView) ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: paddingTop + 60, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.background }}>
          <ActivityIndicator color={colors.primary} />
          <Txt size={14} color={colors.muted}>
            Opening the file…
          </Txt>
        </View>
      ) : null}

      {state.kind === 'error' ? (
        <View style={{ flex: 1, paddingHorizontal: 20, paddingBottom, justifyContent: 'center', gap: 16 }}>
          <EmptyState icon="wifiOffLow" title="Couldn't open this file" body={state.message} />
          <PrimaryButton label="Try again" onPress={retry} />
        </View>
      ) : null}

      {state.kind === 'unsupported' ? (
        <View style={{ flex: 1, paddingHorizontal: 20, paddingBottom, justifyContent: 'center', gap: 16 }}>
          <EmptyState
            icon="file"
            title="This file can't be shown in the app"
            body={state.ext === 'pptx' ? 'It is a PowerPoint presentation. You can open it in another app on your phone.' : 'You can open it in another app on your phone.'}
          />
          <OutlineButton label={sharing ? 'Getting the file…' : 'Open in another app'} onPress={() => void openElsewhere(state.ext)} disabled={sharing} />
        </View>
      ) : null}
    </View>
  );
}
