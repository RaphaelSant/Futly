import { z } from 'zod';
import {
  MATCH_LIMITS,
  MATCH_MODALITIES,
  MATCH_VISIBILITIES,
  TEAM_FORMATION_METHODS,
} from '../constants/match';
import { SKILL_LEVELS } from '../constants/profile';
import { parsePriceToCents } from '../rules/money';

/** Converte string vazia/undefined em null (campos opcionais de formulário). */
function optionalText(max: number) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : (value ?? null)),
    z
      .string()
      .trim()
      .max(max, { error: `Máximo de ${max} caracteres.` })
      .nullable(),
  );
}

// ---------------------------------------------------------------------------
// Local
// ---------------------------------------------------------------------------
export const venueCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: 'Informe pelo menos 2 caracteres.' })
    .max(80, { error: 'Máximo de 80 caracteres.' }),
  address: z
    .string()
    .trim()
    .min(3, { error: 'Informe o endereço.' })
    .max(160, { error: 'Máximo de 160 caracteres.' }),
  neighborhood: optionalText(80),
  description: optionalText(500),
  city_id: z.uuid({ error: 'Escolha a cidade.' }),
  venue_type: z.enum(MATCH_MODALITIES, { error: 'Escolha o tipo de campo.' }),
  latitude: z
    .number({ error: 'Marque o local no mapa.' })
    .min(-90, { error: 'Latitude inválida.' })
    .max(90, { error: 'Latitude inválida.' }),
  longitude: z
    .number({ error: 'Marque o local no mapa.' })
    .min(-180, { error: 'Longitude inválida.' })
    .max(180, { error: 'Longitude inválida.' }),
});
export type VenueCreateInput = z.input<typeof venueCreateSchema>;
export type VenueCreate = z.output<typeof venueCreateSchema>;

// ---------------------------------------------------------------------------
// Partida
// ---------------------------------------------------------------------------
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "2026-12-05" + "19:30" no fuso do dispositivo → Date. */
export function combineLocalDateTime(date: string, time: string): Date {
  return new Date(`${date}T${time}:00`);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** ISO → "YYYY-MM-DD" no fuso do dispositivo (para <input type="date">). */
export function toLocalDateInput(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** ISO → "HH:mm" no fuso do dispositivo (para <input type="time">). */
export function toLocalTimeInput(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Formulário de criação/edição. Data e horários chegam como texto local; a saída
 * já vem no formato das colunas de `matches` (timestamps ISO e preço em centavos).
 * Se o término for menor que o início, considera que a partida vira o dia.
 */
export function createMatchFormSchema(now: () => Date = () => new Date()) {
  return z
    .object({
      title: z
        .string()
        .trim()
        .min(3, { error: 'Informe pelo menos 3 caracteres.' })
        .max(80, { error: 'Máximo de 80 caracteres.' }),
      description: optionalText(1000),
      rules: optionalText(1000),
      modality: z.enum(MATCH_MODALITIES, { error: 'Escolha a modalidade.' }),
      venue_id: z.uuid({ error: 'Escolha o local.' }),
      date: z.string().regex(DATE_REGEX, { error: 'Informe a data.' }),
      start_time: z.string().regex(TIME_REGEX, { error: 'Informe o horário de início.' }),
      end_time: z.string().regex(TIME_REGEX, { error: 'Informe o horário de término.' }),
      capacity: z.coerce
        .number({ error: 'Informe o número de vagas.' })
        .int({ error: 'Use um número inteiro.' })
        .min(MATCH_LIMITS.minCapacity, { error: `Mínimo de ${MATCH_LIMITS.minCapacity} vagas.` })
        .max(MATCH_LIMITS.maxCapacity, { error: `Máximo de ${MATCH_LIMITS.maxCapacity} vagas.` }),
      skill_level: z.preprocess(
        (value) => (value === '' || value === undefined ? null : value),
        z.enum(SKILL_LEVELS).nullable(),
      ),
      price: z.string().optional(),
      visibility: z.enum(MATCH_VISIBILITIES),
      team_formation_method: z.enum(TEAM_FORMATION_METHODS),
    })
    .transform((form, ctx) => {
      const startsAt = combineLocalDateTime(form.date, form.start_time);
      const endsAt = combineLocalDateTime(form.date, form.end_time);
      if (endsAt <= startsAt) endsAt.setDate(endsAt.getDate() + 1);

      if (Number.isNaN(startsAt.getTime())) {
        ctx.addIssue({ code: 'custom', message: 'Data inválida.', path: ['date'] });
        return z.NEVER;
      }
      if (startsAt <= now()) {
        ctx.addIssue({
          code: 'custom',
          message: 'A partida precisa começar no futuro.',
          path: ['start_time'],
        });
        return z.NEVER;
      }
      const hours = (endsAt.getTime() - startsAt.getTime()) / 3_600_000;
      if (hours > MATCH_LIMITS.maxDurationHours) {
        ctx.addIssue({
          code: 'custom',
          message: `A partida pode durar até ${MATCH_LIMITS.maxDurationHours} horas.`,
          path: ['end_time'],
        });
        return z.NEVER;
      }

      const priceCents = parsePriceToCents(form.price ?? '');
      if (
        priceCents !== null &&
        (Number.isNaN(priceCents) || priceCents > MATCH_LIMITS.maxPriceCents)
      ) {
        ctx.addIssue({
          code: 'custom',
          message: 'Valor inválido. Use, por exemplo, 15 ou 15,50 (até R$ 1.000).',
          path: ['price'],
        });
        return z.NEVER;
      }

      return {
        title: form.title,
        description: form.description,
        rules: form.rules,
        modality: form.modality,
        venue_id: form.venue_id,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        capacity: form.capacity,
        skill_level: form.skill_level,
        price_cents: priceCents === 0 ? null : priceCents,
        visibility: form.visibility,
        team_formation_method: form.team_formation_method,
      };
    });
}

export const matchFormSchema = createMatchFormSchema();
export type MatchFormInput = z.input<typeof matchFormSchema>;
export type MatchWrite = z.output<typeof matchFormSchema>;
