/** Erro de domínio com mensagem pronta para o usuário. */
export class FutlyDataError extends Error {
  readonly code: string | undefined;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'FutlyDataError';
    this.code = code;
  }
}

export interface PostgrestLikeError {
  message: string;
  code?: string;
}

/** Mensagens das exceções `FUTLY:*` levantadas pelos triggers do banco. */
const DOMAIN_MESSAGES: Record<string, string> = {
  match_in_past: 'A partida precisa começar no futuro.',
  match_not_editable: 'Esta partida foi cancelada ou encerrada e não pode mais ser alterada.',
  match_invalid_status: 'Mudança de status não permitida.',
  match_organizer_immutable: 'O organizador da partida não pode ser alterado.',
};

export function toDataError(
  error: PostgrestLikeError,
  overrides: Partial<Record<string, string>> = {},
): FutlyDataError {
  const domainKey = /FUTLY:([a-z_]+)/.exec(error.message)?.[1];
  if (domainKey && DOMAIN_MESSAGES[domainKey]) {
    return new FutlyDataError(DOMAIN_MESSAGES[domainKey], error.code);
  }
  const override = error.code ? overrides[error.code] : undefined;
  if (override) return new FutlyDataError(override, error.code);
  if (error.code === '23514') {
    return new FutlyDataError('Algum dado está em formato inválido.', error.code);
  }
  if (error.code === '42501') {
    return new FutlyDataError('Você não tem permissão para esta ação.', error.code);
  }
  return new FutlyDataError('Não foi possível concluir a operação. Tente novamente.', error.code);
}
