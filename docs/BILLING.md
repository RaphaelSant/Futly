# Cobrança (Asaas) — configuração e homologação

O FUTLY vende o PRO pelo **Asaas Checkout** (página hospedada pelo Asaas) **só por Pix avulso**:
cada pagamento libera 1 mês ou 1 ano de PRO, sem renovação automática (decisão 46). O checkout do
Asaas só aceita cartão em cobrança recorrente, e Pix só como cobrança avulsa (`DETACHED`). Toda chamada ao Asaas acontece nas Edge Functions; a chave da API
nunca vai para o web ou o app. O acesso PRO só é liberado quando o **webhook** confirma o
pagamento.

## Componentes

| Peça                        | O que faz                                                                                     |
| --------------------------- | --------------------------------------------------------------------------------------------- |
| `billing_plans`             | Planos e preços (editáveis em `/admin/planos`). Preço é copiado para a tentativa de checkout. |
| `create-asaas-checkout`     | Valida o usuário e o plano no servidor, cria o checkout e devolve só a URL.                   |
| `asaas-webhook`             | Valida o header `asaas-access-token`, grava o evento uma vez e processa.                      |
| `process_asaas_event` (SQL) | Processamento transacional e idempotente; concede/remove o PRO.                               |
| `cancel-subscription`       | Só para assinaturas recorrentes (não vendidas hoje); o PRO segue até o fim do período.        |
| `reconcile-asaas`           | Reprocessa falhas, confere assinaturas no Asaas e expira períodos.                            |
| `user_entitlements`         | Fonte do "é PRO?" (`private.has_entitlement`).                                                |

## Regras

- **PRO só com pagamento confirmado** (`PAYMENT_CONFIRMED`/`PAYMENT_RECEIVED`). O retorno do
  navegador (`/planos?checkout=sucesso`) só mostra "aguardando confirmação".
- **Ordem dos eventos não é garantida.** Um pagamento que chega antes do vínculo do cliente fica
  como `failed` e é reprocessado quando o `CHECKOUT_PAID` chega ou na conciliação.
- **Idempotência:** `provider_event_id` é único; reprocessar um evento tratado não muda nada.
- **Pix avulso:** cada cobrança paga cria um período (`subscriptions` com
  `provider_subscription_id` nulo e `cancel_at_period_end = true`). O período começa no pagamento e
  termina em `current_period_end`, **sem tolerância**; `expire_billing_periods` o encerra.
- **Novo período:** só depois que o atual vence (enquanto é PRO, o checkout responde `already_pro`).
- **Recorrente (legado, não vendido):** atraso tem tolerância de `billing.grace_days` (3) dias;
  cancelamento mantém o PRO até `current_period_end`.
- **Estorno/chargeback:** PRO revogado na hora.
- **Payload mínimo:** o webhook guarda só ids, status, valores e datas (sem nome, CPF, e-mail ou
  cartão).
- **Mobile:** não vende assinatura (regras da App Store/Google Play); só mostra o status.

## Ativar no Sandbox

1. Crie a conta em <https://sandbox.asaas.com>, gere a **chave de API** (Integrações; começa com
   `$aact_hmlg_`), cadastre uma **chave Pix** (Pix → Minhas chaves; a aleatória serve) e preencha o
   **Site** da conta com o domínio do `APP_URL`.
2. Gere um token aleatório para o webhook, por exemplo `openssl rand -hex 32`.
3. No Supabase, **Edge Functions → Secrets** (ou `npx supabase secrets set ...`), cadastre:

   | Secret                  | Valor                                              |
   | ----------------------- | -------------------------------------------------- |
   | `ASAAS_API_KEY`         | chave do Sandbox                                   |
   | `ASAAS_BASE_URL`        | `https://api-sandbox.asaas.com/v3`                 |
   | `ASAAS_WEBHOOK_TOKEN`   | o token do passo 2                                 |
   | `APP_URL`               | URL do web (ex.: `http://localhost:5173`)          |
   | `RECONCILE_CRON_SECRET` | outro token aleatório (para agendar a conciliação) |

4. No Asaas Sandbox, **Integrações → Webhooks**, crie um webhook:
   - URL: `https://<projeto>.supabase.co/functions/v1/asaas-webhook`
   - Token de autenticação: o mesmo `ASAAS_WEBHOOK_TOKEN`
   - Envio: sequencial
   - Eventos: `CHECKOUT_*`, `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`,
     `PAYMENT_REFUNDED`, `PAYMENT_CHARGEBACK_REQUESTED`, `PAYMENT_CHARGEBACK_DISPUTE`,
     `PAYMENT_CREATED`, `PAYMENT_UPDATED`, `PAYMENT_DELETED`, `SUBSCRIPTION_DELETED`,
     `SUBSCRIPTION_INACTIVATED`
5. Ative a conciliação de hora em hora. O job `reconcile-asaas-hourly` (pg_cron + pg_net) já vem
   na migração `20261201002614_schedule_reconcile_asaas.sql` e só chama a função quando os dois
   segredos abaixo existem no Vault (SQL Editor):

   ```sql
   select vault.create_secret('https://<projeto>.supabase.co', 'project_url');
   select vault.create_secret('<RECONCILE_CRON_SECRET>', 'reconcile_cron_secret');
   ```

   Confira as execuções em `cron.job_run_details` e as respostas em `net._http_response`.

## Roteiro de homologação (spec 12)

1. Pagar o PRO Mensal com Pix → PRO liberado só após o webhook, válido por 1 mês.
2. Pagar o PRO Anual com Pix → válido por 1 ano.
3. Abandonar o checkout até expirar → `CHECKOUT_EXPIRED`, nada liberado.
4. Reenviar o mesmo webhook pelo painel do Asaas → sem duplicidade (`payments` e `subscriptions`).
5. Tentar pagar de novo sendo PRO → "Você já é PRO".
6. Estornar a cobrança → PRO revogado.
7. Desligar o webhook, pagar, religar e rodar a conciliação → evento recuperado.
8. Conferir em `payment_webhook_events` (admin) se não há dados pessoais no payload.

## Pontos a confirmar no Sandbox

A documentação do Asaas não deixa claros estes detalhes; o código trata os dois cenários, mas
vale conferir na primeira homologação:

- Se `checkout.customer` vem preenchido no `CHECKOUT_PAID` (usado para ligar o cliente ao usuário).
- Se `externalReference` do checkout é repassado à cobrança Pix (senão, o usuário é achado pelo
  cliente vinculado no `CHECKOUT_PAID`).
- Se o item do checkout aceita a imagem padrão (1×1); senão defina `ASAAS_ITEM_IMAGE_BASE64`.

## Produção

Só depois de homologar tudo: nova chave de **Produção**, `ASAAS_BASE_URL=https://api.asaas.com/v3`,
novo token de webhook e webhook cadastrado na conta de produção. Nunca reutilize chaves do Sandbox.
