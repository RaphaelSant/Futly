# Roadmap e decisões

## Etapa 1 — Fundação ✅ (em validação)

- [x] Monorepo pnpm (`apps/web`, `apps/mobile`, `packages/shared`, `packages/supabase`, `supabase/`)
- [x] TypeScript strict, ESLint, Prettier, Vitest, CI
- [x] Supabase local, migration inicial (`cities`, `user_roles`, `profiles`, bucket `avatars`)
- [x] RLS + testes pgTAP (24 asserções)
- [x] Web: cadastro, login, recuperação/redefinição de senha, edição de perfil e avatar
- [x] Mobile: login, cadastro, sessão persistida, tela inicial com perfil
- [ ] Validação do produto antes de avançar para a Etapa 2

## Etapa 2 — Locais e partidas

`venues` com PostGIS, mapa web (Leaflet + OSM) e mobile, busca por proximidade e filtros,
criação/edição de partidas públicas e privadas, link de convite.

## Etapa 3 — Inscrições e equipes

RPC transacional de inscrição (capacidade + lista de espera com `SELECT ... FOR UPDATE`), promoção
automática, check-in, sorteio, ordem de chegada e divisão manual.

## Etapa 4 — Súmula e estatísticas

Eventos (`goal`, `assist`, `own_goal`, `nutmeg`, `nutmeg_suffered`, `save`), finalização idempotente,
estatísticas recalculáveis (regras já em `packages/shared/src/rules/statistics.ts`), rankings.

## Etapa 5 — Monetização (Asaas) e lançamento

Planos parametrizados, Edge Functions (`create-asaas-checkout`, `asaas-webhook`, ...), webhooks
idempotentes, entitlements, homologação em Sandbox.

## Decisões tomadas nesta etapa

| #   | Decisão                                                        | Motivo                                                        |
| --- | -------------------------------------------------------------- | ------------------------------------------------------------- |
| 1   | TypeScript 6.0 (não 7)                                         | typescript-eslint ainda exige `<6.1`.                         |
| 2   | `node-linker=hoisted` + React fixado em 19.3.0 via `overrides` | Compatibilidade do Metro/React Native; evita React duplicado. |
| 3   | Pacotes compartilhados publicados como fonte TS (sem build)    | Vite e Metro compilam TS nativamente; menos tooling.          |
| 4   | Papéis em `user_roles`, não em `profiles`                      | Usuário não pode se promover a admin.                         |
| 5   | Perfil criado por trigger, username provisório `jogador_<hex>` | Cadastro sem fricção; usuário escolhe o username depois.      |
| 6   | Visibilidade padrão do perfil: `authenticated`                 | Mais seguro que público; o usuário pode abrir.                |
| 7   | Bucket `avatars` público com escrita restrita à própria pasta  | Simplicidade no MVP (ver limitação em DATABASE.md).           |
| 8   | Sessão mobile em `expo-sqlite/localStorage`                    | Recomendação atual da documentação Expo + Supabase.           |
| 9   | Web lê `.env` da raiz; mobile lê `apps/mobile/.env.local`      | O Expo só carrega `.env` da pasta do app.                     |
| 10  | Confirmação de e-mail desligada **apenas no ambiente local**   | Agiliza o desenvolvimento; ligar em staging/produção.         |
| 11  | Rotas web em português (`/entrar`, `/cadastro`, `/perfil`)     | Público brasileiro.                                           |

## Decisões pendentes (seção 17 da especificação)

1. Domínio definitivo.
2. Cidade piloto (o seed atual traz capitais fictícias para desenvolvimento).
3. Partidas públicas exigem login para **visualizar**? (proposta: visualizar sem login, participar com login).
4. Partidas privadas: convite por link ou por comunidade? (proposta: link com token).
5. Check-in: organizador, QR Code ou ambos? (proposta MVP: organizador).
6. Quem registra eventos da súmula? (proposta MVP: organizador e co-organizadores).
7. Eventos exigem confirmação dos jogadores? (proposta MVP: não; jogadores podem sinalizar divergência).
8. Tratamento de abandono de partida.
9. Valor por participante: só informativo no MVP? (proposta: sim).
10. Provedor de mapas/geocodificação em produção.
