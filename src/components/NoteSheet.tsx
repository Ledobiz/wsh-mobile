import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, TextInput, View } from 'react-native';

import { colors, fontFamily } from '@/theme';
import { Icon } from './Icon';
import { Txt } from './Txt';
import { PrimaryButton, Sheet } from './ui';

/**
 * "Add note" from the Player: a short note pinned to the moment in the video. Built from the
 * app's sheet, input and button styles (the designs show notes, not this composer).
 */
export function NoteSheet({ lesson, timestamp, onSave, onClose }: { lesson: string; timestamp: string; onSave: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const save = () => {
    if (!text.trim()) return;
    onSave(text);
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Sheet onClose={onClose}>
          <View style={{ paddingHorizontal: 20, gap: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt size={19} weight={700} accessibilityRole="header">
                  Add a note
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
            <Txt size={12} color={colors.muted}>
              Notes are saved on this phone and sync to your account, even if you&apos;re offline now.
            </Txt>
            <PrimaryButton label="Save note" disabled={!text.trim()} onPress={save} />
          </View>
        </Sheet>
      </KeyboardAvoidingView>
    </Modal>
  );
}
