import { resetPasswordSchema, type ResetPasswordInput } from '@futly/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { Alert, Button, Field, FullPageSpinner, Input } from '../../components/ui';
import { authErrorMessage } from '../../lib/authErrors';
import { supabase } from '../../lib/supabase';
import { useAuth } from './authContext';

export function ResetPasswordPage() {
  const { user, isLoading, clearPasswordRecovery } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({ resolver: zodResolver(resetPasswordSchema) });

  if (isLoading) return <FullPageSpinner />;

  if (!user) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="font-display text-3xl font-black">Link inválido</h1>
        <Alert tone="error">
          O link de recuperação expirou ou já foi usado. Solicite um novo para continuar.
        </Alert>
        <Link
          to="/esqueci-senha"
          className="text-center text-sm font-semibold text-primary hover:underline"
        >
          Solicitar novo link
        </Link>
      </div>
    );
  }

  const onSubmit = handleSubmit(async ({ password }) => {
    setFormError(null);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setFormError(authErrorMessage(error));
      return;
    }
    clearPasswordRecovery();
    navigate('/', { replace: true });
  });

  return (
    <div>
      <h1 className="font-display text-3xl font-black">Nova senha</h1>
      <p className="mt-2 text-sm text-text-secondary">Escolha uma nova senha para sua conta.</p>
      <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-5">
        {formError && <Alert tone="error">{formError}</Alert>}
        <Field label="Nova senha" hint="Mínimo de 8 caracteres." error={errors.password?.message}>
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
        <Field label="Confirme a nova senha" error={errors.confirmPassword?.message}>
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
        <Button type="submit" fullWidth isLoading={isSubmitting}>
          Salvar nova senha
        </Button>
      </form>
    </div>
  );
}
