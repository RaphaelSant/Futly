import { forgotPasswordSchema, type ForgotPasswordInput } from '@futly/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { Alert, Button, Field, Input } from '../../components/ui';
import { authErrorMessage } from '../../lib/authErrors';
import { supabase } from '../../lib/supabase';

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = handleSubmit(async ({ email }) => {
    setFormError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/redefinir-senha`,
    });
    // Mensagem neutra: não revela se o e-mail existe.
    if (error && error.code !== 'user_not_found') {
      setFormError(authErrorMessage(error));
      return;
    }
    setSent(true);
  });

  return (
    <div>
      <h1 className="font-display text-3xl font-black">Recuperar senha</h1>
      <p className="mt-2 text-sm text-text-secondary">
        Informe seu e-mail e enviaremos um link para criar uma nova senha.
      </p>

      {sent ? (
        <div className="mt-8">
          <Alert tone="success">
            Se houver uma conta com este e-mail, você receberá o link em instantes.
          </Alert>
        </div>
      ) : (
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
          <Button type="submit" fullWidth isLoading={isSubmitting}>
            Enviar link
          </Button>
        </form>
      )}

      <p className="mt-8 text-center text-sm">
        <Link to="/entrar" className="font-semibold text-primary hover:underline">
          Voltar para o login
        </Link>
      </p>
    </div>
  );
}
