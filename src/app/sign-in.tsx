import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { PrimaryButton, useBottomPad, useTopPad } from '@/components/ui';
import { useApp } from '@/data/store';
import { googleAvailable, pickGoogleAccount } from '@/lib/google';
import { links, openSite } from '@/lib/links';
import { colors, fontFamily } from '@/theme';

const GOOGLE_G = `<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h6a5.1 5.1 0 0 1-2.2 3.4v2.8h3.6c2.1-1.9 3.2-4.8 3.2-8.2z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.4-2.7l-3.6-2.8c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2v2.9A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.7 14a6.6 6.6 0 0 1 0-4.2V7H2a11 11 0 0 0 0 9.9z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.3 1.7l3.2-3.2A11 11 0 0 0 2 7l3.7 2.9C6.6 7.3 9.1 5.4 12 5.4z"/></svg>`;

const input = {
  height: 48,
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: 12,
  paddingHorizontal: 14,
  fontFamily: fontFamily[400],
  fontSize: 15,
  color: colors.foreground,
  backgroundColor: colors.white,
} as const;

/** Design "01 Sign in". */
export default function SignIn() {
  const { signIn, signInGoogle } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    if (!email.trim() || !password) return setError('Enter your email address and password.');
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  const [googleBusy, setGoogleBusy] = useState(false);
  const continueWithGoogle = async () => {
    if (busy || googleBusy) return;
    setGoogleBusy(true);
    setError(null);
    try {
      const idToken = await pickGoogleAccount();
      // She closed Google's account picker: nothing to do.
      if (idToken) await signInGoogle(idToken);
      else setGoogleBusy(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      setGoogleBusy(false);
    }
  };
  const paddingTop = useTopPad(64);
  const paddingBottom = useBottomPad(36);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.white }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop, paddingHorizontal: 24, paddingBottom }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: 12 }}>
          <Image source={require('@/assets/images/logo-full.jpeg')} style={{ width: 132, height: 124 }} contentFit="contain" accessibilityLabel="Women Skills Hub logo" />
          <Txt size={28} weight={700} lh={1.15} ls={-0.01} align="center" style={{ marginTop: 4 }} accessibilityRole="header">
            Welcome back
          </Txt>
          <Txt size={15} lh={1.45} color={colors.muted} align="center" style={{ maxWidth: 300 }}>
            Sign in with your Women Skills Hub account to continue your courses, online or offline.
          </Txt>
        </View>

        <View style={{ gap: 16, marginTop: 32 }}>
          <View style={{ gap: 6 }}>
            <Txt size={14} weight={500}>
              Email address
            </Txt>
            <TextInput
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                setError(null);
              }}
              placeholder="you@example.com"
              placeholderTextColor={colors.placeholder}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              accessibilityLabel="Email address"
              style={input}
            />
          </View>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Txt size={14} weight={500}>
                Password
              </Txt>
              <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/forgot-password', params: { email: email.trim() } })} hitSlop={8}>
                <Txt size={13} weight={500} color={colors.primary}>
                  Forgot password?
                </Txt>
              </Pressable>
            </View>
            <View style={{ justifyContent: 'center' }}>
              <TextInput
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setError(null);
                }}
                onSubmitEditing={submit}
                returnKeyType="go"
                placeholder="Enter your password"
                placeholderTextColor={colors.placeholder}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="password"
                textContentType="password"
                accessibilityLabel="Password"
                style={[input, { paddingRight: 48 }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                onPress={() => setShowPassword((v) => !v)}
                style={{ position: 'absolute', right: 2, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={showPassword ? 'eyeOff' : 'eye'} size={20} color={colors.muted} />
              </Pressable>
            </View>
          </View>
          {error ? (
            <Txt size={14} lh={1.45} color={colors.danger} accessibilityRole="alert" accessibilityLiveRegion="polite">
              {error}
            </Txt>
          ) : null}
          <PrimaryButton label={busy ? 'Signing in…' : 'Sign in'} onPress={submit} disabled={busy || googleBusy} style={{ marginTop: 4 }} />
        </View>

        {/* Only in a build that has Google sign-in set up: no button that can't work. */}
        {googleAvailable ? (
        <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 22 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
          <Txt size={13} color={colors.muted}>
            or
          </Txt>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy || googleBusy, busy: googleBusy }}
          onPress={continueWithGoogle}
          disabled={busy || googleBusy}
          style={({ pressed }) => ({
            height: 52,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: pressed ? colors.chip : colors.white,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
          })}>
          <SvgXml xml={GOOGLE_G} width={18} height={18} />
          <Txt size={15} weight={500}>
            {googleBusy ? 'Signing in with Google…' : 'Continue with Google'}
          </Txt>
        </Pressable>
        </>
        ) : null}

        <View style={{ flex: 1, minHeight: 24 }} />
        <Txt size={14} lh={1.5} color={colors.muted} align="center">
          Trouble signing in?
        </Txt>
        <Pressable accessibilityRole="link" onPress={() => openSite(links.contact)} style={{ alignSelf: 'center' }}>
          <Txt size={14} lh={1.5} weight={600} color={colors.primary}>
            Contact support
          </Txt>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
