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
