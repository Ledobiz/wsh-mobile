import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, TextInput, View } from 'react-native';

import { colors, fontFamily } from '@/theme';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { PrimaryButton, Sheet } from './ui';

/**
 * "Add note" from the Player: a short note pinned to the moment in the video. Built from the
 * app's sheet, input and button styles (the designs show notes, not this composer).
 * With `initialText` it edits a note instead (from My notes).
 */
export function NoteSheet({
  lesson,
  timestamp,
  initialText,
  onSave,
  onClose,
}: {
  lesson: string;
  timestamp: string;
  initialText?: string;
  /** May throw (or reject) with a message to show; the sheet then stays open. */
  onSave: (text: string) => void | Promise<void>;
  onClose: () => void;
}) {
  const editing = initialText !== undefined;
  const [text, setText] = useState(initialText ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unchanged = editing && text.trim() === initialText.trim();
  const save = async () => {
    if (!text.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(text);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      setSaving(false);
    }
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Sheet onClose={onClose}>
          <View style={{ paddingHorizontal: 20, gap: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt size={19} weight={700} accessibilityRole="header">
                  {editing ? 'Edit note' : 'Add a note'}
                </Txt>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                  <Icon name="play" size={12} color={colors.primary} />
                  <Txt size={12} weight={600} color={colors.primary} numberOfLines={1} style={{ flexShrink: 1 }}>
                    {lesson}
                    {timestamp ? ` · ${timestamp}` : ''}
                  </Txt>
                </View>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.chip, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="x" size={18} color={colors.foreground} />
              </Pressable>
            </View>
            <TextInput
              value={text}
              onChangeText={setText}
              autoFocus
              multiline
              maxLength={5000}
              textAlignVertical="top"
              placeholder="What do you want to remember from this part?"
              placeholderTextColor={colors.placeholder}
              accessibilityLabel="Note"
              style={{ minHeight: 120, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, fontFamily: fontFamily[400], fontSize: 15, lineHeight: Math.round(15 * 1.45), color: colors.foreground, backgroundColor: colors.white }}
            />
            {error ? (
              <Txt size={13} color={colors.danger} accessibilityRole="alert">
                {error}
              </Txt>
            ) : !editing ? (
              <Txt size={12} color={colors.muted}>
                Notes are saved on this phone and sync to your account, even if you&apos;re offline now.
              </Txt>
            ) : null}
            <PrimaryButton label={saving ? 'Saving…' : editing ? 'Save changes' : 'Save note'} disabled={!text.trim() || saving || unchanged} onPress={() => void save()} />
          </View>
        </Sheet>
      </KeyboardAvoidingView>
    </Modal>
  );
}
