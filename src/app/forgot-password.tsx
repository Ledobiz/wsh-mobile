import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { BackHeader, PrimaryButton, Screen, back } from '@/components/ui';
import { useApp } from '@/data/store';
import { publicApi } from '@/lib/api';
import { colors, fontFamily } from '@/theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Forgot password, inside the app: the website emails a 6-digit code, the student types it
 * with a new password here and is signed in straight away.
 */
export default function ForgotPassword() {
  const { signIn } = useApp();
  const params = useLocalSearchParams<{ email?: string }>();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      if (!EMAIL.test(email.trim())) throw new Error('Enter the email address you sign in with.');
      await publicApi('/auth/password/forgot', { email: email.trim() });
      setStep('code');
      setCode('');
      setNote(`If ${email.trim()} has a Women Skills Hub account, we've sent it a 6-digit code. It works for 15 minutes. Check your spam folder if you can't find it.`);
    });

  const reset = () =>
    run(async () => {
      if (!/^\d{6}$/.test(code.trim())) throw new Error('Enter the 6-digit code from the email.');
      if (password.length < 8) throw new Error('Use at least 8 characters for your new password.');
      await publicApi('/auth/password/reset', { email: email.trim(), code: code.trim(), password });
      // Signing in moves the app on to Home.
      await signIn(email.trim(), password);
    });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen top={52} gap={18} bg={colors.white}>
        <BackHeader title="Reset your password" onBack={() => (step === 'code' ? setStep('email') : back('/sign-in'))} />

        {step === 'email' ? (
          <>
            <Txt size={15} lh={1.5} color={colors.muted}>
              Enter the email address you sign in with. We&apos;ll email you a code to choose a new password.
            </Txt>
            <Field
              label="Email address"
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                setError(null);
              }}
              onSubmitEditing={sendCode}
              returnKeyType="send"
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
            />
            <ErrorText error={error} />
            <PrimaryButton label={busy ? 'Sending…' : 'Send code'} onPress={sendCode} disabled={busy} />
          </>
        ) : (
          <>
            {note ? (
              <View style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 12, backgroundColor: colors.primaryLight }}>
                <Icon name="send" size={18} color={colors.primary} />
                <Txt size={14} lh={1.5} style={{ flex: 1 }}>
                  {note}
                </Txt>
              </View>
            ) : null}
            <Field
              label="6-digit code"
              value={code}
              onChangeText={(v) => {
                setCode(v.replace(/\D/g, '').slice(0, 6));
                setError(null);
              }}
              placeholder="123456"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
              style={{ letterSpacing: 6, fontSize: 20 }}
            />
            <View style={{ gap: 6 }}>
              <Txt size={14} weight={600}>
                New password
              </Txt>
              <View style={{ justifyContent: 'center' }}>
                <TextInput
                  value={password}
                  onChangeText={(v) => {
                    setPassword(v);
                    setError(null);
                  }}
                  onSubmitEditing={reset}
                  returnKeyType="go"
                  placeholder="At least 8 characters"
                  placeholderTextColor={colors.placeholder}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  accessibilityLabel="New password"
                  style={[inputStyle, { paddingRight: 48 }]}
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
            <ErrorText error={error} />
            <PrimaryButton label={busy ? 'Saving…' : 'Save password and sign in'} onPress={reset} disabled={busy} />
            <Pressable accessibilityRole="button" onPress={sendCode} disabled={busy} hitSlop={8} style={{ alignSelf: 'center' }}>
              <Txt size={14} weight={500} color={colors.primary}>
                Send a new code
              </Txt>
            </Pressable>
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const inputStyle = {
  height: 50,
  paddingHorizontal: 14,
  borderRadius: 12,
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: colors.white,
  fontFamily: fontFamily[400],
  fontSize: 15,
  color: colors.foreground,
} as const;

function Field({ label, style, ...input }: { label: string } & TextInputProps) {
  return (
    <View style={{ gap: 6 }}>
      <Txt size={14} weight={600}>
        {label}
      </Txt>
      <TextInput accessibilityLabel={label} placeholderTextColor={colors.placeholder} {...input} style={[inputStyle, style]} />
    </View>
  );
}

function ErrorText({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <Txt size={14} lh={1.45} color={colors.danger} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {error}
    </Txt>
  );
}
