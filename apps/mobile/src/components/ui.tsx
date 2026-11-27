import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { colors } from '@/theme/colors';

export function Logo() {
  return (
    <View style={styles.logo}>
      <Text style={styles.logoText}>
        FUT<Text style={{ color: colors.primary }}>LY</Text>
      </Text>
      <Text style={styles.tagline}>BY TECHSOLV</Text>
    </View>
  );
}

interface ButtonProps {
  title: string;
  onPress: () => void;
  isLoading?: boolean;
  variant?: 'primary' | 'secondary';
}

export function Button({ title, onPress, isLoading = false, variant = 'primary' }: ButtonProps) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isLoading, busy: isLoading }}
      disabled={isLoading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.buttonPrimary : styles.buttonSecondary,
        pressed && { opacity: 0.85 },
        isLoading && { opacity: 0.6 },
      ]}
    >
      {isLoading ? (
        <ActivityIndicator color={primary ? colors.onPrimary : colors.textPrimary} />
      ) : (
        <Text
          style={[styles.buttonText, { color: primary ? colors.onPrimary : colors.textPrimary }]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  error?: string | undefined;
}

export function Field({ label, error, style, ...props }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textSecondary}
        style={[styles.input, error ? { borderColor: colors.danger } : null, style]}
        {...props}
      />
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function Alert({ tone, children }: { tone: 'error' | 'success'; children: ReactNode }) {
  const isError = tone === 'error';
  return (
    <View
      accessibilityRole="alert"
      style={[styles.alert, { borderColor: isError ? colors.danger : colors.primary }]}
    >
      <Text style={{ color: colors.textPrimary }}>
        {isError ? '✕ ' : '✓ '}
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { alignItems: 'center', marginBottom: 32 },
  logoText: {
    color: colors.textPrimary,
    fontSize: 40,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -1,
  },
  tagline: { color: colors.textSecondary, fontSize: 10, letterSpacing: 3, marginTop: 2 },
  button: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonSecondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonText: { fontSize: 15, fontWeight: '700' },
  field: { gap: 6 },
  label: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  input: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    color: colors.textPrimary,
    paddingHorizontal: 16,
    fontSize: 15,
  },
  error: { color: colors.danger, fontSize: 12, fontWeight: '500' },
  alert: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    backgroundColor: colors.surface,
  },
});
