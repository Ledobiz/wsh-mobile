import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { Icon } from '@/components/Icon';
import { pickPhotos } from '@/components/review';
import { Txt } from '@/components/Txt';
import { BackHeader, Footer, PrimaryButton, Screen, back } from '@/components/ui';
import { useApp, type ProfileDraft } from '@/data/store';
import { api, type ApiUser } from '@/lib/api';
import { colors, fontFamily } from '@/theme';

const fromUser = (u: Pick<ApiUser, 'name' | 'phone' | 'gender' | 'city' | 'state' | 'country'>): ProfileDraft => ({
  name: u.name ?? '',
  phone: u.phone ?? '',
  gender: u.gender ?? 'female',
  city: u.city ?? '',
  state: u.state ?? '',
  country: u.country ?? '',
});

/** Edit profile: the same details as the website's profile page, saved from the app. */
export default function ProfileEdit() {
  const { student, updateProfile } = useApp();
  const [draft, setDraft] = useState<ProfileDraft>(() => fromUser({ name: `${student.firstName} ${student.lastName}`.trim() }));
  const [photo, setPhoto] = useState<string | null>(student.photo);
  const [newPhoto, setNewPhoto] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // The details on the phone may be out of date (or missing), so start from the website's copy.
  useEffect(() => {
    let live = true;
    api<{ user: ApiUser }>('/me')
      .then(({ user }) => {
        if (!live) return;
        setDraft(fromUser(user));
        setPhoto(user.image);
      })
      .catch(() => {
        if (live) Alert.alert("Couldn't load your profile", 'Check your internet connection. You can still edit and save when you are back online.');
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, []);

  const set = (field: keyof ProfileDraft) => (value: string) => setDraft((d) => ({ ...d, [field]: value }));

  const choosePhoto = async () => {
    const [uri] = await pickPhotos(1);
    if (uri) {
      setNewPhoto(uri);
      setPhoto(uri);
    }
  };

  const save = async () => {
    if (saving) return;
    if (draft.name.trim().length < 2) return Alert.alert('Add your name', 'Enter your full name as you want it on your certificates.');
    if (draft.phone.trim() && !/^[+()\d\s-]{6,30}$/.test(draft.phone.trim())) return Alert.alert('Check your phone number', 'Use digits, spaces and + only.');
    setSaving(true);
    try {
      await updateProfile({ ...draft, newPhoto });
      back('/profile');
    } catch (e) {
      setSaving(false);
      Alert.alert("Couldn't save your profile", e instanceof Error ? e.message : 'Please try again.');
    }
  };

  const initials = draft.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen
        top={52}
        gap={16}
        footer={
          <Footer>
            <PrimaryButton label={saving ? 'Saving…' : 'Save changes'} disabled={saving || loading} onPress={save} />
          </Footer>
        }>
        <BackHeader title="Edit profile" onBack={() => back('/profile')} />

        <View style={{ alignItems: 'center', gap: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Change profile photo" onPress={choosePhoto} style={{ width: 96, height: 96 }}>
            <View style={{ width: 96, height: 96, borderRadius: 48, overflow: 'hidden', backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
              {photo ? (
                <Image source={{ uri: photo }} style={{ width: 96, height: 96 }} contentFit="cover" />
              ) : (
                <Txt size={32} weight={700} color={colors.primary}>
                  {initials}
                </Txt>
              )}
            </View>
            <View style={{ position: 'absolute', right: 0, bottom: 0, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="camera" size={15} color={colors.white} />
            </View>
          </Pressable>
          <Txt size={13} weight={500} color={colors.primary} onPress={choosePhoto}>
            Change photo
          </Txt>
        </View>

        {loading ? <ActivityIndicator color={colors.primary} accessibilityLabel="Loading your profile" /> : null}

        <Field label="Full name" value={draft.name} onChangeText={set('name')} autoCapitalize="words" autoComplete="name" textContentType="name" />
        <View style={{ gap: 6 }}>
          <Txt size={14} weight={600}>
            Email
          </Txt>
          <View style={{ height: 50, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.chip, justifyContent: 'center' }}>
            <Txt size={15} color={colors.muted} numberOfLines={1}>
              {student.email}
            </Txt>
          </View>
          <Txt size={12} color={colors.muted}>
            Your sign-in email can&apos;t be changed here.
          </Txt>
        </View>
        <Field label="Phone number" value={draft.phone} onChangeText={set('phone')} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" placeholder="e.g. +234 801 234 5678" />

        <View style={{ gap: 6 }}>
          <Txt size={14} weight={600}>
            Gender
          </Txt>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 10 }}>
            {(['female', 'male'] as const).map((g) => {
              const on = draft.gender === g;
              return (
                <Pressable
                  key={g}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setDraft((d) => ({ ...d, gender: g }))}
                  style={{ flex: 1, height: 46, borderRadius: 12, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primaryLight : colors.white, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt size={15} weight={on ? 600 : 400} color={on ? colors.primary : colors.foreground}>
                    {g === 'female' ? 'Female' : 'Male'}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Field label="City" value={draft.city} onChangeText={set('city')} autoCapitalize="words" autoComplete="postal-address-locality" />
        <Field label="State / Province" value={draft.state} onChangeText={set('state')} autoCapitalize="words" autoComplete="postal-address-region" />
        <Field label="Country" value={draft.country} onChangeText={set('country')} autoCapitalize="words" autoComplete="postal-address-country" />
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Field({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <View style={{ gap: 6 }}>
      <Txt size={14} weight={600}>
        {label}
      </Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.placeholder}
        {...input}
        style={{ height: 50, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, fontFamily: fontFamily[400], fontSize: 15, color: colors.foreground }}
      />
    </View>
  );
}
