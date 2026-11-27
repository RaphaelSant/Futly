import { z } from 'zod';

export const emailSchema = z
  .string({ error: 'Informe o e-mail.' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'E-mail inválido.' }));

export const passwordSchema = z
  .string({ error: 'Informe a senha.' })
  .min(8, { error: 'A senha deve ter pelo menos 8 caracteres.' })
  .max(72, { error: 'A senha deve ter no máximo 72 caracteres.' });

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: 'Informe a senha.' }),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const signUpSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, { error: 'Informe pelo menos 2 caracteres.' })
      .max(60, { error: 'Máximo de 60 caracteres.' }),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z
      .boolean()
      .refine((accepted) => accepted, { error: 'É necessário aceitar os termos de uso.' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: 'As senhas não conferem.',
    path: ['confirmPassword'],
  });
export type SignUpInput = z.input<typeof signUpSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: 'As senhas não conferem.',
    path: ['confirmPassword'],
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
