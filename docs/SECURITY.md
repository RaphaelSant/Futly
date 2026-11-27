# Segurança

## Chaves

| Onde                                      | Pode usar                                                           |
| ----------------------------------------- | ------------------------------------------------------------------- |
| Web (`VITE_*`) e Mobile (`EXPO_PUBLIC_*`) | URL do projeto e chave **anon/publishable**                         |
| Edge Functions / servidor                 | `SUPABASE_SERVICE_ROLE_KEY`, `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN` |

Proteções implementadas:

1. `createFutlyClient` (`packages/supabase/src/client.ts`) lança erro se receber uma `sb_secret_*` ou
   um JWT com `role = service_role`.
2. ESLint (`no-restricted-syntax`) bloqueia referências a `SERVICE_ROLE`, `ASAAS_API_KEY` e
   `WEBHOOK_TOKEN` em `apps/**` e `packages/**`.
3. `.env*` está no `.gitignore` (exceto `.env.example`, que só tem placeholders).

## Autorização

- RLS ativo em todas as tabelas expostas. Guards de rota no web/mobile são apenas UX.
- Papéis administrativos em `user_roles` (sem policy de escrita). Nunca em campo editável do perfil.
- Funções `SECURITY DEFINER` usam `set search_path = ''` e nomes totalmente qualificados.
- Atualizações de perfil limitadas por `GRANT UPDATE (colunas)`.

## Testes de segurança

`supabase/tests/database/001_profiles_rls.test.sql` (pgTAP, executar com `pnpm db:test`) cobre:
visitante anônimo, usuário comum, perfil privado de terceiros, tentativa de editar perfil alheio,
colunas protegidas, inserção/exclusão direta, constraints de formato, auto-concessão de admin e
visão do admin.

Os testes usam `set local role` + `request.jwt.claims` para simular cada papel — nunca apenas a
`service_role`, que ignora RLS.

## Checklist antes de produção

- [ ] Habilitar confirmação de e-mail (`auth.email.enable_confirmations`) e SMTP próprio.
- [ ] Revisar `site_url` e `additional_redirect_urls` do projeto de produção.
- [ ] Revisar todas as policies RLS e rodar `pnpm db:test` contra staging.
- [ ] Confirmar que nenhuma chave privilegiada aparece no bundle web (`dist/`) ou no app.
- [ ] Política de privacidade, termos de uso e canal do titular (LGPD).
- [ ] Backups e plano de resposta a incidentes.
