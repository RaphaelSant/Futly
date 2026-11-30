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
  auth_required: 'Entre na sua conta para continuar.',
  match_not_found: 'Partida não encontrada.',
  match_not_open: 'Esta partida foi cancelada ou encerrada.',
  registration_closed: 'As inscrições fecharam: a partida já começou.',
  leave_closed: 'A partida já começou; não é mais possível desistir.',
  not_registered: 'Você não está inscrito nesta partida.',
  invite_required: 'Partida privada: use o link de convite do organizador para entrar.',
  capacity_below_confirmed:
    'Há mais jogadores confirmados do que essas vagas. Aumente o número ou aguarde desistências.',
  not_organizer: 'Só o organizador pode fazer isso.',
  not_eligible: 'Este jogador não está confirmado na partida.',
  invalid_presence: 'Situação de presença inválida.',
  invalid_team_count: 'Escolha de 2 a 8 times.',
  not_enough_players: 'Não há jogadores suficientes para essa quantidade de times.',
  team_not_found: 'Time não encontrado.',
  match_not_started: 'A súmula abre no horário de início da partida.',
  match_finished: 'Partida encerrada. Reabra para corrigir a súmula.',
  match_not_finished: 'A partida ainda não foi encerrada.',
  event_not_found: 'Lance não encontrado ou já anulado.',
  reason_required: 'Informe o motivo (pelo menos 3 caracteres).',
  score_required: 'Informe o placar dos dois times.',
  invalid_score: 'Placar inválido (0 a 99).',
  result_needs_two_teams: 'O placar só vale com exatamente 2 times montados.',
  profile_private: 'Este perfil é privado.',
  invalid_metric: 'Ranking inválido.',
  match_limit_reached:
    'Você atingiu o limite de partidas do plano Gratuito neste mês. Assine o PRO para criar mais.',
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
