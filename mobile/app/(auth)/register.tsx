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

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [badgeId, setBadgeId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const clearFieldError = (field: string) => {
    setErrors((previous) => (previous[field] ? { ...previous, [field]: undefined } : previous));
  };

  const handleSubmit = async () => {
    const nextErrors: Record<string, string | undefined> = {};
    if (!name.trim()) nextErrors.name = 'Name is required.';
    if (!badgeId.trim()) nextErrors.badgeId = 'Badge ID is required.';
    if (!email.trim()) nextErrors.email = 'Email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!password) nextErrors.password = 'Password is required.';
    else if (password.length < 6) nextErrors.password = 'Use at least 6 characters.';

    setErrors(nextErrors);
    setFormError(null);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        badgeId: badgeId.trim()
      });
    } catch (error) {
      setFormError(
        getApiErrorMessage(error, 'Unable to create the account. Check the details and try again.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen contentContainerStyle={styles.content} testID="register-screen">
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Back to sign in"
        style={styles.back}
      >
        <Text style={styles.backText}>{'\u2190'} Back to sign in</Text>
      </Pressable>

      <View style={styles.hero}>
        <Text style={styles.eyebrow}>TECHNICIAN ACCOUNT</Text>
        <Text style={styles.title}>
          Create your <Text style={styles.titleAccent}>field account</Text>
        </Text>
        <Text style={styles.subtitle}>
          Registration always creates a technician account. Admin access is provisioned by the
          plant administrator.
        </Text>
      </View>

      {formError ? <ErrorBanner message={formError} /> : null}

      <View style={styles.form}>
        <TextField
          label="Full name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            clearFieldError('name');
          }}
          placeholder="Asha Patel"
          autoCapitalize="words"
          autoCorrect={false}
          error={errors.name}
          testID="register-name"
        />
        <TextField
          label="Badge ID"
          value={badgeId}
          onChangeText={(value) => {
            setBadgeId(value);
            clearFieldError('badgeId');
          }}
          placeholder="TECH-104"
          autoCapitalize="characters"
          autoCorrect={false}
          error={errors.badgeId}
          testID="register-badge"
        />
        <TextField
          label="Email"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            clearFieldError('email');
          }}
          placeholder="technician@plant.example"
          keyboardType="email-address"
          autoCapitalize="none"
          error={errors.email}
          testID="register-email"
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            clearFieldError('password');
          }}
          placeholder="At least 6 characters"
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          error={errors.password}
          testID="register-password"
          returnKeyType="done"
          onSubmitEditing={() => {
            void handleSubmit();
          }}
          rightAccessory={
            <PasswordToggle shown={showPassword} onToggle={() => setShowPassword((prev) => !prev)} />
          }
        />
        <Text style={styles.note}>
          No role picker is shown here by design. Technician badge IDs are used for maintenance
          session ownership and audit history.
        </Text>
        <PrimaryButton
          title="Create technician account"
          onPress={() => {
            void handleSubmit();
          }}
          loading={submitting}
          testID="register-submit"
          style={styles.submit}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.lg,
    gap: spacing.xl
  },
  back: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center'
  },
  backText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.accentInk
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
    fontSize: 32,
    lineHeight: 38
  },
  titleAccent: {
    fontFamily: fonts.serifItalic,
    color: colors.accent
  },
  subtitle: {
    ...type.body,
    color: colors.muted,
    maxWidth: 440
  },
  form: {
    gap: spacing.lg
  },
  note: {
    ...type.muted,
    color: colors.muted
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
  }
});
