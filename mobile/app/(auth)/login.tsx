import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { getApiErrorMessage } from '../../src/api';
import { useAuth } from '../../src/state';
import { colors, fonts, radii, spacing, type } from '../../src/theme';
import {
  ErrorBanner,
  PrimaryButton,
  Screen,
  TextField
} from '../../src/ui/base';

function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={shown ? 'Hide password' : 'Show password'}
      hitSlop={8}
      style={styles.toggle}
    >
      <Text style={styles.toggleText}>{shown ? 'Hide' : 'Show'}</Text>
    </Pressable>
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const nextEmailError = !email.trim()
      ? 'Email is required.'
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ? 'Enter a valid email address.'
      : undefined;
    const nextPasswordError = !password ? 'Password is required.' : undefined;
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setFormError(null);
    if (nextEmailError || nextPasswordError) return;

    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Unable to sign in. Check your credentials and try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen contentContainerStyle={styles.content} testID="login-screen">
      <View style={styles.brandRow}>
        <View style={styles.brandMark}>
          <Text style={styles.brandMarkText}>IX</Text>
        </View>
        <Text style={styles.brandLabel}>INDUSXR FIELD</Text>
      </View>

      <View style={styles.hero}>
        <Text style={styles.eyebrow}>FIELD MAINTENANCE</Text>
        <Text style={styles.title}>
          Sign in to the <Text style={styles.titleAccent}>plant floor</Text>
        </Text>
        <Text style={styles.subtitle}>
          Live machine telemetry, QR lookup, and safety-gated procedures in one field companion.
        </Text>
      </View>

      {formError ? <ErrorBanner message={formError} /> : null}

      <View style={styles.form}>
        <TextField
          label="Email"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (emailError) setEmailError(undefined);
          }}
          placeholder="technician@plant.example"
          keyboardType="email-address"
          autoCapitalize="none"
          error={emailError}
          testID="login-email"
          returnKeyType="next"
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            if (passwordError) setPasswordError(undefined);
          }}
          placeholder="Enter your password"
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          error={passwordError}
          testID="login-password"
          returnKeyType="done"
          onSubmitEditing={() => {
            void handleSubmit();
          }}
          rightAccessory={
            <PasswordToggle shown={showPassword} onToggle={() => setShowPassword((prev) => !prev)} />
          }
        />
        <PrimaryButton
          title="Sign in"
          onPress={() => {
            void handleSubmit();
          }}
          loading={submitting}
          testID="login-submit"
          style={styles.submit}
        />
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerCopy}>New technician on the team?</Text>
        <Pressable
          onPress={() => router.push('/register')}
          accessibilityRole="button"
          accessibilityLabel="Create an account"
          style={styles.footerLink}
          testID="go-register"
        >
          <Text style={styles.footerLinkText}>Create an account</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.xl,
    gap: spacing.xl
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  brandMarkText: {
    fontFamily: fonts.extrabold,
    fontSize: 16,
    color: colors.white
  },
  brandLabel: {
    ...type.label,
    color: colors.ink,
    letterSpacing: 1.6
  },
  hero: {
    gap: spacing.sm
  },
  eyebrow: {
    ...type.label,
    color: colors.accentInk
  },
  title: {
    ...type.display,
    fontSize: 36,
    lineHeight: 42
  },
  titleAccent: {
    fontFamily: fonts.serifItalic,
    color: colors.accent
  },
  subtitle: {
    ...type.body,
    color: colors.muted,
    maxWidth: 420
  },
  form: {
    gap: spacing.lg
  },
  submit: {
    marginTop: spacing.xs
  },
  toggle: {
    minHeight: 44,
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center'
  },
  toggleText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.accentInk
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm
  },
  footerCopy: {
    ...type.bodySoft,
    color: colors.muted
  },
  footerLink: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs
  },
  footerLinkText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.accentInk
  }
});
