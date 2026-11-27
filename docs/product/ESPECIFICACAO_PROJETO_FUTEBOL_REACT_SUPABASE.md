# Especificação do Projeto --- Plataforma de Futebol Recreativo

> Documento de contexto e execução para Claude Code.\
> **Status:** especificação inicial do produto e arquitetura.\
> **Stack obrigatória:** React, React Native, TypeScript e Supabase.\
> **Identidade visual:** esportiva moderna, com preto, branco e verde.\
> **Nome do produto:** em definição.

------------------------------------------------------------------------

## 1. Instruções para o Claude Code

Use este documento como fonte principal de requisitos do projeto.

### Regras de execução

1.  Antes de implementar, inspecione o repositório existente e
    identifique o que já está pronto. Não sobrescreva código funcional
    sem necessidade.
2.  Se o repositório estiver vazio, proponha e crie a estrutura descrita
    neste documento.
3.  Trabalhe em etapas pequenas e verificáveis. Não tente implementar
    todo o produto em uma única alteração.
4.  Antes de cada etapa, apresente um resumo do que será criado e quais
    arquivos serão afetados.
5.  Utilize TypeScript com `strict: true`. Evite `any`; prefira tipos
    explícitos e validação em runtime.
6.  Não coloque chaves privilegiadas, tokens ou segredos no código do
    cliente.
7.  Toda autorização deve ser aplicada no Supabase, principalmente por
    meio de Row Level Security (RLS). Não confie apenas em esconder
    botões ou rotas na interface.
8.  Gere migrations SQL versionadas para alterações no banco. Não
    dependa de alterações manuais feitas somente pelo Dashboard do
    Supabase.
9.  Inclua estados de carregamento, vazio, erro, sucesso e ausência de
    conexão nas telas relevantes.
10. Implemente testes para regras críticas: limite de vagas, inscrições
    duplicadas, lista de espera, sorteio, autorização e estatísticas.
11. Não invente credenciais, URLs, chaves ou dados de produção. Utilize
    `.env.example` com placeholders.
12. Quando houver dúvida de produto não resolvida neste documento,
    registre a dúvida e proponha uma decisão antes de assumir
    comportamento irreversível.
13. Mantenha o README atualizado com instalação, configuração, comandos
    e execução local.
14. Ao concluir cada etapa, informe arquivos criados/alterados, decisões
    tomadas, comandos de teste executados e pendências.

### Ordem de trabalho

-   Primeiro: arquitetura, estrutura do monorepo e configuração.
-   Segundo: migrations, tipos do banco, RLS e autenticação.
-   Terceiro: funcionalidades centrais de partidas e locais.
-   Quarto: presença, check-in e formação dos times.
-   Quinto: súmula, resultados, estatísticas e rankings.
-   Sexto: PWA, aplicativo mobile, notificações, testes e preparação
    para publicação.

Não comece a construir funcionalidades avançadas antes de validar a
fundação e as regras de segurança.

------------------------------------------------------------------------

## 2. Visão do produto

Criar uma plataforma pública de futebol recreativo que conecte jogadores
e organizadores. Qualquer pessoa poderá descobrir partidas próximas,
confirmar presença, participar de jogos, conhecer outros jogadores e
acompanhar seu histórico esportivo.

### Proposta de valor

**Encontre seu próximo jogo. Convide seus amigos. Entre em campo.
Registre sua história.**

### Objetivos

1.  Facilitar a descoberta de partidas próximas.
2.  Permitir que usuários criem e organizem partidas.
3.  Gerenciar inscrições, vagas e lista de espera.
4.  Automatizar a formação de equipes.
5.  Registrar eventos e resultados das partidas.
6.  Construir estatísticas individuais e rankings.
7.  Estimular recorrência e comunidade esportiva.

### Público-alvo

-   Jogadores que procuram partidas na cidade.
-   Organizadores de peladas e eventos esportivos.
-   Grupos de amigos.
-   Arenas e espaços esportivos.
-   Comunidades e organizadores de campeonatos.

### Estratégia de lançamento

A arquitetura deve suportar múltiplas cidades, mas o lançamento e a
validação inicial devem ocorrer em uma cidade piloto. Não limitar o
banco de dados ou as regras de negócio a uma única cidade.

------------------------------------------------------------------------

## 3. Escopo do MVP

O MVP deve permitir que um usuário complete o fluxo principal:

1.  Criar conta e perfil.
2.  Informar cidade e preferências esportivas.
3.  Encontrar partidas públicas em mapa ou lista.
4.  Consultar detalhes de uma partida.
5.  Confirmar presença ou entrar na lista de espera.
6.  Criar e compartilhar uma partida.
7.  Gerenciar participantes e check-in.
8.  Formar equipes por sorteio, ordem de chegada ou manualmente.
9.  Registrar gols, assistências, gols contra, canetas e defesas.
10. Encerrar a partida com placar e vencedor.
11. Consultar perfil, histórico e estatísticas.
12. Consultar rankings básicos.

### Fora do escopo inicial

Deixar para versões posteriores:

-   Pagamentos integrados e split de valores.
-   Chat em tempo real entre participantes.
-   Campeonatos completos e tabelas eliminatórias.
-   Streaming e transmissão de partidas.
-   Marketplace de arenas.
-   Algoritmo avançado de balanceamento com aprendizado de máquina.
-   Monetização por assinatura.
-   Aplicativos nativos publicados nas lojas antes da validação do MVP.

------------------------------------------------------------------------

## 4. Stack tecnológica obrigatória

A solução deve utilizar React no ecossistema web, React Native no mobile
e Supabase como backend gerenciado.

  -----------------------------------------------------------------------
  Camada                  Tecnologia              Responsabilidade
  ----------------------- ----------------------- -----------------------
  Web                     React + Vite +          Aplicação web
                          TypeScript              responsiva

  Mobile                  React Native + Expo +   Android e iOS
                          TypeScript              

  Backend                 Supabase                Backend como serviço

  Banco                   Supabase PostgreSQL     Dados relacionais e
                                                  consultas

  Autenticação            Supabase Auth           Cadastro, login e
                                                  sessão

  Autorização             PostgreSQL RLS          Segurança por linha

  Arquivos                Supabase Storage        Fotos e imagens

  Tempo real              Supabase Realtime       Atualizações de
                                                  partidas e presença

  Funções server-side     Supabase Edge Functions Operações privilegiadas
                                                  e integrações

  Web maps                Leaflet + provedor de   Mapa e marcadores
                          tiles                   

  Mobile maps             React Native Maps       Mapa no aplicativo

  Web styling             Tailwind CSS            Interface web

  Mobile styling          NativeWind ou           Interface mobile
                          StyleSheet              

  Validação               Zod                     Validação compartilhada

  Formulários             React Hook Form         Formulários

  Estado remoto           TanStack Query          Cache, busca e
                                                  mutations

  Testes                  Vitest, Testing Library Qualidade
                          e ferramenta E2E        
                          adequada                

  Versionamento           Git                     Histórico de código
  -----------------------------------------------------------------------

### Diretrizes da stack

-   Usar TypeScript em todos os projetos.
-   Preferir bibliotecas estáveis e compatíveis com a versão do Expo
    adotada.
-   Fixar versões por lockfile.
-   Compartilhar tipos, schemas e regras puras entre web e mobile quando
    possível.
-   Não tentar compartilhar componentes visuais web e mobile
    indiscriminadamente.
-   Utilizar componentes específicos para cada plataforma.
-   Não criar um backend PHP ou API própria para funcionalidades que o
    Supabase já resolve.
-   Edge Functions devem ser usadas para operações server-side,
    integrações e lógica que não deve ficar sob controle do cliente.

------------------------------------------------------------------------

## 5. Arquitetura recomendada

### 5.1 Monorepo

Utilizar monorepo para manter web, mobile e código compartilhado no
mesmo repositório.

Estrutura proposta:

``` text
futebol-platform/
├── apps/
│   ├── web/
│   │   ├── public/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   ├── components/
│   │   │   ├── features/
│   │   │   ├── hooks/
│   │   │   ├── layouts/
│   │   │   ├── lib/
│   │   │   ├── pages/
│   │   │   ├── routes/
│   │   │   └── styles/
│   │   └── ...
│   └── mobile/
│       ├── app/
│       ├── src/
│       │   ├── components/
│       │   ├── features/
│       │   ├── hooks/
│       │   ├── lib/
│       │   ├── navigation/
│       │   └── theme/
│       └── ...
│
├── packages/
│   ├── shared/
│   │   ├── src/
│   │   │   ├── schemas/
│   │   │   ├── types/
│   │   │   ├── constants/
│   │   │   ├── utils/
│   │   │   └── rules/
│   │   └── ...
│   └── supabase/
│       ├── src/
│       │   ├── client.ts
│       │   ├── types.ts
│       │   └── ...
│       └── ...
│
├── supabase/
│   ├── migrations/
│   ├── functions/
│   ├── seed.sql
│   └── config.toml
│
├── docs/
│   ├── PRODUCT_REQUIREMENTS.md
│   ├── DATABASE.md
│   ├── SECURITY.md
│   ├── API_AND_FUNCTIONS.md
│   └── ROADMAP.md
│
├── .env.example
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── tsconfig.base.json
└── README.md
```

A estrutura pode ser ajustada se o repositório já possuir convenções
consolidadas. A separação lógica entre aplicações e pacotes
compartilhados deve ser preservada.

### 5.2 Responsabilidades

**Web** - Descoberta de partidas. - Mapa e busca. - Criação e
administração de partidas. - Perfil e rankings. - Painel
administrativo. - Experiência responsiva e instalável como PWA, se
desejado.

**Mobile** - Descoberta de partidas. - Geolocalização sob demanda. -
Inscrição e cancelamento. - Check-in. - Acompanhamento da partida. -
Registro de eventos por usuários autorizados. - Perfil, histórico e
notificações push.

**Supabase** - Persistência dos dados. - Autenticação. - Autorização com
RLS. - Armazenamento de fotos. - Realtime para atualizações. - Edge
Functions para operações privilegiadas.

### 5.3 Fluxo de comunicação

``` text
React Web ──────────────┐
                       │
                       ├── Supabase Client ── Supabase Auth
                       │                    ├─ PostgreSQL + RLS
React Native ──────────┘                    ├─ Storage
                                            ├─ Realtime
                                            └─ Edge Functions
```

Os clientes web e mobile devem consumir o mesmo projeto Supabase e
compartilhar as mesmas regras de negócio no banco e nas funções
server-side.

------------------------------------------------------------------------

## 6. Identidade visual e UX

### Direção visual

Interface esportiva moderna, com predominância de preto, branco e verde.
O tema padrão será dark.

Paleta inicial:

  Token              Cor         Uso
  ------------------ ----------- -----------------------
  `background`       `#101713`   Fundo principal
  `surface`          `#1B2B22`   Cards e superfícies
  `primary`          `#20C875`   Ações principais
  `primary-hover`    `#18A862`   Hover e interação
  `text-primary`     `#FFFFFF`   Texto principal
  `text-secondary`   `#A8B5AC`   Texto secundário
  `border`           `#304238`   Bordas
  `danger`           `#EF4444`   Erros e cancelamentos
  `warning`          `#F59E0B`   Alertas

### Princípios de interface

-   Mobile-first.
-   Navegação simples.
-   Cards com cantos arredondados.
-   Tipografia legível.
-   Verde reservado principalmente para ações e estados positivos.
-   Contraste adequado e acessibilidade.
-   Feedback claro em ações críticas.
-   Skeletons ou indicadores de carregamento.
-   Estados vazios com orientação para próxima ação.
-   Não depender somente de cores para comunicar status.

### Navegação principal

**Mobile** - Início. - Explorar. - Criar partida. - Ranking. - Perfil.

**Web** - Início. - Explorar partidas. - Criar partida. - Minhas
partidas. - Rankings. - Perfil. - Administração, conforme permissão.

------------------------------------------------------------------------

## 7. Especificação funcional por módulo

### 7.1 Cadastro e autenticação

Funcionalidades: - Cadastro por e-mail e senha. - Login e logout. -
Recuperação de senha. - Verificação de e-mail, conforme configuração do
Auth. - Perfil com nome, apelido, foto, cidade e bairro. - Posição
preferida. - Pé dominante. - Nível técnico autodeclarado. - Preferências
de privacidade.

Papéis: - `player`: jogador. - `organizer`: organizador, além de
jogador. - `admin`: administrador da plataforma.

Um usuário pode organizar partidas sem deixar de ser jogador. Evitar
modelar papéis como uma condição mutuamente exclusiva se isso limitar o
produto.

### 7.2 Descoberta de partidas

A busca deve oferecer: - Mapa interativo. - Visualização em lista. -
Cidade e bairro. - Raio de distância. - Data e faixa de horário. -
Modalidade. - Nível técnico. - Vagas disponíveis. - Partidas públicas.

Modalidades iniciais: - Society. - Futsal. - Campo. - Areia.

Cada resultado deve exibir: - Nome da partida. - Data e horário. - Local
ou região. - Modalidade. - Quantidade de vagas. - Valor, se houver. -
Nível técnico. - Organizador. - Status.

Não expor endereço exato de partidas privadas para usuários não
autorizados.

### 7.3 Locais esportivos

Um local deve conter: - Nome. - Endereço. - Cidade e bairro. - Latitude
e longitude. - Tipo de espaço. - Informações opcionais de contato. -
Criador ou fonte do cadastro. - Status de moderação.

Permitir que organizadores selecionem um local existente ou cadastrem um
novo, sujeito a moderação quando necessário.

### 7.4 Criação e gerenciamento de partidas

Campos: - Nome. - Descrição. - Modalidade. - Local. - Data. - Horário
inicial e final. - Limite de participantes. - Nível técnico. - Valor
opcional por participante. - Visibilidade pública ou privada. - Método
de formação dos times. - Regras ou observações.

Regras: - Não permitir limite de participantes inválido. - Não permitir
partidas em datas passadas, salvo fluxo administrativo específico. -
Impedir inscrições duplicadas. - Controlar vagas de forma
transacional. - Permitir lista de espera. - Permitir cancelamento pelo
organizador. - Notificar inscritos quando houver alterações
relevantes. - Compartilhar link de convite. - Registrar alterações
importantes em auditoria.

### 7.5 Inscrições e presença

Estados de inscrição: - `confirmed` - `waitlisted` - `cancelled` -
`checked_in` - `no_show`

A inscrição e a promoção da lista de espera devem ser implementadas de
forma transacional no PostgreSQL, evitando exceder a capacidade quando
duas pessoas tentarem ocupar a última vaga simultaneamente.

O check-in deve ser uma ação distinta da confirmação de presença. Apenas
jogadores com check-in ou presença validada devem compor estatísticas de
participação.

### 7.6 Formação dos times

Métodos: - Sorteio aleatório. - Ordem de chegada/check-in. - Divisão
manual.

Requisitos: - Configurar quantidade de jogadores por time. - Considerar
somente participantes elegíveis. - Não duplicar jogadores entre
equipes. - Permitir capitães. - Permitir movimentação manual antes do
início. - Registrar o método usado. - Salvar o resultado do sorteio. -
Permitir novo sorteio somente a quem tiver permissão.

Balanceamento por nível técnico pode ser uma opção futura ou
experimental. No MVP, manter o sorteio aleatório simples e previsível,
com possibilidade de divisão manual.

### 7.7 Súmula e eventos

Tipos iniciais de evento: - `goal` - `assist` - `own_goal` - `nutmeg` -
`nutmeg_suffered` - `save`

Cada evento deve guardar: - Partida. - Tipo. - Jogador relacionado. -
Jogador secundário, quando aplicável. - Time, quando aplicável. - Minuto
ou ordem do evento, se informado. - Autor do registro. - Data de
criação. - Status de validação, se implementado.

O registro deve permitir correção e exclusão por usuários autorizados,
sempre com trilha de auditoria.

### 7.8 Resultado e estatísticas

Resultado: - Placar por equipe. - Vencedor, empate ou partida sem
resultado. - Status final da partida. - Usuário que finalizou. - Data de
finalização.

Estatísticas: - Partidas disputadas. - Gols. - Assistências. - Gols
contra. - Vitórias. - Derrotas. - Empates. - Aproveitamento. - Canetas
aplicadas. - Canetas sofridas. - Defesas. - Média de gols por partida.

Definir claramente os denominadores. Exemplo: aproveitamento = pontos
conquistados / pontos possíveis, considerando vitória = 3, empate = 1 e
derrota = 0. Exibir a quantidade de partidas da amostra para evitar
interpretações enganosas.

As estatísticas devem ser derivadas de partidas finalizadas e eventos
válidos. Não aceitar que o cliente envie diretamente totais consolidados
como fonte confiável.

### 7.9 Rankings

Rankings iniciais: - Artilharia. - Assistências. - Vitórias. - Melhor
aproveitamento. - Canetas. - Defesas.

Filtros: - Cidade. - Período. - Modalidade. - Temporada, quando existir.

Aplicar critérios mínimos de participação quando necessário para
rankings de eficiência. Separar rankings por volume absoluto e por
média/aproveitamento.

### 7.10 Administração e moderação

Painel administrativo: - Gerenciar usuários. - Suspender ou reativar
contas. - Consultar denúncias. - Moderar locais. - Moderar partidas. -
Consultar auditoria. - Corrigir resultados com justificativa. -
Acompanhar métricas de utilização.

A autorização administrativa deve ser validada no servidor/banco. Não
confiar em um campo de perfil editável pelo próprio usuário.

------------------------------------------------------------------------

## 8. Modelo de dados inicial

O modelo abaixo é uma base para as migrations. Ajustar nomes e detalhes
após validar as regras, mantendo integridade referencial e histórico.

### Tabelas

  Tabela                 Responsabilidade
  ---------------------- ----------------------------------------
  `profiles`             Dados públicos e esportivos do usuário
  `cities`               Cidades suportadas
  `venues`               Campos e arenas
  `matches`              Partidas
  `match_participants`   Inscrições, presença e check-in
  `teams`                Equipes de uma partida
  `team_members`         Relação entre jogadores e equipes
  `match_events`         Eventos da súmula
  `match_results`        Resultado final
  `player_statistics`    Projeção/consolidação de estatísticas
  `achievements`         Catálogo de conquistas
  `user_achievements`    Conquistas obtidas
  `reports`              Denúncias
  `notifications`        Notificações
  `audit_logs`           Auditoria de operações relevantes

### Campos essenciais sugeridos

**profiles** - `id UUID PRIMARY KEY REFERENCES auth.users(id)` -
`display_name` - `username UNIQUE` - `avatar_path` - `city_id` -
`neighborhood` - `preferred_position` - `dominant_foot` -
`skill_level` - `bio` - `visibility` - `created_at` - `updated_at`

**cities** - `id UUID PRIMARY KEY` - `name` - `state_code` -
`country_code` - `slug` - `created_at`

**venues** - `id UUID PRIMARY KEY` - `name` - `description` -
`address` - `neighborhood` - `city_id` - `latitude` - `longitude` -
`venue_type` - `created_by` - `moderation_status` - `created_at` -
`updated_at`

**matches** - `id UUID PRIMARY KEY` - `organizer_id` - `venue_id` -
`title` - `description` - `modality` - `starts_at TIMESTAMPTZ` -
`ends_at TIMESTAMPTZ` - `capacity` - `skill_level` - `price_amount` -
`currency` - `visibility` - `status` - `team_formation_method` -
`created_at` - `updated_at`

**match_participants** - `id UUID PRIMARY KEY` - `match_id` -
`user_id` - `registration_status` - `registered_at` - `check_in_at` -
`checked_in_by` - `queue_position` - `created_at` - `updated_at`

Criar restrição única para `(match_id, user_id)`.

**teams** - `id UUID PRIMARY KEY` - `match_id` - `name` - `color` -
`captain_id` - `created_at`

**team_members** - `id UUID PRIMARY KEY` - `team_id` - `match_id` -
`user_id` - `position` - `created_at`

Criar restrição única que impeça o mesmo jogador de estar em mais de um
time na mesma partida.

**match_events** - `id UUID PRIMARY KEY` - `match_id` - `team_id` -
`event_type` - `player_id` - `secondary_player_id` - `minute` -
`created_by` - `status` - `created_at` - `updated_at`

**match_results** - `id UUID PRIMARY KEY` - `match_id UNIQUE` -
`home_team_id` - `away_team_id` - `home_score` - `away_score` -
`winner_team_id` - `finalized_by` - `finalized_at`

**audit_logs** - `id UUID PRIMARY KEY` - `actor_id` - `entity_type` -
`entity_id` - `action` - `old_values JSONB` - `new_values JSONB` -
`created_at`

### Decisões de modelagem

-   Utilizar UUID como identificador.
-   Usar `TIMESTAMPTZ` para datas e horários.
-   Guardar dinheiro em unidade monetária mínima inteira (por exemplo,
    centavos), evitando `float`.
-   Criar índices para filtros frequentes.
-   Usar constraints para regras que o banco pode garantir.
-   Não armazenar dados derivados sem estratégia de atualização e
    reconciliação.
-   Avaliar PostGIS para consultas geográficas por raio e distância.
-   Não armazenar localização contínua dos jogadores.

### Geolocalização

Para a descoberta por proximidade: - Preferir PostGIS com
`geography(Point, 4326)` e índice GiST, se disponível no projeto
Supabase. - Caso não seja adotado PostGIS no primeiro corte, documentar
a limitação e não realizar busca geográfica em escala usando cálculo
ingênuo em toda a tabela. - Guardar coordenadas dos locais esportivos. -
Solicitar localização do usuário somente durante a busca e mediante
permissão. - Não tornar a localização pessoal do jogador pública.

------------------------------------------------------------------------

## 9. Segurança e Supabase

### 9.1 Row Level Security

Ativar RLS em todas as tabelas acessíveis por clientes.

Políticas conceituais: - Usuários podem consultar e atualizar apenas os
campos permitidos de seu próprio perfil. - Partidas públicas podem ser
consultadas por usuários autenticados ou visitantes conforme a política
definida. - Partidas privadas só podem ser vistas por organizador e
participantes autorizados. - Apenas o organizador ou administrador pode
editar dados administrativos da partida. - Apenas usuários autorizados
podem fazer check-in. - Apenas organizador ou administrador pode
registrar/finalizar resultados, conforme regra do produto. - Jogadores
não podem alterar estatísticas consolidadas diretamente. - Apenas
administradores podem executar operações de moderação. - Usuários podem
criar denúncias, mas não editar denúncias de terceiros.

As políticas devem ser testadas com usuários de diferentes papéis. Não
usar apenas testes com a chave `service_role`, pois ela ignora RLS.

### 9.2 Chaves e variáveis de ambiente

No cliente web/mobile, utilizar somente: - Supabase project URL. -
Supabase publishable/anon key, conforme a configuração do projeto.

Nunca disponibilizar: - `service_role`. - Segredos de Edge Functions. -
Credenciais SMTP. - Tokens privados de provedores.

Criar `.env.example` sem valores reais.

### 9.3 Operações transacionais

Operações que envolvam múltiplas alterações ou concorrência devem ser
implementadas como funções PostgreSQL/RPC ou Edge Functions que chamem
operações transacionais.

Casos: - Inscrever usuário e reservar vaga. - Promover usuário da lista
de espera. - Fazer check-in. - Gerar e persistir times. - Finalizar
partida e consolidar resultado. - Recalcular estatísticas.

Não implementar lógica crítica de concorrência somente no cliente com
sequência de chamadas independentes.

### 9.4 Auditoria

Registrar operações sensíveis: - Alteração de resultado. - Exclusão ou
correção de evento. - Mudança de capacidade. - Cancelamento de
partida. - Alteração de participantes por organizador. - Ações
administrativas.

A auditoria deve ser protegida contra alteração por usuários comuns.

### 9.5 LGPD e privacidade

-   Coletar somente dados necessários.
-   Disponibilizar política de privacidade e termos.
-   Permitir solicitação de exclusão de conta e dados, respeitando
    obrigações legais e retenções justificadas.
-   Definir prazos de retenção.
-   Proteger fotos e arquivos.
-   Evitar exposição de e-mail, telefone e endereço pessoal.
-   Explicar finalidade da geolocalização.
-   Permitir controles de visibilidade do perfil.

------------------------------------------------------------------------

## 10. Supabase Realtime e notificações

### Realtime

Utilizar Realtime de forma seletiva para: - Alterações de vagas e
inscrições. - Atualização da lista de participantes. - Check-ins. -
Atualização da súmula durante a partida.

Não assinar indiscriminadamente todas as tabelas. Filtrar por partida e
encerrar subscriptions quando o usuário sair da tela.

### Notificações

MVP: - Notificações dentro do aplicativo. - E-mail para eventos
importantes, se configurado.

Evolução: - Web Push. - Push mobile via Expo Notifications/APNs/FCM.

Eventos: - Inscrição confirmada. - Promoção da lista de espera. -
Partida alterada ou cancelada. - Lembrete da partida. - Resultado
publicado.

Não assumir que Realtime substitui um sistema de notificações
persistentes. Salvar notificações relevantes no banco.

------------------------------------------------------------------------

## 11. API, RPC e Edge Functions

Usar Supabase Client para operações comuns protegidas por RLS.

Usar funções PostgreSQL/RPC para transações e regras que exigem
consistência.

Usar Edge Functions para: - Integrações externas. - Envio de
notificações. - Operações com segredos. - Tarefas server-side. -
Processos administrativos específicos.

Endpoints/funções conceituais:

  Operação                   Implementação sugerida
  -------------------------- ------------------------------
  Criar/editar perfil        Supabase Client + RLS
  Listar partidas            Query Supabase + RLS
  Buscar locais próximos     RPC geográfica
  Criar partida              Supabase Client + validação
  Entrar na partida          RPC transacional
  Sair da partida            RPC transacional
  Promover lista de espera   Dentro da transação de saída
  Check-in                   RPC ou Edge Function
  Sortear equipes            RPC ou função transacional
  Registrar evento           Supabase Client + RLS
  Finalizar resultado        RPC transacional
  Consultar estatísticas     Views/RPC
  Enviar push                Edge Function

### Contratos de operações críticas

**Entrar na partida** - Receber `match_id`. - Identificar usuário pela
sessão autenticada. - Validar status da partida. - Validar prazo de
inscrição. - Verificar duplicidade. - Reservar vaga de maneira atômica
ou inserir na lista de espera. - Retornar estado da inscrição e posição
na fila.

**Sortear equipes** - Receber `match_id` e parâmetros permitidos. -
Validar organizador/permissão. - Buscar somente participantes
elegíveis. - Embaralhar no servidor ou em função confiável. - Criar
equipes e membros em transação. - Garantir que nenhum jogador seja
duplicado. - Persistir método e resultado do sorteio.

**Finalizar partida** - Validar permissão. - Validar equipes e placar. -
Impedir finalização duplicada ou definir fluxo explícito de
reabertura. - Persistir resultado. - Atualizar status. - Disparar
consolidação de estatísticas de forma idempotente. - Registrar
auditoria.

------------------------------------------------------------------------

## 12. Estatísticas: regras de cálculo

Definir as regras antes de construir os rankings.

  -----------------------------------------------------------------------
  Métrica                             Regra
  ----------------------------------- -----------------------------------
  Partidas disputadas                 Partidas finalizadas em que o
                                      jogador teve presença validada

  Gols                                Eventos `goal` válidos

  Assistências                        Eventos `assist` válidos

  Gols contra                         Eventos `own_goal` válidos

  Vitórias                            Partidas em que o time do jogador
                                      venceu

  Empates                             Partidas empatadas

  Derrotas                            Partidas em que o time do jogador
                                      perdeu

  Aproveitamento                      Pontos conquistados / pontos
                                      possíveis

  Canetas aplicadas                   Eventos `nutmeg` válidos

  Canetas sofridas                    Eventos `nutmeg_suffered` válidos

  Defesas                             Eventos `save` válidos
  -----------------------------------------------------------------------

Pontos para aproveitamento: - Vitória: 3 pontos. - Empate: 1 ponto. -
Derrota: 0 pontos.

A estatística deve ter uma fonte auditável. A tabela
`player_statistics`, se utilizada, será uma projeção recalculável, não a
fonte primária.

Implementar processo idempotente para recalcular estatísticas de uma
partida e corrigir projeções após alteração de eventos ou resultado.

------------------------------------------------------------------------

## 13. Roadmap técnico

Estimativa inicial: 8 a 10 semanas para um MVP, dependendo da
experiência da equipe, disponibilidade de design e complexidade das
integrações.

### Etapa 1 --- Fundação (semanas 1 e 2)

-   Criar monorepo.
-   Configurar React/Vite.
-   Configurar React Native/Expo.
-   Configurar TypeScript.
-   Configurar Supabase.
-   Criar migrations iniciais.
-   Configurar Auth.
-   Criar perfis.
-   Configurar RLS.
-   Criar tema e componentes básicos.

**Critério de aceite:** usuário consegue se cadastrar, autenticar e
editar o próprio perfil nas aplicações previstas.

### Etapa 2 --- Locais e partidas (semanas 3 e 4)

-   Cadastro e consulta de locais.
-   Mapa web.
-   Mapa mobile.
-   Busca por proximidade.
-   Filtros.
-   Criação e edição de partidas.
-   Partidas públicas e privadas.
-   Link de compartilhamento.

**Critério de aceite:** usuário encontra partidas e organizador consegue
publicar uma partida com local e horário.

### Etapa 3 --- Inscrições e equipes (semanas 5 e 6)

-   Confirmar presença.
-   Cancelar inscrição.
-   Lista de espera.
-   Promoção automática.
-   Check-in.
-   Sorteio.
-   Ordem de chegada.
-   Divisão manual.

**Critério de aceite:** vagas não excedem a capacidade mesmo com
requisições simultâneas e equipes não possuem jogadores duplicados.

### Etapa 4 --- Súmula e estatísticas (semanas 7 e 8)

-   Registro de gols e eventos.
-   Resultado.
-   Finalização de partidas.
-   Perfil esportivo.
-   Estatísticas.
-   Rankings.
-   Histórico.

**Critério de aceite:** estatísticas refletem partidas finalizadas e
podem ser recalculadas de forma consistente.

### Etapa 5 --- Qualidade e publicação (semanas 9 e 10)

-   Testes de autorização e RLS.
-   Testes de regras de negócio.
-   Testes de interface.
-   Ajustes mobile.
-   PWA, se aplicável.
-   Notificações essenciais.
-   Observabilidade e logs.
-   Documentação.
-   Deploy e preparação para lojas, se aplicável.

**Critério de aceite:** fluxo principal testado em web e mobile, sem
falhas críticas conhecidas.

------------------------------------------------------------------------

## 14. Testes obrigatórios

### Regras de negócio

-   Não permitir duas inscrições do mesmo usuário na mesma partida.
-   Não exceder capacidade.
-   Promover corretamente a lista de espera.
-   Não permitir check-in de usuário não inscrito.
-   Não permitir sorteio com participantes inelegíveis.
-   Não permitir jogador em duas equipes na mesma partida.
-   Não permitir edição de partida por usuário sem permissão.
-   Não permitir registro de resultado por usuário não autorizado.
-   Não contar partida não finalizada nas estatísticas.
-   Não duplicar estatísticas ao reprocessar uma partida.

### Segurança

-   Testar RLS com usuário anônimo, jogador, organizador e
    administrador.
-   Tentar ler e editar dados de outro usuário.
-   Tentar acessar partidas privadas sem autorização.
-   Tentar alterar papel de usuário pelo cliente.
-   Testar acesso aos buckets de Storage.
-   Confirmar que `service_role` não aparece em bundles ou variáveis
    públicas.

### Interface

-   Carregamento.
-   Estado vazio.
-   Erro de rede.
-   Sessão expirada.
-   Formulários inválidos.
-   Tela pequena.
-   Acessibilidade básica.
-   Permissão de localização negada.

------------------------------------------------------------------------

## 15. Deploy e ambientes

Manter ambientes separados:

-   Desenvolvimento local.
-   Staging/homologação.
-   Produção.

### Web

Hospedar em plataforma compatível com SPA/React, com variáveis de
ambiente próprias por ambiente.

### Mobile

Utilizar Expo Application Services (EAS) para builds e distribuição de
testes. Preparar configuração de identificadores de pacote, ícones,
splash screen e permissões.

### Supabase

-   Um projeto Supabase para desenvolvimento/staging e outro para
    produção, conforme orçamento e maturidade.
-   Migrations versionadas.
-   Seed de dados fictícios.
-   Backups e política de recuperação.
-   Monitoramento de uso e limites.
-   Revisão de RLS antes de produção.

### Variáveis de ambiente

Exemplo ilustrativo:

``` env
# Web
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=

# Mobile
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=

# Server-side: manter somente em ambiente seguro
SUPABASE_SERVICE_ROLE_KEY=
```

A chave `service_role` não pode ser prefixada como variável pública
(`VITE_` ou `EXPO_PUBLIC_`) nem incluída em aplicações cliente. As
variáveis server-side devem existir apenas no ambiente seguro que
executa funções privilegiadas. Sempre preferir a publishable/anon key no
cliente, protegida por RLS.

------------------------------------------------------------------------

## 16. Critérios gerais de aceite do MVP

O MVP será considerado funcional quando:

-   [ ] Cadastro e autenticação funcionarem.
-   [ ] Perfil esportivo puder ser criado e atualizado.
-   [ ] Usuário encontrar partidas em mapa e lista.
-   [ ] Usuário filtrar partidas por data, local e modalidade.
-   [ ] Organizador criar e editar partidas.
-   [ ] Partidas públicas e privadas respeitarem visibilidade.
-   [ ] Usuário confirmar e cancelar presença.
-   [ ] Lista de espera funcionar corretamente.
-   [ ] Check-in puder ser realizado por pessoa autorizada.
-   [ ] Organizador formar times por três métodos.
-   [ ] Súmula registrar os eventos previstos.
-   [ ] Resultado puder ser finalizado.
-   [ ] Estatísticas individuais forem calculadas corretamente.
-   [ ] Rankings básicos funcionarem.
-   [ ] Painel administrativo permitir moderação.
-   [ ] RLS estiver ativo e testado.
-   [ ] Web e mobile consumirem o mesmo backend.
-   [ ] Aplicações funcionarem em dispositivos móveis.
-   [ ] Documentação e instruções de deploy estiverem atualizadas.

------------------------------------------------------------------------

## 17. Decisões ainda pendentes

Não bloquear a fundação técnica por decisões de marca ou monetização.
Registrar estas questões para validação:

1.  Nome definitivo e domínio.
2.  Cidade piloto.
3.  Partidas públicas exigem login para visualizar ou somente para
    participar?
4.  Partidas privadas serão acessadas por convite/link ou por
    comunidade?
5.  Check-in será feito pelo organizador, por QR Code ou ambos?
6.  Quem poderá registrar eventos da súmula?
7.  Eventos da súmula exigirão confirmação dos jogadores?
8.  Como serão tratados jogadores que abandonam a partida?
9.  Haverá valor por participante no MVP, apenas como informação ou com
    cobrança futura?
10. Qual provedor de mapas/geocodificação será utilizado em produção?

Na ausência de decisão, adotar a alternativa mais simples e segura para
o MVP, documentando a escolha.

------------------------------------------------------------------------

## 18. Primeiro ciclo de implementação solicitado

Ao iniciar o trabalho neste repositório, o Claude Code deve:

1.  Inspecionar arquivos e ferramentas já existentes.
2.  Informar se o repositório está vazio ou possui implementação.
3.  Propor a estrutura do monorepo com `pnpm workspaces`.
4.  Definir versões compatíveis de React, Expo, TypeScript e
    dependências.
5.  Criar os arquivos de configuração e `.env.example`.
6.  Configurar o cliente Supabase compartilhado com tipos gerados.
7.  Criar a primeira migration para `profiles` e estrutura de cidades.
8.  Implementar autenticação e perfil básico na web.
9.  Preparar a base de autenticação no mobile, sem duplicar regras.
10. Implementar e testar RLS antes de avançar para partidas.

**Não implementar todos os módulos no primeiro ciclo.** Finalizar a
fundação, executar testes, documentar decisões e aguardar validação
antes de avançar.

------------------------------------------------------------------------

## 19. Princípio de produto

O principal valor da plataforma é conectar pessoas a partidas reais.

A prioridade de desenvolvimento deve ser:

1.  Encontrar um jogo.
2.  Confirmar presença.
3.  Comparecer e jogar.
4.  Registrar o resultado.
5.  Construir histórico e estatísticas.

Rankings e conquistas são mecanismos de engajamento, mas não devem
comprometer a confiabilidade do fluxo principal.

**Diretriz final:** construir uma plataforma simples de usar, segura por
padrão, preparada para múltiplas cidades e com arquitetura que permita
evoluir sem reescrever o produto.
