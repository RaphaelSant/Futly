import { signInSchema, type SignInInput } from '@futly/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Alert, Button, Field, Logo } from '@/components/ui';
import { authErrorMessage } from '@/lib/authErrors';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/colors';

export default function SignInScreen() {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  // Após o login, o guard do layout raiz redireciona para (app).
  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) setFormError(authErrorMessage(error));
  });

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Logo />
          <Text style={styles.title}>Entrar</Text>
          {formError ? <Alert tone="error">{formError}</Alert> : null}
          <Controller
            control={control}
            name="email"
            render={({ field }) => (
              <Field
                label="E-mail"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.email?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="password"
            render={({ field }) => (
              <Field
                label="Senha"
                secureTextEntry
                autoComplete="current-password"
                textContentType="password"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.password?.message}
              />
            )}
          />
          <Button title="Entrar" onPress={() => void onSubmit()} isLoading={isSubmitting} />
          <Text style={styles.footer}>
            Ainda não tem conta?{' '}
            <Link href="/sign-up" style={styles.link}>
              Criar conta grátis
            </Link>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 18 },
  title: { color: colors.textPrimary, fontSize: 30, fontWeight: '900' },
  footer: { color: colors.textSecondary, textAlign: 'center', marginTop: 12 },
  link: { color: colors.primary, fontWeight: '700' },
});
