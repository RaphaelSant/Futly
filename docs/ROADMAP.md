# Roadmap e decisões

## Etapa 1 — Fundação ✅ (em validação)

- [x] Monorepo pnpm (`apps/web`, `apps/mobile`, `packages/shared`, `packages/supabase`, `supabase/`)
- [x] TypeScript strict, ESLint, Prettier, Vitest, CI
- [x] Supabase local, migration inicial (`cities`, `user_roles`, `profiles`, bucket `avatars`)
- [x] RLS + testes pgTAP (24 asserções)
- [x] Web: cadastro, login, recuperação/redefinição de senha, edição de perfil e avatar
- [x] Mobile: login, cadastro, sessão persistida, tela inicial com perfil
- [ ] Validação do produto antes de avançar para a Etapa 2

## Etapa 2 — Locais e partidas 🚧 (em andamento)

- [x] Banco: `venues` (PostGIS `geography` + GiST), `matches`, `match_invites`, `audit_logs`,
      view `match_listings`, RPCs `search_matches` e `get_match_by_invite`
- [x] RLS + testes pgTAP (22 asserções em `002_venues_matches_rls.test.sql`)
- [x] Cidades piloto: os 52 municípios de Rondônia (as fictícias foram removidas)
- [x] Web: explorar com mapa (Leaflet + OSM) e lista, filtros (cidade, raio, data, modalidade,
      nível), "perto de mim", detalhe, criar/editar/cancelar partida, cadastro de local com mapa,
      link de compartilhamento e convite para partida privada, "Minhas partidas"
- [x] Mobile: abas (Início, Explorar, Minhas), lista e mapa (`react-native-maps`), filtros e
      "perto de mim" (`expo-location`), detalhe, compartilhar link, cancelar, deep link
      `futly://convite/<token>`
- [x] Mobile: criar/editar partida e cadastrar local (mapa para marcar o ponto, seletor nativo de
      data e hora com `@react-native-community/datetimepicker`)
- [x] Mobile: explorar, detalhe e convite sem login; criar/editar exigem login
- [x] Build Android: `app.config.js` lê `GOOGLE_MAPS_ANDROID_API_KEY` do ambiente (secret do EAS).
      Falta gerar a chave no Google Cloud, restrita ao pacote + SHA-1 (Expo Go não precisa)
- [ ] Validação do produto

## Etapa 3 — Inscrições e equipes 🚧 (em validação)

- [x] Banco: `match_participants`, `teams`, `team_members`; RPCs transacionais `join_match`,
      `leave_match`, `set_participant_presence`, `generate_teams`, `assign_team_member`
      (`SELECT ... FOR UPDATE` na partida: sem corrida pela última vaga)
- [x] Lista de espera com promoção automática (desistência e aumento de vagas); redução de vagas
      abaixo dos confirmados é bloqueada
- [x] Check-in pelo organizador (presente, ausente, desfazer); ausentes saem dos times
- [x] Times: sorteio, ordem de chegada e manual, montados no servidor, com auditoria
- [x] Realtime da lista de presença e da escalação (`match_participants`, `team_members`)
- [x] Web e mobile: confirmar presença, desistir, lista de espera, check-in, montar e ajustar times,
      "Vou jogar" em Minhas partidas, filtro "só com vaga"
- [x] Testes pgTAP (32 asserções em `003_registrations_teams.test.sql`) e testes de interface
- [x] Notificações dentro do app (tabela `notifications` + Realtime): promoção da lista de espera,
      partida alterada (horário/local), cancelada e times definidos. Sino com contador no web, aba
      "Avisos" no mobile. Testes pgTAP (12 asserções em `004_notifications.test.sql`)
- [ ] Notificações por e-mail e push (Edge Function + Expo Notifications) e lembrete antes da partida
- [ ] Validação do produto

## Etapa 4 — Súmula e estatísticas 🚧 (em validação)

- [x] Banco: `match_events` (anulação com motivo, sem exclusão), `match_results`,
      `player_match_stats` (projeção recalculável), RPCs `record_match_event`, `void_match_event`,
      `finalize_match`, `reopen_match`, `get_player_stats`, `get_player_history`, `get_rankings`
- [x] Finalização idempotente: recalcula a projeção da partida; correção exige reabrir com motivo
- [x] Auditoria de lances, anulações, finalizações e reaberturas; aviso "Resultado publicado"
- [x] Rankings: artilharia, assistências, vitórias, aproveitamento (mín. 3 partidas), canetas,
      defesas; filtros por cidade, modalidade e período
- [x] Web: súmula ao vivo (Realtime), placar sugerido pelos lances, encerrar/reabrir, resumo por
      jogador, `/rankings`, estatísticas e histórico no perfil
- [x] Mobile: súmula, encerrar/reabrir, aba Ranking e estatísticas na Início
- [x] Testes pgTAP (25 asserções em `005_scoresheet_stats.test.sql`) e de interface
- [ ] Vários jogos no mesmo dia (rodízio de times) — hoje o resultado é Time A x Time B
- [ ] Jogadores sinalizarem divergência na súmula (pendência nº 7)
- [ ] Perfil público de jogador com estatísticas (hoje: só o próprio perfil e os rankings)
- [ ] Validação do produto

## Etapa 5 — Monetização (Asaas) e lançamento 🚧 (em andamento)

- [x] Banco: `billing_plans`, `billing_checkouts`, `subscriptions`, `payments`,
      `payment_webhook_events`, `user_entitlements`, `asaas_customers`, `app_settings`
- [x] Processamento idempotente de webhooks no banco (`process_asaas_event`), tolerante à ordem dos
      eventos; atraso com tolerância, cancelamento até o fim do período, estorno revoga
- [x] Edge Functions publicadas: `create-asaas-checkout`, `asaas-webhook`, `cancel-subscription`,
      `reconcile-asaas` (respondem `billing_not_configured` até os secrets serem cadastrados)
- [x] Limite mensal de partidas do Gratuito no backend (configurável; hoje sem limite)
- [x] Web: `/planos` (termos antes de contratar, retorno do checkout aguardando o webhook,
      cancelamento) e `/admin/planos`; mobile mostra o status do plano
- [x] Testes pgTAP (20 asserções em `006_billing.test.sql`) e de interface
- [x] Cadastrar os secrets do Sandbox e o webhook no Asaas (passo a passo em `docs/BILLING.md`)
- [ ] Homologação de ponta a ponta no Sandbox (roteiro em `docs/BILLING.md`)
- [x] Agendar a conciliação (`reconcile-asaas`, de hora em hora via pg_cron, segredos no Vault)
- [ ] Recursos exclusivos do PRO (hoje o PRO só remove o limite, que está desligado)
- [ ] Lançamento: termos de uso e política de privacidade, testes em aparelhos, monitoramento,
      publicação web e lojas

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

## Decisões da Etapa 2 (propostas do roadmap adotadas)

| #   | Decisão                                                                           | Motivo                                                 |
| --- | --------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 12  | Partidas públicas visíveis sem login; participar exige login                      | Descoberta sem fricção (pendência nº 3).               |
| 13  | Partida privada abre por link com token (`/convite/:token`)                       | Simples e seguro para o MVP (pendência nº 4).          |
| 14  | Cidade piloto: estado de Rondônia (52 municípios)                                 | Definido pelo produto (pendência nº 2).                |
| 15  | Locais com pós-moderação: entram aprovados, admin pode rejeitar                   | Organizador cadastra e publica na hora.                |
| 16  | Valor por jogador só informativo, em centavos                                     | Pendência nº 9; sem cobrança no MVP.                   |
| 17  | Partida não é apagada, é cancelada (sem reabrir)                                  | Histórico e auditoria.                                 |
| 18  | Nome do organizador aparece no card mesmo com perfil não público                  | Quem publica a partida se identifica como organizador. |
| 19  | Mapas: Leaflet + tiles do OpenStreetMap; sem geocodificação (ponto marcado à mão) | Provedor de produção ainda pendente (nº 10).           |
| 20  | Localização do usuário só sob demanda e só na memória da página                   | LGPD: nada é salvo nem vai para a URL.                 |

## Decisões da Etapa 3 (propostas adotadas)

| #   | Decisão                                                                   | Motivo                                           |
| --- | ------------------------------------------------------------------------- | ------------------------------------------------ |
| 21  | Inscrição e desistência até o horário de início                           | Regra simples; depois disso vale o check-in.     |
| 22  | Desistência sem penalidade; o horário fica registrado (`cancelled_at`)    | MVP; permite avaliar penalidade com dados reais. |
| 23  | Check-in só pelo organizador (ou admin)                                   | Pendência nº 5; QR Code fica para depois.        |
| 24  | Abandono/ausência = `no_show` marcado no check-in, sem outra consequência | Pendência nº 8.                                  |
| 25  | Vaga ocupada = confirmado ou presente; quem sai libera para a fila        | Lista de espera previsível (ordem de entrada).   |
| 26  | Times usam quem fez check-in; sem check-in, todos os confirmados          | Permite sortear antes ou na hora do jogo.        |
| 27  | Lista de nomes visível só para usuários logados; visitante vê a contagem  | Privacidade dos jogadores (LGPD).                |
| 28  | Partida privada: entrar exige o token do convite                          | Quem não tem o link não se inscreve.             |

## Decisões da Etapa 4 (propostas adotadas)

| #   | Decisão                                                                        | Motivo                                            |
| --- | ------------------------------------------------------------------------------ | ------------------------------------------------- |
| 30  | Súmula registrada só pelo organizador (ou admin), a partir do início           | Pendência nº 6; não há co-organizador ainda.      |
| 31  | Lances não exigem confirmação dos jogadores                                    | Pendência nº 7; divergência fica para depois.     |
| 32  | Correção = anular com motivo; partida encerrada só muda reaberta               | Trilha de auditoria (spec 7.7 e 9.4).             |
| 33  | Placar oficial informado pelo organizador (sugerido pelos gols da súmula)      | Nem todo gol é registrado numa pelada.            |
| 34  | Resultado só com exatamente 2 times; senão, encerrada "sem placar"             | MVP; rodízio de times fica para depois.           |
| 35  | Disputou = check-in, escalado ou com lance válido                              | Spec 12 ("presença validada") sem travar o fluxo. |
| 36  | Gol com "assistência de" conta a assistência; caneta "em quem" conta a sofrida | Um registro gera as duas estatísticas.            |
| 37  | Rankings só com partidas públicas e perfis visíveis para quem consulta         | Privacidade (LGPD) e partidas privadas fora.      |
| 38  | Aproveitamento = pontos ÷ (partidas com placar × 3), mínimo de 3 partidas      | Spec 7.8/7.9: denominador claro e amostra mínima. |

## Decisões da Etapa 5

| #   | Decisão                                                                           | Motivo                                                  |
| --- | --------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 39  | Asaas Checkout hospedado, recorrente (mensal/anual), Pix e cartão                 | Spec 3.7: o FUTLY não toca em dados de cartão nem CPF.  |
| 40  | PRO a R$ 9,90/mês ou R$ 99,00/ano (editável em `/admin/planos`)                   | Definido pelo produto.                                  |
| 41  | Gratuito sem limite de partidas por enquanto (`monthly_match_limit` nulo)         | Definido pelo produto; o limite já é aplicado no banco. |
| 42  | PRO só com `PAYMENT_CONFIRMED`/`PAYMENT_RECEIVED`; retorno do checkout não vale   | Spec 3.3/3.4.                                           |
| 43  | Tolerância de atraso de 3 dias (`app_settings.billing.grace_days`)                | Spec 2: período configurável.                           |
| 44  | Cancelar mantém o PRO até o fim do período pago; estorno revoga na hora           | Spec 2 e 3.7.                                           |
| 45  | Mobile não vende assinatura; contratação só no web                                | Regras da App Store e do Google Play.                   |
| 46  | PRO vendido só por Pix avulso (1 mês/1 ano, sem renovação); substitui a 39 e a 44 | Checkout do Asaas: Pix só avulso; recorrente só cartão. |

## Decisões pendentes (seção 17 da especificação)

1. Domínio definitivo.
2. ~~Cidade piloto~~ → Rondônia (decisão 14).
3. ~~Partidas públicas exigem login para visualizar?~~ → não (decisão 12).
4. ~~Partidas privadas: link ou comunidade?~~ → link com token (decisão 13).
5. ~~Check-in~~ → organizador (decisão 23).
6. ~~Quem registra a súmula~~ → organizador (decisão 30).
7. ~~Eventos exigem confirmação?~~ → não (decisão 31); sinalizar divergência fica para depois.
8. ~~Abandono de partida~~ → `no_show` no check-in (decisão 24).
9. ~~Valor por participante~~ → só informativo (decisão 16).
10. Provedor de mapas/geocodificação em produção (hoje: tiles OSM, sem geocodificação; o uso intenso
    dos tiles públicos do OSM não é permitido pela política deles).
