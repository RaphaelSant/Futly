# Banco de dados

Migrations em `supabase/migrations`. Nunca altere o schema só pelo Dashboard: crie uma migration
(`npx supabase migration new <nome>`), aplique com `pnpm db:reset`, regenere os tipos com
`pnpm db:types` e escreva testes pgTAP para as policies.

## Tabelas atuais (migration `20261127000100_foundation_profiles_cities`)

### `cities`

Cidades suportadas (multi-cidade desde o início). Leitura pública das ativas; escrita só por admin.
Piloto: os 52 municípios de Rondônia, cadastrados pela migration `20261130012200_venues_matches`.

| Coluna         | Tipo        | Notas            |
| -------------- | ----------- | ---------------- |
| `id`           | uuid PK     |                  |
| `name`         | text        | 2–120 caracteres |
| `state_code`   | char(2)     | UF em maiúsculas |
| `country_code` | char(2)     | padrão `BR`      |
| `slug`         | text unique | `kebab-case`     |
| `is_active`    | boolean     |                  |

### `user_roles`

Papéis administrativos (`admin`, `moderator`). **Sem policies de escrita**: só `service_role` ou SQL
administrativo concede papéis. Usuário lê os próprios papéis; admin lê todos.

Funções: `private.has_role(platform_role)` e `private.is_admin()` (SECURITY DEFINER, `search_path`
vazio). Ficam no schema `private`, que não é exposto pela API (`/rest/v1/rpc`), e servem apenas às
policies de RLS. Helpers de policy novos devem ir para `private`, não para `public`.

Conceder admin localmente:

```sql
insert into public.user_roles (user_id, role) values ('<uuid-do-usuario>', 'admin');
```

### `profiles`

Criado automaticamente pelo trigger `on_auth_user_created` (`display_name` vem de
`raw_user_meta_data.display_name`; username provisório `jogador_<12 hex>` — os 12 primeiros hex do UUID; em caso de
colisão, o trigger tenta novamente com 12 hex aleatórios).

| Coluna               | Tipo                   | Notas                                                    |
| -------------------- | ---------------------- | -------------------------------------------------------- |
| `id`                 | uuid PK → `auth.users` | cascade na exclusão da conta                             |
| `display_name`       | text                   | 2–60                                                     |
| `username`           | text unique            | `^[a-z0-9_]{3,30}$`                                      |
| `avatar_path`        | text                   | precisa começar com `{id}/`                              |
| `city_id`            | uuid → `cities`        |                                                          |
| `neighborhood`       | text                   | até 80                                                   |
| `preferred_position` | enum                   | `goalkeeper`, `defender`, `midfielder`, `forward`, `any` |
| `dominant_foot`      | enum                   | `right`, `left`, `both`                                  |
| `skill_level`        | enum                   | `beginner`, `intermediate`, `advanced`                   |
| `bio`                | text                   | até 280                                                  |
| `visibility`         | enum                   | `public`, `authenticated` (padrão), `private`            |

**RLS**

- SELECT: `public` para todos; `authenticated` para usuários logados; `private` só o dono; admin vê
  tudo.
- UPDATE: só o dono, e apenas nas colunas liberadas por `GRANT UPDATE (...)` — `id`, `created_at` e
  `updated_at` não podem ser alterados pelo cliente.
- INSERT/DELETE: bloqueados para o cliente (trigger cria; exclusão via conta).

`is_username_available(text)` verifica disponibilidade sem expor perfis privados.

### Storage: bucket `avatars`

Público para leitura (URL não listável), 2 MB, JPEG/PNG/WEBP. Escrita/remoção apenas em
`{auth.uid()}/...`.

> **Limitação conhecida:** como o bucket é público, a foto de um perfil `private` ainda é acessível
> por quem tiver a URL exata. Avaliar bucket privado com URLs assinadas se isso virar requisito.

## Etapa 2 (migration `20261130012200_venues_matches`)

PostGIS instalado no schema `extensions`.

### `venues`

Campos e arenas. `latitude`/`longitude` são escritas pelo cliente; `location`
(`geography(Point, 4326)`) é coluna gerada com índice GiST.

- SELECT (visitante e logado): `approved`, ou do próprio criador, ou admin.
- INSERT: logado; `created_by` vem da sessão. O cliente **não** escreve `moderation_status`
  (GRANT por coluna). Pós-moderação: entra `approved`; admin rejeita via SQL.
- UPDATE: criador ou admin, mesmas colunas. Sem DELETE.

### `matches`

`starts_at`/`ends_at` em `timestamptz` (término > início, até 12 h), `capacity` 2–60,
`price_cents` inteiro (0–100000, só informativo), `skill_level` nulo = todos os níveis,
`visibility` (`public`/`private`), `status` (`scheduled`/`cancelled`/`finished`).

- SELECT: públicas para todos (inclusive visitante); privadas só o organizador ou admin.
- INSERT: logado como organizador (`organizer_id` vem da sessão), com local visível para ele.
- UPDATE: organizador ou admin. Trigger `validate_match`: sem datas no passado, organizador
  imutável, só `scheduled → cancelled`, partida cancelada/encerrada não muda mais. Erros
  `FUTLY:<código>` são traduzidos em `packages/supabase/src/errors.ts`.
- Sem DELETE: a partida é cancelada.

### `match_invites`

Um token por partida, criado por trigger. Só o organizador lê. O visitante com o link usa
`get_match_by_invite(token)` (SECURITY DEFINER **intencional**: abre a partida, inclusive privada,
para quem tem o token exato).

### `audit_logs`

Trigger em `matches` registra mudanças de status, capacidade, horário, local e visibilidade.
Cliente não escreve; só admin lê.

### `match_listings` (view) e `search_matches` (RPC)

`match_listings` junta partida, local, cidade e o nome do organizador
(`private.profile_display_name`). É `security_invoker`: respeita o RLS de quem consulta.
`search_matches` filtra partidas públicas agendadas por raio (`ST_DWithin`, 1–200 km), cidade,
modalidade, nível e período; também é SECURITY INVOKER.

## Etapa 3 (migration `20261130021928_registrations_teams`)

### `match_participants`

Uma linha por jogador e partida (`UNIQUE (match_id, user_id)`). `status`: `confirmed`,
`waitlisted`, `cancelled`, `checked_in`, `no_show`. Guarda `confirmed_at`, `waitlisted_at`
(ordem da fila), `cancelled_at`, `check_in_at` e `checked_in_by`.

- SELECT: usuários logados que podem ver a partida (`private.can_view_match`). Visitante não vê
  nomes; a contagem vem em `match_listings`.
- Sem escrita direta: tudo passa pelas RPCs abaixo.
- Participante passa a ver a partida privada em que está inscrito (policy de `matches`).

### RPCs (SECURITY DEFINER, só `authenticated`)

Todas travam a linha da partida (`SELECT ... FOR UPDATE`) e levantam `FUTLY:<código>`.

| RPC                                             | Regra                                                                                          |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `join_match(match, token?)`                     | Até o início; confirma se houver vaga, senão lista de espera; idempotente; privada exige token |
| `leave_match(match)`                            | Até o início (fila pode sair sempre); libera vaga, promove a fila e tira do time               |
| `set_participant_presence(match, user, status)` | Organizador/admin; `checked_in`, `no_show` ou `confirmed`; auditado                            |
| `generate_teams(match, n, método)`              | Organizador/admin; 2–8 times; sorteio (`random()`), ordem de chegada ou manual; auditado       |
| `assign_team_member(match, user, time?)`        | Organizador/admin; move ou tira do time; auditado                                              |

Triggers em `matches`: reduzir `capacity` abaixo dos ocupados é bloqueado; aumentar promove a
lista de espera.

### `teams` e `team_members`

FK composta `(team_id, match_id) → teams(id, match_id)` garante que o time é da mesma partida, e
`UNIQUE (match_id, user_id)` impede o jogador em dois times. Leitura como `match_participants`.

### Views e Realtime

- `match_listings` ganhou `confirmed_count`, `waitlist_count` e `my_status`.
- `match_participant_listings`: participantes (sem desistências) com nome público, posição na
  fila e time.
- `search_matches` ganhou `_only_available`.
- Publicação `supabase_realtime`: `match_participants` e `team_members` (respeita RLS).

### `notifications` (migration `20261130023412_notifications`)

Avisos persistentes por usuário: `promoted_from_waitlist`, `match_updated`, `match_cancelled`,
`teams_ready`. Criados só por triggers (`match_participants`, `matches`, `team_members`); quem fez
a ação não recebe aviso dela. Textos no horário de `America/Porto_Velho`.

- SELECT/UPDATE: só as próprias; o cliente só escreve `read_at` (GRANT por coluna).
- Na publicação `supabase_realtime` (o sino atualiza na hora).

## Etapa 4 (migration `20261130025225_scoresheet_stats`)

### `match_events`

Lances da súmula (`goal`, `assist`, `own_goal`, `nutmeg`, `nutmeg_suffered`, `save`) com
`player_id`, `related_player_id` (gol: assistência; caneta: quem levou), `team_id` (time do jogador
no registro) e `minute`. Nunca são apagados: `status = 'voided'` com `void_reason`. Leitura para
usuários logados que veem a partida (`match_event_listings` traz os nomes). No Realtime.

### `match_results`

Um por partida: times, nomes (para visitantes verem o placar), placar, vencedor (nulo = empate),
`has_result` (falso quando não havia 2 times), quem finalizou e `reopen_count`. Leitura pública
para quem vê a partida.

### `player_match_stats` (projeção)

Por jogador e partida: time, resultado (`win`/`draw`/`loss`), pontos (3/1/0), gols, assistências,
gols contra, canetas, canetas sofridas e defesas. Só escrita por
`private.recalculate_match_stats`, que apaga e refaz (idempotente) ao finalizar ou reabrir.

### RPCs

| RPC                                       | Regra                                                                                   |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| `record_match_event` / `void_match_event` | Organizador/admin, depois do início e antes de encerrar; anular exige motivo            |
| `finalize_match(match, a?, b?)`           | Placar obrigatório com 2 times; encerra, recalcula, audita e avisa (`result_published`) |
| `reopen_match(match, motivo)`             | Volta a agendada para corrigir; apaga a projeção; audita                                |
| `get_player_stats` / `get_player_history` | Respeitam a visibilidade do perfil e das partidas                                       |
| `get_rankings(métrica, filtros)`          | Partidas públicas encerradas; perfis visíveis; aproveitamento com mínimo de partidas    |

O trigger `validate_match` só deixa a partida sair de/para `finished` quando a flag de transação
`futly.trusted_status_change` está ligada (somente dentro de `finalize_match`/`reopen_match`).

## Etapa 5 (migrations `20261130031047_billing` e `20261130031221_billing_entitlement_starts_on_payment`)

Detalhes do fluxo e da configuração em [BILLING.md](BILLING.md).

- `billing_plans`: leitura pública dos ativos; escrita só admin. `features.monthly_match_limit`
  (nulo = sem limite) é aplicado pelo trigger `matches_enforce_creation_limit`.
- `billing_checkouts`, `subscriptions`, `payments`, `user_entitlements`: o usuário lê os próprios;
  escrita só pelo backend (service_role).
- `payment_webhook_events`: único por `provider_event_id`; leitura só admin.
- `asaas_customers`, `app_settings`: só backend/admin.
- RPCs: `get_my_billing_status` (logado), `current_user_is_admin`, `process_asaas_event` e
  `expire_billing_periods` (só service_role).

## Próximas tabelas

`reports`, conquistas (`achievements`). Monetização (Asaas): `billing_plans`, `asaas_customers`, `subscriptions`, `payments`,
`payment_webhook_events`, `user_entitlements`.
