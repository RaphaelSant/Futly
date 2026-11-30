import { describe, expect, it } from 'vitest';
import { toDataError } from './errors';

describe('toDataError', () => {
  it('traduz exceções de domínio do banco', () => {
    const error = toDataError({ message: 'FUTLY:match_in_past', code: 'P0001' });
    expect(error.message).toBe('A partida precisa começar no futuro.');
    expect(error.code).toBe('P0001');
  });

  it('usa mensagens específicas por código quando informadas', () => {
    expect(toDataError({ message: 'dup', code: '23505' }, { '23505': 'Já existe.' }).message).toBe(
      'Já existe.',
    );
  });

  it('traduz falta de permissão e cai no genérico', () => {
    expect(toDataError({ message: 'x', code: '42501' }).message).toBe(
      'Você não tem permissão para esta ação.',
    );
    expect(toDataError({ message: 'x' }).message).toMatch(/Tente novamente/);
  });
});
