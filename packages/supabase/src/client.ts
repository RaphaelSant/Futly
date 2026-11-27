import {
  createClient,
  type SupabaseClient,
  type SupabaseClientOptions,
} from '@supabase/supabase-js';
import type { Database } from './database.types';

export type FutlyClient = SupabaseClient<Database>;

export interface FutlyClientConfig {
  /** URL pública do projeto Supabase. */
  url: string | undefined;
  /** Chave pública (anon/publishable). NUNCA use a service_role no cliente. */
  anonKey: string | undefined;
  options?: SupabaseClientOptions<'public'>;
}

/**
 * Cria o cliente Supabase tipado, compartilhado entre web e mobile.
 * Falha cedo se a configuração estiver ausente ou se parecer uma chave privilegiada.
 */
export function createFutlyClient({ url, anonKey, options }: FutlyClientConfig): FutlyClient {
  if (!url || !anonKey) {
    throw new Error(
      'Configuração do Supabase ausente. Defina a URL e a chave anon/publishable no .env (veja .env.example).',
    );
  }
  assertNotPrivilegedKey(anonKey);
  return createClient<Database>(url, anonKey, options);
}

/** Bloqueia o uso acidental da service_role/secret key em aplicações cliente. */
export function assertNotPrivilegedKey(key: string): void {
  if (key.startsWith('sb_secret_')) {
    throw new Error(
      'Chave secreta do Supabase detectada no cliente. Use a chave publishable/anon.',
    );
  }
  const payload = decodeJwtPayload(key);
  if (payload && payload.role === 'service_role') {
    throw new Error('service_role detectada no cliente. Use a chave anon/publishable.');
  }
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    const normalized = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '='));
    const parsed: unknown = JSON.parse(json);
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
