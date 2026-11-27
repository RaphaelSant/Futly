/** Posições preferidas de um jogador. */
export const PLAYER_POSITIONS = ['goalkeeper', 'defender', 'midfielder', 'forward', 'any'] as const;
export type PlayerPosition = (typeof PLAYER_POSITIONS)[number];

export const PLAYER_POSITION_LABELS: Record<PlayerPosition, string> = {
  goalkeeper: 'Goleiro',
  defender: 'Defensor',
  midfielder: 'Meio-campo',
  forward: 'Atacante',
  any: 'Qualquer posição',
};

export const DOMINANT_FEET = ['right', 'left', 'both'] as const;
export type DominantFoot = (typeof DOMINANT_FEET)[number];

export const DOMINANT_FOOT_LABELS: Record<DominantFoot, string> = {
  right: 'Direito',
  left: 'Esquerdo',
  both: 'Ambos',
};

/** Nível técnico autodeclarado. */
export const SKILL_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type SkillLevel = (typeof SKILL_LEVELS)[number];

export const SKILL_LEVEL_LABELS: Record<SkillLevel, string> = {
  beginner: 'Iniciante',
  intermediate: 'Intermediário',
  advanced: 'Avançado',
};

/** Quem pode ver o perfil do jogador. */
export const PROFILE_VISIBILITIES = ['public', 'authenticated', 'private'] as const;
export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

export const PROFILE_VISIBILITY_LABELS: Record<ProfileVisibility, string> = {
  public: 'Público',
  authenticated: 'Somente usuários logados',
  private: 'Privado (só eu)',
};

/**
 * Papéis administrativos da plataforma. Todo usuário é jogador e qualquer jogador
 * pode organizar partidas; estes papéis extras só são concedidos no banco.
 */
export const PLATFORM_ROLES = ['admin', 'moderator'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];
