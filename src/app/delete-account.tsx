import { useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { Footer, OutlineButton, Screen, back } from '@/components/ui';
import { useApp } from '@/data/store';
import { colors, fontFamily } from '@/theme';

/** Design "15 Delete account". */
export default function DeleteAccount() {
  const { courses, deleteAccount } = useApp();
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = confirm.trim() === 'DELETE';

  const remove = () =>
    Alert.alert('Delete your account?', "This can't be undone.", [
      { text: 'Keep my account', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await deleteAccount();
          } catch (e) {
            setBusy(false);
            Alert.alert("Couldn't delete your account", e instanceof Error ? e.message : 'Please try again.');
          }
        },
      },
    ]);

  return (
    <Screen
      top={52}
      gap={18}
      footer={
        <Footer border={false}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !ready || busy }}
            disabled={!ready || busy}
            onPress={remove}
            style={({ pressed }) => ({ height: 52, borderRadius: 12, backgroundColor: pressed ? '#A11F25' : colors.danger, opacity: ready ? 1 : 0.5, alignItems: 'center', justifyContent: 'center' })}>
            <Txt size={16} weight={600} color={colors.white}>
              {busy ? 'Deleting…' : 'Delete my account'}
            </Txt>
          </Pressable>
          <OutlineButton label="Keep my account" height={48} onPress={() => back('/profile')} />
        </Footer>
      }>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => back('/profile')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -12 }}>
        <Icon name="chevronLeft" size={22} color={colors.foreground} />
      </Pressable>

      <View style={{ gap: 10 }}>
        <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: colors.dangerBg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="alertTriangle" size={26} color={colors.danger} />
        </View>
        <Txt size={24} weight={700} style={{ marginTop: 4 }} accessibilityRole="header">
          Delete your account?
        </Txt>
        <Txt size={15} lh={1.5} color={colors.body}>
          This permanently deletes your Women Skills Hub account, on the app and the website. It can&apos;t be undone. Your reviews and practical work stay on the website.
        </Txt>
      </View>

      <View style={{ borderRadius: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderSoft, padding: 14, gap: 12 }}>
        <Txt size={14} weight={600}>
          You will lose
        </Txt>
        <Loss icon="bookOpen" text={`Access to your ${courses.length} paid courses`} />
        <Loss icon="award" text="Your certificates and certificate requests" />
        <Loss icon="penLine" text="Your progress and notes" />
        <Loss icon="download" text="All lessons downloaded on this phone" />
      </View>

      <View style={{ gap: 6 }}>
        <Txt size={14} weight={500}>
          Type DELETE to confirm
        </Txt>
        <TextInput
          value={confirm}
          onChangeText={setConfirm}
          placeholder="DELETE"
          placeholderTextColor={colors.placeholder}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Type DELETE to confirm"
          style={{ height: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, fontFamily: fontFamily[400], fontSize: 15, letterSpacing: 0.9, color: colors.foreground, backgroundColor: colors.white }}
        />
      </View>
    </Screen>
  );
}

function Loss({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <Icon name={icon} size={18} color={colors.danger} />
      <Txt size={14} color="#3F3F46" style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );
}
