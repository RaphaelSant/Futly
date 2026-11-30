import { describe, expect, it } from 'vitest';
import { distanceKm, formatDistance } from './geo';
import { formatPriceCents, parsePriceToCents } from './money';

describe('distanceKm', () => {
  it('é zero para o mesmo ponto', () => {
    expect(
      distanceKm({ latitude: -8.76, longitude: -63.9 }, { latitude: -8.76, longitude: -63.9 }),
    ).toBe(0);
  });

  it('Porto Velho → Ji-Paraná fica perto de 310 km em linha reta', () => {
    const km = distanceKm(
      { latitude: -8.7612, longitude: -63.9004 },
      { latitude: -10.8853, longitude: -61.9517 },
    );
    expect(km).toBeGreaterThan(300);
    expect(km).toBeLessThan(330);
  });

  it('formata metros e quilômetros', () => {
    expect(formatDistance(0.35)).toBe('350 m');
    expect(formatDistance(2.345)).toBe('2,3 km');
    expect(formatDistance(42.7)).toBe('43 km');
  });
});

describe('dinheiro em centavos', () => {
  it('formata gratuita e valores em reais', () => {
    expect(formatPriceCents(null)).toBe('Gratuita');
    expect(formatPriceCents(1550).replace(/\s/g, ' ')).toBe('R$ 15,50');
  });

  it('converte texto em centavos', () => {
    expect(parsePriceToCents('')).toBeNull();
    expect(parsePriceToCents('10')).toBe(1000);
    expect(parsePriceToCents('10,5')).toBe(1050);
    expect(Number.isNaN(parsePriceToCents('10,555'))).toBe(true);
  });
});
