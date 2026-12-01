// Código compartilhado das Edge Functions de cobrança (Deno).
// Segredos ficam só nas variáveis das Edge Functions; nunca no cliente.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('APP_URL') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Erro com código estável para o cliente traduzir (mesmo padrão FUTLY:*). */
export function fail(code: string, status: number): Response {
  return json({ error: code }, status);
}

export function env(name: string): string | undefined {
  const value = Deno.env.get(name);
  return value && value.trim() !== '' ? value.trim() : undefined;
}

export function adminClient(): SupabaseClient {
  // SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são injetadas pela plataforma.
  return createClient(env('SUPABASE_URL')!, env('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Usuário autenticado a partir do JWT da requisição (ou null). */
export async function requestUser(req: Request) {
  const authorization = req.headers.get('Authorization');
  if (!authorization) return null;
  const client = createClient(env('SUPABASE_URL')!, env('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return { user: data.user, client };
}

export interface AsaasConfig {
  apiKey: string;
  baseUrl: string;
}

/** Configuração do Asaas; ausente = cobrança ainda não configurada (Sandbox). */
export function asaasConfig(): AsaasConfig | null {
  const apiKey = env('ASAAS_API_KEY');
  const baseUrl = env('ASAAS_BASE_URL');
  if (!apiKey || !baseUrl) return null;
  return { apiKey, baseUrl: baseUrl.replace(/\/$/, '') };
}

export class AsaasError extends Error {
  constructor(
    readonly status: number,
    readonly codes: string[],
    /** Descrições que o Asaas devolve (ex.: qual campo é inválido); sem dados pessoais. */
    readonly descriptions: string[] = [],
  ) {
    super(`Asaas respondeu ${status}`);
  }
}

/** Resumo de uma falha na chamada ao Asaas, seguro para log (até 500 caracteres). */
export function describeAsaasFailure(error: unknown): string {
  const text =
    error instanceof AsaasError
      ? `${error.status} ${error.codes.join(',')}${
          error.descriptions.length ? ` | ${error.descriptions.join(' | ')}` : ''
        }`
      : `erro de rede/resposta: ${error instanceof Error ? error.message : String(error)}`;
  return text.slice(0, 500);
}

/** Chamada à API do Asaas. Nunca registra a chave nem o corpo completo. */
export async function asaas<T>(
  config: AsaasConfig,
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(`${config.baseUrl}${path}`, {
    method,
    headers: {
      access_token: config.apiKey,
      'Content-Type': 'application/json',
      'User-Agent': 'FUTLY/0.1',
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    // Resposta que não é JSON (ex.: página de erro do proxy).
    if (response.ok) throw new Error(`resposta não JSON do Asaas (HTTP ${response.status})`);
  }
  if (!response.ok) {
    const errors = Array.isArray(parsed.errors)
      ? (parsed.errors as Array<{ code?: string; description?: string }>)
      : [];
    throw new AsaasError(
      response.status,
      errors.length ? errors.map((e) => e.code ?? 'unknown') : ['sem_corpo_json'],
      errors.map((e) => e.description ?? '').filter(Boolean),
    );
  }
  return parsed as T;
}

/** Comparação de tempo constante para o token do webhook. */
export function safeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const x = encoder.encode(a);
  const y = encoder.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  }
  return diff === 0;
}

/** Data de hoje (YYYY-MM-DD) no fuso de Rondônia, cidade piloto. */
export function todayInPortoVelho(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Porto_Velho',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
