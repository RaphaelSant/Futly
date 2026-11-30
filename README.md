# FUTLY · by Techsolv

Plataforma de futebol recreativo: encontre partidas próximas, confirme presença, monte os times e
registre seu histórico.

> **Status:** Etapa 5 — Monetização (Asaas Sandbox) em andamento. Etapas 1 a 4 concluídas.
> Cobrança: veja [docs/BILLING.md](docs/BILLING.md).
> Veja [docs/ROADMAP.md](docs/ROADMAP.md).

## Stack

| Camada    | Tecnologia                                                                  |
| --------- | --------------------------------------------------------------------------- |
| Web       | React 19 + Vite 8 + TypeScript + Tailwind 4 + React Router + TanStack Query |
| Mobile    | React Native 0.88 + Expo SDK 58 + Expo Router                               |
| Backend   | Supabase (PostgreSQL 17, Auth, RLS, Storage, Realtime, Edge Functions)      |
| Validação | Zod 4 + React Hook Form (schemas compartilhados)                            |
| Testes    | Vitest, Testing Library, pgTAP (RLS)                                        |

## Estrutura

```text
apps/
  web/            # React + Vite
  mobile/         # Expo + Expo Router (rotas em src/app)
packages/
  shared/         # constantes de domínio, schemas Zod, regras puras (estatísticas)
  supabase/       # cliente tipado, tipos gerados do banco e funções de acesso
supabase/
  migrations/     # migrations SQL versionadas
  tests/database/ # testes pgTAP de RLS
  seed.sql        # dados locais de desenvolvimento (cidades de RO vêm da migration)
  config.jsonc    # configuração do stack local
docs/             # produto, banco, segurança e roadmap
```

## Pré-requisitos

- Node.js 20+ (testado com 24)
- pnpm 10 (`npm i -g pnpm@10`)
- Docker (para o Supabase local)

## Primeiros passos

```bash
pnpm install

# 1. Supabase local (aplica migrations + seed)
pnpm db:start
npx supabase status          # mostra API URL e anon key

# 2. Variáveis de ambiente
cp .env.example .env                              # web (lido da raiz)
cp apps/mobile/.env.example apps/mobile/.env.local  # mobile (Expo só lê da pasta do app)
# preencha URL e anon key com os valores do `supabase status`

# 3. Rodar
pnpm dev:web                 # http://localhost:5173
pnpm dev:mobile              # Expo (Expo Go / development build)
```

> No celular físico, `127.0.0.1` aponta para o próprio aparelho. Use o IP da sua máquina na rede
> (ex.: `http://192.168.0.10:54321`) em `EXPO_PUBLIC_SUPABASE_URL`.

E-mails locais (confirmação, recuperação de senha) ficam no Mailpit: <http://127.0.0.1:54324>.

## Comandos

| Comando           | Descrição                                        |
| ----------------- | ------------------------------------------------ |
| `pnpm dev:web`    | Servidor de desenvolvimento web                  |
| `pnpm dev:mobile` | Expo dev server                                  |
| `pnpm typecheck`  | Typecheck de todos os pacotes                    |
| `pnpm test`       | Testes unitários e de interface (Vitest)         |
| `pnpm lint`       | ESLint                                           |
| `pnpm format`     | Prettier                                         |
| `pnpm db:start`   | Sobe o Supabase local                            |
| `pnpm db:reset`   | Recria o banco local (migrations + seed)         |
| `pnpm db:test`    | Testes pgTAP de RLS                              |
| `pnpm db:types`   | Regera `packages/supabase/src/database.types.ts` |

## Segurança (resumo)

- Clientes usam **somente** a URL e a chave anon/publishable. O cliente compartilhado recusa
  `service_role`/secret keys em tempo de execução e o ESLint bloqueia referências a segredos.
- Toda autorização é feita no banco via **RLS**; guards de rota são só UX.
- Papéis administrativos ficam em `user_roles`, que o cliente não consegue escrever.

Detalhes em [docs/SECURITY.md](docs/SECURITY.md) e [docs/DATABASE.md](docs/DATABASE.md).

## Documentação

- [Especificação do produto (FUTLY + Asaas)](docs/product/FUTLY_ESPECIFICACAO_PROJETO_REACT_SUPABASE_ASAAS.md)
- [Especificação técnica do MVP](docs/product/ESPECIFICACAO_PROJETO_FUTEBOL_REACT_SUPABASE.md)
- [Banco de dados](docs/DATABASE.md) · [Segurança](docs/SECURITY.md) · [Roadmap e decisões](docs/ROADMAP.md)
