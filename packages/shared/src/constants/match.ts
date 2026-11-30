/** Modalidades iniciais. */
export const MATCH_MODALITIES = ['society', 'futsal', 'field', 'beach'] as const;
export type MatchModality = (typeof MATCH_MODALITIES)[number];

export const MATCH_MODALITY_LABELS: Record<MatchModality, string> = {
  society: 'Society',
  futsal: 'Futsal',
  field: 'Campo',
  beach: 'Areia',
};

/** Estados de inscrição em partidas. */
export const REGISTRATION_STATUSES = [
  'confirmed',
  'waitlisted',
  'cancelled',
  'checked_in',
  'no_show',
] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

/** Tipos de evento da súmula. */
export const MATCH_EVENT_TYPES = [
  'goal',
  'assist',
  'own_goal',
  'nutmeg',
  'nutmeg_suffered',
  'save',
] as const;
export type MatchEventType = (typeof MATCH_EVENT_TYPES)[number];

/** Visibilidade da partida. Privadas só abrem pelo link de convite. */
export const MATCH_VISIBILITIES = ['public', 'private'] as const;
export type MatchVisibility = (typeof MATCH_VISIBILITIES)[number];

export const MATCH_VISIBILITY_LABELS: Record<MatchVisibility, string> = {
  public: 'Pública',
  private: 'Privada (só com link)',
};

export const MATCH_STATUSES = ['scheduled', 'cancelled', 'finished'] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  scheduled: 'Agendada',
  cancelled: 'Cancelada',
  finished: 'Encerrada',
};

/** Como os times serão montados (a execução chega na Etapa 3). */
export const TEAM_FORMATION_METHODS = ['draw', 'arrival_order', 'manual'] as const;
export type TeamFormationMethod = (typeof TEAM_FORMATION_METHODS)[number];

export const TEAM_FORMATION_METHOD_LABELS: Record<TeamFormationMethod, string> = {
  draw: 'Sorteio',
  arrival_order: 'Ordem de chegada',
  manual: 'Definido pelo organizador',
};

/** Limites espelhados das constraints do banco (migration venues_matches). */
export const MATCH_LIMITS = {
  minCapacity: 2,
  maxCapacity: 60,
  maxDurationHours: 12,
  maxPriceCents: 100_000,
} as const;

/** Raios de busca oferecidos na descoberta (km). */
export const SEARCH_RADII_KM = [5, 10, 25, 50, 100] as const;
