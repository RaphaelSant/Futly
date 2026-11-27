import { signInSchema, type SignInInput } from '@futly/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';
import { Alert, Button, Field, Input } from '../../components/ui';
import { authErrorMessage } from '../../lib/authErrors';
import { supabase } from '../../lib/supabase';

export function SignInPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput>({ resolver: zodResolver(signInSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) {
      setFormError(authErrorMessage(error));
      return;
    }
    navigate(from, { replace: true });
  });

  return (
    <div>
      <h1 className="font-display text-3xl font-black">Entrar</h1>
      <p className="mt-2 text-sm text-text-secondary">Bem-vindo de volta. Bora pro jogo?</p>

      <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-5">
        {formError && <Alert tone="error">{formError}</Alert>}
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
        <Field label="Senha" error={errors.password?.message}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              type="password"
              autoComplete="current-password"
              aria-describedby={describedBy}
              aria-invalid={invalid}
              {...register('password')}
            />
          )}
        </Field>
        <div className="-mt-2 text-right">
          <Link to="/esqueci-senha" className="text-sm font-semibold text-primary hover:underline">
            Esqueci minha senha
          </Link>
        </div>
        <Button type="submit" fullWidth isLoading={isSubmitting}>
          Entrar
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-text-secondary">
        Ainda não tem conta?{' '}
        <Link to="/cadastro" className="font-semibold text-primary hover:underline">
          Criar conta grátis
        </Link>
      </p>
    </div>
  );
}
