import { z } from 'zod';
import {
  DOMINANT_FEET,
  PLAYER_POSITIONS,
  PROFILE_VISIBILITIES,
  SKILL_LEVELS,
} from '../constants/profile';

/** Mesma regra aplicada pela constraint `profiles_username_format` no banco. */
export const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(USERNAME_REGEX, {
    error: 'Use de 3 a 30 caracteres: letras minúsculas, números ou _.',
  });

/** Converte string vazia/undefined em null (campos opcionais de formulário). */
function optionalField<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => (value === '' || value === undefined ? null : value),
    schema.nullable(),
  );
}

/** Campos do perfil que o próprio usuário pode editar. */
export const profileUpdateSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(2, { error: 'Informe pelo menos 2 caracteres.' })
    .max(60, { error: 'Máximo de 60 caracteres.' }),
  username: usernameSchema,
  city_id: optionalField(z.uuid({ error: 'Cidade inválida.' })),
  neighborhood: optionalField(z.string().trim().max(80, { error: 'Máximo de 80 caracteres.' })),
  preferred_position: optionalField(z.enum(PLAYER_POSITIONS)),
  dominant_foot: optionalField(z.enum(DOMINANT_FEET)),
  skill_level: optionalField(z.enum(SKILL_LEVELS)),
  bio: optionalField(z.string().trim().max(280, { error: 'Máximo de 280 caracteres.' })),
  visibility: z.enum(PROFILE_VISIBILITIES),
});
export type ProfileUpdateInput = z.input<typeof profileUpdateSchema>;
export type ProfileUpdate = z.output<typeof profileUpdateSchema>;
