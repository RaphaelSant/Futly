import { formatPriceCents } from '@futly/shared';
import { isTrustedCheckoutUrl, type BillingPlan, type BillingStatus } from '@futly/supabase';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Alert, Button, Card, Skeleton, Spinner } from '../../components/ui';
import { useAuth } from '../auth/authContext';
import {
  useBillingPlans,
  useBillingStatus,
  useCancelSubscription,
  useStartCheckout,
} from './queries';

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
});
const CYCLE_LABEL = { monthly: '/mês', yearly: '/ano' } as const;

function CurrentPlan({ status }: { status: BillingStatus }) {
  const cancel = useCancelSubscription();
  const [confirming, setConfirming] = useState(false);
  const until = status.current_period_end
    ? dateFormat.format(new Date(status.current_period_end))
    : null;

  if (!status.is_pro) {
    return (
      <Card>
        <p className="text-xs font-semibold tracking-widest text-text-secondary uppercase">
          Seu plano
        </p>
        <p className="mt-1 text-2xl font-black">Gratuito</p>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-3 border-primary/50">
      <div>
        <p className="text-xs font-semibold tracking-widest text-primary uppercase">Seu plano</p>
        <p className="mt-1 text-2xl font-black">{status.plan_name}</p>
        {status.cancel_at_period_end || status.subscription_status === 'canceled' ? (
          <p className="mt-1 text-sm text-text-secondary">
            Assinatura cancelada. Você continua PRO até {until ?? 'o fim do período pago'}.
          </p>
        ) : status.subscription_status === 'past_due' ? (
          <Alert tone="warning">
            Pagamento em atraso. Regularize no e-mail enviado pelo Asaas para não perder o PRO.
          </Alert>
        ) : (
          until && <p className="mt-1 text-sm text-text-secondary">Próxima renovação: {until}.</p>
        )}
      </div>
      {status.subscription_status === 'active' && !status.cancel_at_period_end && (
        <div className="flex flex-wrap gap-2">
          {confirming ? (
            <>
              <Button variant="danger" isLoading={cancel.isPending} onClick={() => cancel.mutate()}>
                Confirmar cancelamento
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Voltar
              </Button>
            </>
          ) : (
            <Button variant="ghost" onClick={() => setConfirming(true)}>
              Cancelar assinatura
            </Button>
          )}
        </div>
      )}
      {confirming && !cancel.isError && (
        <p className="text-sm text-text-secondary">
          Não há cobrança nova depois do cancelamento. O PRO vale até {until ?? 'o fim do período'}.
        </p>
      )}
      {cancel.isError && <Alert tone="error">{cancel.error.message}</Alert>}
      {cancel.isSuccess && <Alert tone="success">Cancelamento solicitado.</Alert>}
    </Card>
  );
}

function PlanCard({
  plan,
  status,
  accepted,
}: {
  plan: BillingPlan;
  status: BillingStatus | undefined;
  accepted: boolean;
}) {
  const { user } = useAuth();
  const checkout = useStartCheckout();
  const paid = plan.price_cents > 0 && plan.billing_cycle;
  const current = status
    ? status.is_pro
      ? status.plan_code === plan.code
      : plan.code === 'free'
    : false;

  return (
    <Card
      className={`flex flex-col gap-4 ${plan.code === 'pro_yearly' ? 'border-primary/60' : ''}`}
    >
      <div>
        <h2 className="text-lg font-bold">{plan.name}</h2>
        {plan.description && <p className="mt-1 text-sm text-text-secondary">{plan.description}</p>}
      </div>
      <p className="font-display text-3xl font-black">
        {paid ? formatPriceCents(plan.price_cents) : 'Grátis'}
        {paid && plan.billing_cycle && (
          <span className="text-base font-semibold text-text-secondary">
            {CYCLE_LABEL[plan.billing_cycle]}
          </span>
        )}
      </p>
      <ul className="flex flex-1 flex-col gap-1.5 text-sm">
        {plan.benefits.map((benefit) => (
          <li key={benefit} className="flex gap-2">
            <span aria-hidden className="text-primary">
              ✓
            </span>
            {benefit}
          </li>
        ))}
      </ul>
      {current ? (
        <span className="rounded-xl border border-primary/50 bg-primary/10 py-2.5 text-center text-sm font-bold text-primary">
          Plano atual
        </span>
      ) : paid ? (
        user ? (
          status?.is_pro ? null : (
            <>
              <Button
                isLoading={checkout.isPending}
                disabled={!accepted}
                onClick={() => checkout.mutate(plan.code)}
              >
                Assinar {plan.name.replace('FUTLY ', '')}
              </Button>
              {checkout.isError && <Alert tone="error">{checkout.error.message}</Alert>}
            </>
          )
        ) : (
          <Link
            to="/entrar"
            state={{ from: '/planos' }}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary-hover"
          >
            Entre para assinar
          </Link>
        )
      ) : null}
    </Card>
  );
}

function CheckoutReturn({ result, status }: { result: string; status: BillingStatus | undefined }) {
  if (result === 'sucesso') {
    return status?.is_pro ? (
      <Alert tone="success">Pagamento confirmado. Bem-vindo ao FUTLY PRO!</Alert>
    ) : (
      <Alert tone="info">
        <span className="inline-flex items-center gap-2">
          <Spinner size="sm" /> Aguardando a confirmação do pagamento pelo Asaas. Pix costuma levar
          segundos; esta página atualiza sozinha.
        </span>
      </Alert>
    );
  }
  if (result === 'cancelado')
    return <Alert tone="warning">Pagamento cancelado. Nada foi cobrado.</Alert>;
  if (result === 'expirado')
    return <Alert tone="warning">O link de pagamento expirou. Tente de novo.</Alert>;
  return null;
}

export function PlansPage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const result = params.get('checkout') ?? '';
  const plans = useBillingPlans();
  const status = useBillingStatus(result === 'sucesso');
  const [accepted, setAccepted] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-3xl font-black">Planos</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Jogar e organizar continua grátis. O PRO apoia o FUTLY e libera recursos para quem
          organiza muito.
        </p>
      </header>

      <CheckoutReturn result={result} status={status.data} />
      {user && status.data && <CurrentPlan status={status.data} />}
      {status.data?.pending_checkout_url &&
        isTrustedCheckoutUrl(status.data.pending_checkout_url) &&
        !status.data.is_pro &&
        result !== 'sucesso' && (
          <Alert tone="info">
            Você tem um pagamento iniciado.{' '}
            <a
              href={status.data.pending_checkout_url}
              className="font-semibold text-primary hover:underline"
            >
              Continuar pagamento
            </a>
          </Alert>
        )}

      {plans.isPending ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-72 w-full" />
          ))}
        </div>
      ) : plans.isError ? (
        <Alert tone="error">{plans.error.message}</Alert>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {plans.data.map((plan) => (
            <PlanCard key={plan.id} plan={plan} status={status.data} accepted={accepted} />
          ))}
        </div>
      )}

      {user && !status.data?.is_pro && (
        <Card className="flex flex-col gap-3">
          <h2 className="text-base font-bold">Antes de assinar</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
            <li>
              O pagamento é feito no ambiente seguro do Asaas (Pix ou cartão). O FUTLY não vê nem
              guarda dados do cartão.
            </li>
            <li>
              A assinatura renova automaticamente a cada mês ou ano, no mesmo valor, até você
              cancelar.
            </li>
            <li>
              Você pode cancelar quando quiser aqui nesta página; o PRO continua até o fim do
              período já pago.
            </li>
            <li>
              Pagamento em atraso tem tolerância de alguns dias; depois disso o PRO é suspenso.
              Estornos encerram o PRO na hora.
            </li>
            <li>O PRO só é ativado depois que o Asaas confirma o pagamento.</li>
          </ul>
          <label className="flex cursor-pointer items-start gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-primary"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />
            Li e aceito as condições de cobrança, renovação e cancelamento.
          </label>
        </Card>
      )}
    </div>
  );
}
