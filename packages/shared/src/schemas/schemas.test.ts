import { describe, expect, it } from 'vitest';
import { profileUpdateSchema, signUpSchema, usernameSchema } from './index';

describe('usernameSchema', () => {
  it('normaliza para minúsculas', () => {
    expect(usernameSchema.parse('  Craque_10 ')).toBe('craque_10');
  });

  it('rejeita caracteres inválidos e tamanhos fora do limite', () => {
    expect(usernameSchema.safeParse('ab').success).toBe(false);
    expect(usernameSchema.safeParse('com espaço').success).toBe(false);
    expect(usernameSchema.safeParse('a'.repeat(31)).success).toBe(false);
  });
});

describe('signUpSchema', () => {
  const valid = {
    displayName: 'Jogador',
    email: 'Jogador@Example.com',
    password: 'senha-forte-123',
    confirmPassword: 'senha-forte-123',
    acceptTerms: true,
  };

  it('aceita dados válidos e normaliza o e-mail', () => {
    expect(signUpSchema.parse(valid).email).toBe('jogador@example.com');
  });

  it('exige senhas iguais', () => {
    const result = signUpSchema.safeParse({ ...valid, confirmPassword: 'outra-senha-1' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['confirmPassword']);
  });

  it('exige aceite dos termos', () => {
    expect(signUpSchema.safeParse({ ...valid, acceptTerms: false }).success).toBe(false);
  });
});

describe('profileUpdateSchema', () => {
  it('converte campos opcionais vazios em null', () => {
    const parsed = profileUpdateSchema.parse({
      display_name: 'Rapha',
      username: 'rapha',
      city_id: '',
      neighborhood: '',
      preferred_position: '',
      dominant_foot: '',
      skill_level: '',
      bio: '',
      visibility: 'public',
    });
    expect(parsed.city_id).toBeNull();
    expect(parsed.preferred_position).toBeNull();
    expect(parsed.bio).toBeNull();
  });

  it('rejeita enum inválido', () => {
    const result = profileUpdateSchema.safeParse({
      display_name: 'Rapha',
      username: 'rapha',
      preferred_position: 'striker',
      visibility: 'public',
    });
    expect(result.success).toBe(false);
  });
});
