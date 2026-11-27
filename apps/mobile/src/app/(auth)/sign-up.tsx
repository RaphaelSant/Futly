import { signUpSchema, type SignUpInput } from '@futly/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Alert, Button, Field, Logo } from '@/components/ui';
import { authErrorMessage } from '@/lib/authErrors';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/colors';

type FormValues = SignUpInput;

export default function SignUpScreen() {
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      displayName: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: { data: { display_name: values.displayName } },
    });
    if (error) {
      setFormError(authErrorMessage(error));
      return;
    }
    // Com sessão, o guard redireciona; sem sessão, a confirmação de e-mail está ativa.
    if (!data.session) setPendingEmail(values.email);
  });

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Logo />
          <Text style={styles.title}>Criar conta</Text>
          {pendingEmail ? (
            <Alert tone="success">
              Enviamos um link de confirmação para {pendingEmail}. Abra o e-mail para ativar sua
              conta.
            </Alert>
          ) : (
            <>
              {formError ? <Alert tone="error">{formError}</Alert> : null}
              <Controller
                control={control}
                name="displayName"
                render={({ field }) => (
                  <Field
                    label="Como quer ser chamado?"
                    autoComplete="nickname"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.displayName?.message}
                  />
                )}
              />
              <Controller
                control={control}
                name="email"
                render={({ field }) => (
                  <Field
                    label="E-mail"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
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
                    label="Senha (mín. 8 caracteres)"
                    secureTextEntry
                    autoComplete="new-password"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.password?.message}
                  />
                )}
              />
              <Controller
                control={control}
                name="confirmPassword"
                render={({ field }) => (
                  <Field
                    label="Confirme a senha"
                    secureTextEntry
                    autoComplete="new-password"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.confirmPassword?.message}
                  />
                )}
              />
              <Controller
                control={control}
                name="acceptTerms"
                render={({ field }) => (
                  <View>
                    <Pressable
                      accessibilityRole="switch"
                      accessibilityState={{ checked: field.value }}
                      onPress={() => field.onChange(!field.value)}
                      style={styles.terms}
                    >
                      <Switch
                        value={field.value}
                        onValueChange={field.onChange}
                        trackColor={{ true: colors.primary, false: colors.border }}
                      />
                      <Text style={styles.termsText}>
                        Li e aceito os termos de uso e a política de privacidade.
                      </Text>
                    </Pressable>
                    {errors.acceptTerms ? (
                      <Text style={styles.error}>{errors.acceptTerms.message}</Text>
                    ) : null}
                  </View>
                )}
              />
              <Button
                title="Criar conta"
                onPress={() => void onSubmit()}
                isLoading={isSubmitting}
              />
            </>
          )}
          <Text style={styles.footer}>
            Já tem conta?{' '}
            <Link href="/sign-in" style={styles.link}>
              Entrar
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
  terms: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  termsText: { color: colors.textSecondary, flex: 1 },
  error: { color: colors.danger, fontSize: 12, marginTop: 4 },
  footer: { color: colors.textSecondary, textAlign: 'center', marginTop: 12 },
  link: { color: colors.primary, fontWeight: '700' },
});
