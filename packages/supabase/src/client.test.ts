import { describe, expect, it } from 'vitest';
import { assertNotPrivilegedKey, createFutlyClient } from './client';

function fakeJwt(payload: Record<string, unknown>): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.assinatura`;
}

describe('assertNotPrivilegedKey', () => {
  it('aceita chave anon', () => {
    expect(() => assertNotPrivilegedKey(fakeJwt({ role: 'anon' }))).not.toThrow();
    expect(() => assertNotPrivilegedKey('sb_publishable_abc123')).not.toThrow();
  });

  it('bloqueia service_role e secret keys', () => {
    expect(() => assertNotPrivilegedKey(fakeJwt({ role: 'service_role' }))).toThrow(/service_role/);
    expect(() => assertNotPrivilegedKey('sb_secret_abc123')).toThrow(/secreta/);
  });
});

describe('createFutlyClient', () => {
  it('falha cedo sem configuração', () => {
    expect(() => createFutlyClient({ url: undefined, anonKey: 'x' })).toThrow(/ausente/);
    expect(() => createFutlyClient({ url: 'http://localhost', anonKey: '' })).toThrow(/ausente/);
  });
});
