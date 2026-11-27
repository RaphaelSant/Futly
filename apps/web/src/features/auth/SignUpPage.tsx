import { signUpSchema, type SignUpInput } from '@futly/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { Alert, Button, Field, Input } from '../../components/ui';
import { authErrorMessage } from '../../lib/authErrors';
import { supabase } from '../../lib/supabase';

export function SignUpPage() {
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingConfirmation, setPendingConfirmation] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpInput>({ resolver: zodResolver(signUpSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { display_name: values.displayName },
        emailRedirectTo: `${window.location.origin}/perfil`,
      },
    });
    if (error) {
      setFormError(authErrorMessage(error));
      return;
    }
    if (data.session) {
      navigate('/perfil', { replace: true, state: { welcome: true } });
    } else {
      // Confirmação de e-mail habilitada no projeto.
      setPendingConfirmation(values.email);
    }
  });

  if (pendingConfirmation) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="font-display text-3xl font-black">Confirme seu e-mail</h1>
        <Alert tone="success">
          Enviamos um link de confirmação para <strong>{pendingConfirmation}</strong>. Abra o e-mail
          para ativar sua conta.
        </Alert>
        <Link
          to="/entrar"
          className="text-center text-sm font-semibold text-primary hover:underline"
        >
          Voltar para o login
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-black">Criar conta</h1>
      <p className="mt-2 text-sm text-text-secondary">
        Grátis para encontrar partidas, confirmar presença e jogar.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-5">
        {formError && <Alert tone="error">{formError}</Alert>}
        <Field label="Como quer ser chamado?" error={errors.displayName?.message}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              autoComplete="nickname"
              aria-describedby={describedBy}
              aria-invalid={invalid}
              {...register('displayName')}
            />
          )}
        </Field>
        <Field label="E-mail" error={errors.email?.message}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              type="email"
              autoComplete="email"
              inputMode="email"
              aria-describedby={describedBy}
              aria-invalid={invalid}
              {...register('email')}
            />
          )}
        </Field>
        <Field label="Senha" hint="Mínimo de 8 caracteres." error={errors.password?.message}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              type="password"
              autoComplete="new-password"
              aria-describedby={describedBy}
              aria-invalid={invalid}
              {...register('password')}
            />
          )}
        </Field>
        <Field label="Confirme a senha" error={errors.confirmPassword?.message}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              type="password"
              autoComplete="new-password"
              aria-describedby={describedBy}
              aria-invalid={invalid}
              {...register('confirmPassword')}
            />
          )}
        </Field>
        <div className="flex flex-col gap-1.5">
          <label className="flex items-start gap-3 text-sm text-text-secondary">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-primary"
              aria-invalid={Boolean(errors.acceptTerms)}
              {...register('acceptTerms')}
            />
            <span>Li e aceito os termos de uso e a política de privacidade.</span>
          </label>
          {errors.acceptTerms && (
            <p role="alert" className="text-xs font-medium text-danger">
              {errors.acceptTerms.message}
            </p>
          )}
        </div>
        <Button type="submit" fullWidth isLoading={isSubmitting}>
          Criar conta
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-text-secondary">
        Já tem conta?{' '}
        <Link to="/entrar" className="font-semibold text-primary hover:underline">
          Entrar
        </Link>
      </p>
    </div>
  );
}
