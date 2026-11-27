# FUTLY by Techsolv — Especificação do Produto e Plano Técnico

**Versão:** 2.0  
**Status:** Especificação inicial para desenvolvimento  
**Nome do produto:** FUTLY  
**Assinatura institucional:** by Techsolv  
**Stack:** React + React Native + TypeScript + Supabase + Asaas

---

## 1. Visão do produto

O **FUTLY** é uma plataforma para descoberta, organização e gestão de partidas de futebol recreativo. O objetivo é conectar pessoas que querem jogar, facilitar a criação de partidas abertas ou privadas e transformar a experiência em um histórico esportivo individual e coletivo.

O produto deve funcionar como uma rede de partidas locais: qualquer usuário pode encontrar jogos próximos, consultar informações, solicitar participação e acompanhar resultados e estatísticas.

### Proposta de valor

- Encontrar partidas de futebol próximas por mapa e filtros.
- Criar jogos com local, data, horário, modalidade, limite de jogadores e regras.
- Confirmar presença e acompanhar vagas disponíveis.
- Montar times por sorteio ou ordem de chegada.
- Registrar gols, assistências e eventos da partida.
- Construir histórico e estatísticas por jogador.
- Oferecer recursos premium por assinatura ou compra, com pagamentos processados pelo Asaas.

## 2. Modelo de negócio: Freemium

O FUTLY deve adotar uma estratégia Freemium. A camada gratuita permite que a comunidade cresça e que o usuário participe da experiência central. Recursos avançados são liberados por planos pagos.

A matriz abaixo é uma proposta inicial e deve ser parametrizável no banco de dados, evitando regras comerciais fixas no código.

| Recurso | Gratuito | FUTLY PRO |
|---|---:|---:|
| Criar conta e perfil de jogador | Sim | Sim |
| Explorar partidas no mapa | Sim | Sim |
| Participar/confirmar presença em partidas | Sim | Sim |
| Criar partidas | Limite mensal configurável | Limite ampliado ou ilimitado |
| Sorteio de times | Sim | Sim |
| Montagem por ordem de chegada | Sim | Sim |
| Registrar placar e gols | Sim | Sim |
| Estatísticas básicas pessoais | Sim | Sim |
| Histórico completo de partidas | Limitado | Completo |
| Estatísticas avançadas e evolução | Não | Sim |
| Ranking e comparativos por período | Básico ou não | Sim |
| Relatórios de desempenho | Não | Sim |
| Criar ligas/competições privadas | Não | Sim |
| Gestão avançada de elenco e convidados | Não | Sim |
| Personalização de perfil e cartões de jogador | Básica | Avançada |
| Exportar estatísticas | Não | Sim |

**Importante:** não bloquear funções essenciais à participação em jogos. O usuário gratuito deve conseguir descobrir partidas, confirmar presença e jogar. O paywall deve incidir principalmente sobre conveniência, gestão avançada, personalização e análise de desempenho.

### Planos sugeridos

- **Free:** acesso básico e gratuito.
- **PRO Mensal:** cobrança recorrente mensal.
- **PRO Anual:** cobrança recorrente anual com desconto.
- **Passe avulso (opcional):** compra pontual de um recurso premium específico, caso haja demanda validada.

Os valores não devem ser definidos nesta especificação. Criar uma tela administrativa para configurar nome, preço, periodicidade, descrição, benefícios, status e ordem de exibição dos planos.

### Regras de acesso

- A assinatura deve ter status próprio: `pending`, `active`, `past_due`, `canceled`, `expired` ou `refunded`, conforme o ciclo de cobrança e a política comercial.
- O acesso PRO é concedido somente após confirmação confiável do pagamento.
- Em cancelamento, definir se o benefício permanece até o fim do período já pago (`current_period_end`).
- Em inadimplência, aplicar período de tolerância configurável; após esse prazo, remover os benefícios premium.
- O sistema deve manter histórico de alterações e pagamentos.
- O usuário deve conseguir consultar plano atual, próxima cobrança, histórico e link de pagamento/gerenciamento quando aplicável.

## 3. Integração de pagamentos — Asaas

### 3.1 Objetivo

Utilizar o **Asaas** como provedor de cobrança do FUTLY, inicialmente para assinaturas PRO. A integração deve suportar Pix e cartão de crédito conforme os recursos habilitados na conta Asaas e as modalidades de checkout escolhidas.

Documentação oficial:
- Visão geral da API: https://docs.asaas.com/docs/visao-geral
- Asaas Checkout: https://docs.asaas.com/docs/checkout-asaas
- Introdução ao Checkout: https://docs.asaas.com/docs/introdu%C3%A7%C3%A3o-1
- Sandbox: https://docs.asaas.com/docs/sandbox

### 3.2 Arquitetura segura

**Toda comunicação com a API Asaas deve ocorrer no backend**, preferencialmente por Supabase Edge Functions. Nunca colocar a API Key do Asaas no React, React Native, aplicativo compilado, variáveis públicas ou qualquer código entregue ao cliente.

Segredos necessários:
- `ASAAS_API_KEY`
- `ASAAS_BASE_URL` (Sandbox ou Produção)
- `ASAAS_WEBHOOK_TOKEN` (segredo de autenticação/verificação configurado para o webhook)
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (somente em ambiente seguro de Edge Functions; nunca no cliente)

Separar completamente Sandbox e Produção. Desenvolver e homologar no Sandbox antes de ativar cobranças reais.

### 3.3 Fluxo de contratação

1. Usuário autenticado seleciona o plano PRO.
2. Frontend chama a Edge Function `create-asaas-checkout`, enviando apenas o identificador interno do plano.
3. Backend valida o usuário, consulta preço e periodicidade diretamente no banco e verifica se já existe assinatura ativa ou checkout pendente.
4. Backend cria ou recupera o cliente no Asaas, mantendo o vínculo entre `user_id` e `asaas_customer_id`.
5. Backend cria a sessão de Checkout ou assinatura conforme a modalidade definida.
6. Backend salva a tentativa de contratação e os identificadores externos retornados.
7. Frontend recebe somente a URL de checkout e redireciona o usuário.
8. Após a jornada, o usuário retorna ao FUTLY, mas o retorno do navegador **não concede acesso premium**.
9. O Asaas envia o evento de webhook para a Edge Function `asaas-webhook`.
10. Backend valida a autenticidade do webhook, registra o evento, processa-o de forma idempotente e atualiza pagamento/assinatura.
11. A aplicação passa a reconhecer o usuário como PRO após a confirmação do evento válido.

### 3.4 Webhooks e conciliação

O webhook é a fonte primária para atualização do status financeiro. Não confiar em query string, callback de sucesso, estado local do aplicativo ou resposta inicial de criação do checkout como confirmação de pagamento.

Implementar:
- Validação do token/segredo do webhook conforme configuração e documentação vigente do Asaas.
- Registro do payload recebido para auditoria, com minimização de dados pessoais e proteção de informações sensíveis.
- Idempotência pelo identificador único do evento (`id`), pois o Asaas pode reenviar notificações.
- Processamento transacional: registrar evento, atualizar cobrança/assinatura e conceder/remover entitlement de forma consistente.
- Resposta HTTP adequada e rápida; tarefas demoradas devem ser desacopladas quando necessário.
- Política de retry e monitoramento de eventos com falha.
- Rotina periódica de conciliação entre registros internos e status consultado na API Asaas, para recuperação de eventos perdidos.

Eventos a mapear conforme o produto Asaas adotado:
- Eventos de Checkout, como `CHECKOUT_CREATED`, `CHECKOUT_PAID`, `CHECKOUT_CANCELED` e `CHECKOUT_EXPIRED`.
- Eventos de cobrança, incluindo confirmação/recebimento, estorno e chargeback.
- Eventos de assinatura, incluindo criação, atualização, cancelamento e alterações de cobrança.

A lista exata de eventos e os campos do payload devem ser confirmados na documentação da modalidade escolhida antes da implementação.

### 3.5 Edge Functions sugeridas

| Função | Responsabilidade |
|---|---|
| `create-asaas-checkout` | Validar usuário/plano e criar checkout ou assinatura |
| `asaas-webhook` | Receber, validar e processar eventos Asaas |
| `get-billing-status` | Retornar plano, status e período de acesso do usuário autenticado |
| `cancel-subscription` | Solicitar cancelamento conforme regras comerciais |
| `reconcile-asaas` | Rotina administrativa de conciliação, protegida e agendada |

### 3.6 Tabelas de pagamentos

**`billing_plans`**
- `id`
- `code` (ex.: `free`, `pro_monthly`, `pro_yearly`)
- `name`
- `description`
- `price_cents`
- `currency`
- `billing_cycle` (`monthly`, `yearly`, `one_time`)
- `asaas_product_id` (opcional, se utilizado)
- `features` (JSONB ou relação normalizada)
- `is_active`
- `created_at`, `updated_at`

**`asaas_customers`**
- `id`
- `user_id`
- `asaas_customer_id`
- `created_at`, `updated_at`

**`subscriptions`**
- `id`
- `user_id`
- `plan_id`
- `provider` (inicialmente `asaas`)
- `provider_subscription_id`
- `status`
- `current_period_start`
- `current_period_end`
- `cancel_at_period_end`
- `canceled_at`
- `created_at`, `updated_at`

**`payments`**
- `id`
- `user_id`
- `subscription_id` (nullable para compra avulsa)
- `provider`
- `provider_payment_id`
- `provider_checkout_id`
- `amount_cents`
- `currency`
- `status`
- `payment_method`
- `paid_at`
- `due_date`
- `created_at`, `updated_at`

**`payment_webhook_events`**
- `id`
- `provider_event_id` (unique)
- `event_type`
- `provider_object_id`
- `processing_status`
- `payload` (JSONB com acesso restrito e retenção definida)
- `received_at`
- `processed_at`
- `error_message`

**`user_entitlements`**
- `id`
- `user_id`
- `feature_key`
- `source_type` (plano, compra avulsa, concessão administrativa)
- `source_id`
- `starts_at`
- `expires_at`
- `status`
- `created_at`

O acesso premium deve ser verificado a partir de `user_entitlements` ou de uma função SQL segura que consolide os direitos vigentes. Não usar apenas um campo `is_pro` enviado pelo cliente.

### 3.7 Segurança financeira

- API Key do Asaas somente em secret manager/variáveis secretas das Edge Functions.
- Nunca armazenar dados completos de cartão, CVV ou credenciais de pagamento.
- Preferir checkout hospedado pelo Asaas para reduzir o escopo de tratamento de dados de cartão.
- Não confiar em preço, desconto, plano ou `user_id` enviados pelo frontend; resolver esses dados no backend.
- Aplicar rate limit e autenticação nas funções de criação de checkout e cancelamento.
- Registrar logs sem expor tokens, documentos, dados de cartão ou payloads desnecessários.
- Proteger endpoints administrativos com autorização específica.
- Tratar estorno, chargeback, cancelamento e inadimplência para revogar ou ajustar benefícios.
- Exibir termos, política de cancelamento, renovação e cobrança antes da contratação.

## 4. Funcionalidades do produto

### 4.1 Cadastro e perfil
- Cadastro por e-mail e senha; considerar login social futuramente.
- Recuperação de senha e verificação de e-mail.
- Perfil com nome público, foto, cidade/região, posição preferida e perna dominante (opcionais).
- Preferências de privacidade e notificações.
- Apelido público distinto do nome legal, quando aplicável.

### 4.2 Mapa e descoberta de partidas
- Mapa com partidas abertas próximas.
- Lista alternativa com filtros por data, horário, distância, modalidade, nível e vagas.
- Detalhes da partida: local, endereço, organizador, data/hora, duração estimada, tipo de campo, valor de participação se houver, regras e número de vagas.
- Localização precisa do campo somente quando necessária; evitar expor endereço residencial de usuários.
- Integração inicial: Leaflet + OpenStreetMap no web; solução de mapas compatível com Expo/React Native no app.
- Geocodificação e limites de uso devem respeitar os termos do provedor de mapas.

### 4.3 Criação e gestão de partidas
- Criar partida pública, privada ou por convite.
- Definir local, data, horário, quantidade de jogadores, formato (ex.: 5x5, 7x7, 11x11), modalidade e observações.
- Definir lista de espera e regras para desistência.
- Confirmar presença, cancelar presença e acompanhar vagas.
- Notificações de confirmação, alteração, cancelamento e lembrete.
- Permissões por papel: organizador, participante e administrador.

### 4.4 Formação de times
- Sorteio automático entre participantes confirmados.
- Distribuição manual pelo organizador.
- Formação por ordem de chegada, conforme horário de confirmação.
- Reorganização de times com registro de alterações.
- Evitar prometer balanceamento por habilidade no MVP; deixar como evolução.

### 4.5 Súmula e eventos da partida
- Iniciar/finalizar partida.
- Registrar placar por equipe.
- Registrar gols por jogador, assistências e eventos configuráveis.
- Registrar eventos recreativos, como “entre as pernas”, sem tratar como estatística oficial.
- Permitir correção pelo organizador, mantendo trilha de auditoria.
- Participantes podem sinalizar divergência; organizador ou moderador valida.
- Partida finalizada gera estatísticas após validação conforme regra do produto.

### 4.6 Estatísticas
- Jogos disputados, vitórias, empates e derrotas.
- Gols e assistências.
- Participação por período.
- Aproveitamento e sequência recente.
- Rankings por região, grupo ou competição, com critérios transparentes.
- Recursos avançados e relatórios completos podem ser exclusivos do PRO.

### 4.7 Notificações
- Push notifications no React Native.
- Notificações in-app.
- E-mail transacional para eventos essenciais.
- Preferências configuráveis pelo usuário.
- Não enviar notificações promocionais sem base legal e opção de descadastro aplicável.

### 4.8 Administração
- Gerenciar usuários, partidas, denúncias e locais.
- Moderar conteúdo e suspender contas conforme política.
- Gerenciar planos, preços, benefícios e cupons.
- Consultar assinaturas, pagamentos e eventos de webhook.
- Visualizar métricas de crescimento, conversão, churn e uso.
- Toda ação administrativa deve gerar auditoria.

## 5. Stack e arquitetura

### Frontend web
- React + Vite + TypeScript.
- Tailwind CSS.
- React Router.
- TanStack Query para cache e sincronização de dados.
- React Hook Form + Zod para formulários e validação.
- Leaflet + OpenStreetMap para mapa web.

### Aplicativo mobile
- React Native + Expo + TypeScript.
- Expo Router.
- React Native Maps ou alternativa compatível com o provedor escolhido.
- Expo Notifications.
- Compartilhamento de links/deep links para convites e retorno do checkout.

### Backend e dados
- Supabase PostgreSQL.
- Supabase Auth.
- Supabase Row Level Security (RLS).
- Supabase Storage para fotos e imagens.
- Supabase Realtime para atualizações de vagas, presença e placar.
- Supabase Edge Functions para regras sensíveis, integração Asaas e tarefas privilegiadas.

### Organização do repositório

Monorepo com PNPM:

```text
futly/
  apps/
    web/                 # React + Vite
    mobile/              # React Native + Expo
  packages/
    ui/                  # Componentes compartilhados quando viável
    types/               # Tipos e contratos
    validation/          # Schemas Zod
    config/              # Configurações compartilhadas
  supabase/
    migrations/
    functions/
      create-asaas-checkout/
      asaas-webhook/
      get-billing-status/
      cancel-subscription/
      reconcile-asaas/
  docs/
    product/
    architecture/
  package.json
  pnpm-workspace.yaml
```

Não forçar compartilhamento de componentes que dependam de APIs específicas do navegador ou do dispositivo. Compartilhar tipos, validações, regras de domínio e tokens visuais sempre que possível.

## 6. Modelo de dados principal

Tabelas sugeridas:

- `profiles`
- `player_preferences`
- `venues`
- `matches`
- `match_participants`
- `teams`
- `team_members`
- `match_events`
- `player_statistics` (derivada ou materializada)
- `notifications`
- `reports`
- `billing_plans`
- `asaas_customers`
- `subscriptions`
- `payments`
- `payment_webhook_events`
- `user_entitlements`
- `admin_audit_logs`

Usar UUID como chave primária, timestamps em UTC e campos geográficos com PostGIS quando habilitado. Criar índices para busca por localização, data/hora, status da partida e relações de participação.

## 7. Segurança, privacidade e LGPD

- Aplicar RLS em todas as tabelas acessíveis pelo cliente.
- Usuário só pode alterar seus próprios dados e sua presença, respeitando as regras da partida.
- Organizador pode gerenciar partidas que criou, dentro das permissões estabelecidas.
- Operações administrativas e financeiras somente via backend com autorização explícita.
- Não expor `service_role` nem chaves privadas em aplicações cliente.
- Minimizar coleta de dados pessoais e definir finalidade, retenção e descarte.
- Disponibilizar política de privacidade, termos de uso e canal para solicitações do titular.
- Definir política de denúncia, bloqueio e moderação.
- Registrar trilha de auditoria para mudanças de placar, estatísticas e pagamentos.
- Proteger dados de localização; solicitar permissão apenas quando o usuário utilizar recursos que dependam dela.
- Planejar controles de segurança, backup e resposta a incidentes.

## 8. Regras de negócio importantes

1. Uma partida não pode exceder o limite de participantes definido pelo organizador.
2. A confirmação deve respeitar vagas e lista de espera.
3. Cancelamentos devem atualizar disponibilidade em tempo real.
4. Apenas organizador ou usuário autorizado pode registrar/editar súmula.
5. Estatísticas devem ser recalculáveis a partir dos eventos validados.
6. Um usuário não pode confirmar presença duas vezes na mesma partida.
7. O acesso PRO deve ser validado no backend/banco, nunca somente na interface.
8. Pagamento pendente não libera benefício.
9. Webhook repetido não pode duplicar pagamento nem período de assinatura.
10. Estorno, chargeback, cancelamento e inadimplência devem atualizar o entitlement conforme política.
11. Mudanças de preço não devem alterar retroativamente cobranças já criadas.
12. Toda regra de limite do plano deve ser aplicada no backend, mesmo que a interface esconda ou desabilite o recurso.

## 9. Experiência visual e identidade

- Estilo esportivo, moderno e tecnológico.
- Tema escuro como padrão.
- Paleta principal: preto/grafite, branco e verde vibrante.
- Contraste alto, tipografia legível e foco em uso rápido durante atividades esportivas.
- Interface responsiva para web e mobile.
- Componentes: cards de partidas, mapa, lista de presença, escalação, placar, perfil, estatísticas e paywall.
- Marca: **FUTLY**; assinatura institucional: **by Techsolv**.
- Evitar aparência excessivamente corporativa; priorizar linguagem visual de comunidade esportiva.

## 10. Roadmap sugerido

### Fase 1 — Fundação
- Monorepo e pipelines.
- Supabase, ambientes e migrations.
- Autenticação, perfil e RLS.
- Design system e navegação web/mobile.

### Fase 2 — Partidas
- Cadastro de locais.
- Mapa e busca.
- Criação e edição de partidas.
- Confirmação de presença e lista de espera.
- Notificações essenciais.

### Fase 3 — Jogo e estatísticas
- Sorteio e montagem de times.
- Súmula e placar.
- Eventos por jogador.
- Histórico e estatísticas básicas.

### Fase 4 — Monetização
- Cadastro administrativo de planos e benefícios.
- Integração Asaas no Sandbox.
- Checkout e assinaturas.
- Webhooks idempotentes.
- Entitlements e bloqueio/liberação de recursos.
- Cancelamento, inadimplência, estorno e conciliação.
- Homologação de ponta a ponta.

### Fase 5 — Lançamento
- Testes de segurança e carga.
- Testes em dispositivos reais.
- Termos, privacidade e suporte.
- Monitoramento e analytics.
- Publicação web e distribuição mobile.

Estimativa inicial: **8 a 12 semanas**, dependendo do tamanho da equipe, nível de acabamento e escopo final da integração financeira. A monetização pode ser lançada após validar a experiência central com usuários reais.

## 11. Critérios de aceite do MVP

- Usuário consegue criar conta, entrar e editar perfil.
- Usuário consegue localizar partidas no mapa e em lista.
- Usuário consegue criar partida e definir vagas.
- Participantes conseguem confirmar/cancelar presença.
- Organizador consegue sortear times ou montar por ordem de chegada.
- Organizador consegue registrar placar e eventos por jogador.
- Histórico e estatísticas básicas são atualizados corretamente.
- Regras de acesso são aplicadas no backend com RLS.
- O plano Free funciona sem contratação.
- O usuário consegue iniciar uma contratação PRO via Asaas Sandbox.
- O sistema só libera PRO após webhook válido de pagamento confirmado.
- Eventos duplicados não geram duplicidade de cobrança, assinatura ou entitlement.
- Cancelamento, expiração, estorno e inadimplência são tratados.
- Nenhuma chave privada do Asaas ou Supabase é exposta no cliente.

## 12. Estratégia de testes da integração Asaas

Executar no Sandbox:
1. Criar cliente e checkout/assinatura.
2. Testar Pix e cartão, conforme modalidades escolhidas.
3. Testar pagamento aprovado, pendente, expirado e cancelado.
4. Reenviar o mesmo webhook e confirmar idempotência.
5. Simular cancelamento de assinatura.
6. Testar falha de cobrança recorrente e período de tolerância.
7. Testar estorno/chargeback, quando suportado no cenário de homologação.
8. Testar indisponibilidade temporária e reprocessamento.
9. Validar conciliação e logs.
10. Confirmar que o acesso premium nunca é concedido apenas pelo redirecionamento do checkout.

## 13. Sequência recomendada para iniciar com Claude Code

1. Ler esta especificação e gerar um plano técnico dividido em entregas pequenas.
2. Criar o monorepo PNPM com `apps/web`, `apps/mobile`, `packages` e `supabase`.
3. Configurar TypeScript, lint, formatação, testes e variáveis de ambiente.
4. Criar migrations iniciais e políticas RLS.
5. Implementar autenticação e perfil.
6. Implementar partidas, mapa, presença e formação de times.
7. Implementar súmula, histórico e estatísticas.
8. Implementar planos e entitlements sem integração financeira inicialmente.
9. Integrar Asaas em Sandbox por Edge Functions.
10. Criar testes automatizados para webhook, idempotência e regras de acesso.
11. Homologar todos os cenários antes de configurar credenciais de Produção.

**Diretriz de implementação:** priorizar segurança, consistência transacional e experiência mobile. Não implementar regras de pagamento no frontend e não liberar funcionalidades premium com base em parâmetros manipuláveis pelo usuário.
