# Banco de dados

Migrations em `supabase/migrations`. Nunca altere o schema só pelo Dashboard: crie uma migration
(`npx supabase migration new <nome>`), aplique com `pnpm db:reset`, regenere os tipos com
`pnpm db:types` e escreva testes pgTAP para as policies.

## Tabelas atuais (migration `20261127000100_foundation_profiles_cities`)

### `cities`

Cidades suportadas (multi-cidade desde o início). Leitura pública das ativas; escrita só por admin.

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

## Próximas tabelas (Etapa 2+)

`venues` (com PostGIS `geography(Point, 4326)` + índice GiST), `matches`, `match_participants`
(único em `match_id, user_id`, inscrição via RPC transacional), `teams`, `team_members`,
`match_events`, `match_results`, `player_statistics` (projeção recalculável), `notifications`,
`reports`, `audit_logs`. Monetização (Asaas): `billing_plans`, `asaas_customers`, `subscriptions`,
`payments`, `payment_webhook_events`, `user_entitlements`.
