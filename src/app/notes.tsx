import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { Icon, type IconName } from '@/components/Icon';
import { NoteSheet } from '@/components/NoteSheet';
import { Txt } from '@/components/Txt';
import { BackHeader, back, go, useBottomPad, usePullToRefresh, useTopPad } from '@/components/ui';
import { allLessons, currentLesson, useApp } from '@/data/store';
import type { Note } from '@/data/types';
import { colors, fontFamily } from '@/theme';

/** Design "11 My notes". From a lesson's My notes button it opens on that course's notes. */
export default function Notes() {
  const { notes, courses, home, refresh, editNote, deleteNote } = useApp();
  const [editing, setEditing] = useState<Note | null>(null);
  const { course: fromCourse } = useLocalSearchParams<{ course?: string }>();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string | null>(fromCourse ?? null);
  const paddingTop = useTopPad(52);
  const fabBottom = useBottomPad(40);
  const refreshControl = usePullToRefresh(refresh, paddingTop);

  // The course you came from keeps its chip even before it has notes.
  const noteCourses = courses.filter((c) => c.id === fromCourse || notes.some((n) => n.courseId === c.id));
  const q = query.trim().toLowerCase();
  const shown = notes.filter((n) => (!filter || n.courseId === filter) && (!q || `${n.text} ${n.lessonTitle}`.toLowerCase().includes(q)));

  const openNote = (n: Note) => {
    const course = courses.find((c) => c.id === n.courseId);
    const lesson = course && allLessons(course).find((l) => l.id === n.lessonId);
    // Opens the video at the moment the note was written.
    if (course && lesson?.kind === 'video')
      go({ pathname: '/player/[course]/[lesson]', params: { course: course.id, lesson: lesson.id, ...(n.positionSeconds !== undefined && { at: String(n.positionSeconds) }) } });
  };
  const newNote = () => {
    // The lesson you're on (in the course shown, if one is picked); with every course finished, the last video of the course on Home.
    const pool = filter ? courses.filter((c) => c.id === filter) : courses;
    const course = pool.find((c) => currentLesson(c)) ?? pool.find((c) => c.id === home.continueCourseId) ?? pool[0];
    const lesson = course && (currentLesson(course) ?? allLessons(course).findLast((l) => l.kind === 'video'));
    // Opens the lesson you're on with the note sheet ready.
    if (course && lesson) go({ pathname: '/player/[course]/[lesson]', params: { course: course.id, lesson: lesson.id, note: '1' } });
  };

  const confirmDelete = (n: Note) => {
    Alert.alert('Delete this note?', 'It will be removed from your account on all your devices. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => void deleteNote(n.id).catch((e: Error) => Alert.alert('Note not deleted', e.message)),
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingTop, paddingHorizontal: 20, paddingBottom: fabBottom + 72, gap: 14 }} keyboardShouldPersistTaps="handled" refreshControl={refreshControl}>
        <BackHeader title="My notes" onBack={() => back('/profile')} />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white }}>
          <Icon name="search" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search your notes"
            placeholderTextColor={colors.placeholder}
            accessibilityLabel="Search notes"
            returnKeyType="search"
            style={{ flex: 1, fontFamily: fontFamily[400], fontSize: 15, color: colors.foreground, paddingVertical: 0 }}
          />
        </View>

        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <FilterChip label="All" on={filter === null} onPress={() => setFilter(null)} />
          {noteCourses.map((c) => (
            <FilterChip key={c.id} label={c.shortTitle} on={filter === c.id} onPress={() => setFilter(c.id)} />
          ))}
        </View>

        {notes.length === 0 || (filter && !q && shown.length === 0) ? (
          <EmptyState icon="penLine" title={notes.length === 0 ? 'No notes yet' : 'No notes in this course yet'} body="Tap Add note while watching a lesson to keep a thought pinned to that moment in the video." />
        ) : shown.length === 0 ? (
          <EmptyState icon="search" title="No matching notes" body="No notes match your search. Try different words or another course." />
        ) : null}

        {shown.map((n) => (
          <Pressable
            key={n.id}
            accessibilityRole="button"
            onPress={() => openNote(n)}
            style={({ pressed }) => ({ padding: 14, borderRadius: 16, backgroundColor: pressed ? colors.primaryTint : colors.white, borderWidth: 1, borderColor: colors.borderSoft, gap: 8 })}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
                <Icon name="play" size={13} color={colors.primary} />
                <Txt size={12} weight={600} color={colors.primary} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {[n.lessonCode, n.lessonTitle].filter(Boolean).join(' ')}
                  {n.timestamp ? ` · ${n.timestamp}` : ''}
                </Txt>
              </View>
              <Txt size={12} color={colors.muted}>
                {n.when}
              </Txt>
            </View>
            <Txt size={14} lh={1.5} color="#3F3F46">
              {n.text}
            </Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {n.pendingSync ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 }}>
                  <Icon name="rotateCw" size={13} color={colors.amberMuted} strokeWidth={2.2} />
                  <Txt size={12} color={colors.amberMuted} numberOfLines={1}>
                    Written offline · will sync
                  </Txt>
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', gap: 6, marginLeft: 'auto' }}>
                <NoteAction icon="penLine" label="Edit" onPress={() => setEditing(n)} />
                <NoteAction icon="trash" label="Delete" danger onPress={() => confirmDelete(n)} />
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        onPress={newNote}
        style={({ pressed }) => ({ position: 'absolute', right: 20, bottom: fabBottom, height: 52, paddingHorizontal: 20, borderRadius: 99, backgroundColor: pressed ? colors.primaryDark : colors.primary, flexDirection: 'row', alignItems: 'center', gap: 8, boxShadow: '0 8px 20px -4px rgba(106,27,154,0.45)' })}>
        <Icon name="plus" size={18} color={colors.white} strokeWidth={2.4} />
        <Txt size={15} weight={600} color={colors.white}>
          New note
        </Txt>
      </Pressable>

      {editing ? (
        <NoteSheet
          lesson={[editing.lessonCode, editing.lessonTitle].filter(Boolean).join(' ')}
          timestamp={editing.timestamp}
          initialText={editing.text}
          onSave={(text) => editNote(editing.id, text)}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </View>
  );
}

/** Edit or Delete on a note card. */
function NoteAction({ icon, label, danger, onPress }: { icon: IconName; label: string; danger?: boolean; onPress: () => void }) {
  const color = danger ? colors.danger : colors.muted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} note`}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 5, height: 30, paddingHorizontal: 10, borderRadius: 99, backgroundColor: pressed ? colors.chip : 'transparent', borderWidth: 1, borderColor: colors.borderSoft })}>
      <Icon name={icon} size={14} color={color} />
      <Txt size={12} weight={600} color={color}>
        {label}
      </Txt>
    </Pressable>
  );
}

function FilterChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={{ height: 34, paddingHorizontal: 14, borderRadius: 99, borderWidth: on ? 0 : 1, borderColor: colors.border, backgroundColor: on ? colors.primary : colors.white, justifyContent: 'center' }}>
      <Txt size={13} weight={on ? 600 : 400} color={on ? colors.white : colors.foreground}>
        {label}
      </Txt>
    </Pressable>
  );
}
