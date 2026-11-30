import { describe, expect, it } from 'vitest';
import {
  createMatchFormSchema,
  toLocalDateInput,
  toLocalTimeInput,
  venueCreateSchema,
} from './match';

const NOW = new Date('2026-12-01T12:00:00');
const schema = createMatchFormSchema(() => NOW);

const valid = {
  title: 'Pelada de quinta',
  description: '',
  rules: '',
  modality: 'society',
  venue_id: '8e4e96b5-4aec-444a-b8ab-ec5562c7e7ad',
  date: '2026-12-03',
  start_time: '19:00',
  end_time: '20:30',
  capacity: '14',
  skill_level: '',
  price: '',
  visibility: 'public',
  team_formation_method: 'draw',
};

describe('matchFormSchema', () => {
  it('converte data e horários locais em ISO e campos vazios em null', () => {
    const parsed = schema.parse(valid);
    expect(parsed.starts_at).toBe(new Date('2026-12-03T19:00:00').toISOString());
    expect(parsed.ends_at).toBe(new Date('2026-12-03T20:30:00').toISOString());
    expect(parsed.capacity).toBe(14);
    expect(parsed.description).toBeNull();
    expect(parsed.skill_level).toBeNull();
    expect(parsed.price_cents).toBeNull();
  });

  it('considera virada de dia quando o término é menor que o início', () => {
    const parsed = schema.parse({ ...valid, start_time: '23:00', end_time: '00:30' });
    expect(parsed.ends_at).toBe(new Date('2026-12-04T00:30:00').toISOString());
  });

  it('rejeita partida no passado', () => {
    const result = schema.safeParse({ ...valid, date: '2026-12-01', start_time: '11:00' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['start_time']);
  });

  it('rejeita vagas fora do limite', () => {
    expect(schema.safeParse({ ...valid, capacity: '1' }).success).toBe(false);
    expect(schema.safeParse({ ...valid, capacity: '61' }).success).toBe(false);
    expect(schema.safeParse({ ...valid, capacity: '10.5' }).success).toBe(false);
  });

  it('converte o valor em centavos e rejeita formato inválido', () => {
    expect(schema.parse({ ...valid, price: '15,50' }).price_cents).toBe(1550);
    expect(schema.parse({ ...valid, price: 'R$ 20' }).price_cents).toBe(2000);
    expect(schema.parse({ ...valid, price: '0' }).price_cents).toBeNull();
    expect(schema.safeParse({ ...valid, price: 'abc' }).success).toBe(false);
    expect(schema.safeParse({ ...valid, price: '1000,01' }).success).toBe(false);
  });
});

describe('conversão de datas para inputs', () => {
  it('ida e volta preserva data e hora locais', () => {
    const iso = new Date('2026-12-03T19:05:00').toISOString();
    expect(toLocalDateInput(iso)).toBe('2026-12-03');
    expect(toLocalTimeInput(iso)).toBe('19:05');
  });
});

describe('venueCreateSchema', () => {
  const venue = {
    name: 'Arena Norte',
    address: 'Av. Jatuarana, 1000',
    neighborhood: '',
    description: '',
    city_id: '8e4e96b5-4aec-444a-b8ab-ec5562c7e7ad',
    venue_type: 'society',
    latitude: -8.76,
    longitude: -63.9,
  };

  it('aceita local válido', () => {
    const parsed = venueCreateSchema.parse(venue);
    expect(parsed.neighborhood).toBeNull();
  });

  it('exige ponto no mapa', () => {
    const result = venueCreateSchema.safeParse({ ...venue, latitude: undefined });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('Marque o local no mapa.');
  });
});
