/** Traduz erros do Supabase Auth para mensagens em português. */
export function authErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : undefined;
  const message = error instanceof Error ? error.message : '';

  switch (code) {
    case 'invalid_credentials':
      return 'E-mail ou senha incorretos.';
    case 'email_not_confirmed':
      return 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.';
    case 'user_already_exists':
    case 'email_exists':
      return 'Já existe uma conta com este e-mail.';
    case 'weak_password':
      return 'Senha fraca. Use pelo menos 8 caracteres.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
    case 'same_password':
      return 'A nova senha deve ser diferente da atual.';
    default:
      break;
  }
  if (/fetch|network/i.test(message)) {
    return 'Sem conexão com o servidor. Verifique sua internet.';
  }
  return 'Não foi possível concluir. Tente novamente.';
}
