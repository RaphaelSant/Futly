import { formatPriceCents, parsePriceToCents } from '@futly/shared';
import type { BillingPlan } from '@futly/supabase';
import { useState, type FormEvent } from 'react';
import { Alert, Button, Card, Field, Input, Skeleton, Textarea } from '../../components/ui';
import { useBillingPlans, useIsAdmin, useUpdatePlan } from './queries';

function featuresOf(plan: BillingPlan): Record<string, unknown> {
  return plan.features && typeof plan.features === 'object' && !Array.isArray(plan.features)
    ? (plan.features as Record<string, unknown>)
    : {};
}

function PlanEditor({ plan }: { plan: BillingPlan }) {
  const update = useUpdatePlan();
  const features = featuresOf(plan);
  const [name, setName] = useState(plan.name);
  const [description, setDescription] = useState(plan.description ?? '');
  const [price, setPrice] = useState(
    plan.price_cents > 0 ? (plan.price_cents / 100).toFixed(2).replace('.', ',') : '0',
  );
  const [benefits, setBenefits] = useState(plan.benefits.join('\n'));
  const [active, setActive] = useState(plan.is_active);
  const limitValue = features.monthly_match_limit;
  const [limit, setLimit] = useState(typeof limitValue === 'number' ? String(limitValue) : '');
  const [formError, setFormError] = useState<string | null>(null);
  const isFree = plan.code === 'free';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const cents = isFree ? 0 : parsePriceToCents(price);
    if (cents === null || Number.isNaN(cents) || (!isFree && cents <= 0)) {
      setFormError('Preço inválido.');
      return;
    }
    const limitNumber = limit.trim() === '' ? null : Number(limit);
    if (limitNumber !== null && (!Number.isInteger(limitNumber) || limitNumber < 0)) {
      setFormError('Limite mensal inválido (deixe vazio para sem limite).');
      return;
    }
    update.mutate({
      planId: plan.id,
      update: {
        name: name.trim(),
        description: description.trim() || null,
        price_cents: cents,
        benefits: benefits
          .split('\n')
          .map((b) => b.trim())
          .filter(Boolean),
        is_active: active,
        features: { ...features, monthly_match_limit: limitNumber },
      },
    });
  };

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">
            {plan.name}{' '}
            <span className="text-sm font-normal text-text-secondary">({plan.code})</span>
          </h2>
          <span className="text-sm text-text-secondary">
            Atual: {formatPriceCents(plan.price_cents)}
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome">
            {({ id }) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          {!isFree && (
            <Field
              label="Preço (R$)"
              hint="Vale para novas assinaturas; não altera cobranças já criadas."
            >
              {({ id, describedBy }) => (
                <Input
                  id={id}
                  aria-describedby={describedBy}
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              )}
            </Field>
          )}
          {isFree && (
            <Field
              label="Limite de partidas criadas por mês"
              hint="Vazio = sem limite. Vale para quem não é PRO."
            >
              {({ id, describedBy }) => (
                <Input
                  id={id}
                  aria-describedby={describedBy}
                  inputMode="numeric"
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                />
              )}
            </Field>
          )}
        </div>
        <Field label="Descrição">
          {({ id }) => (
            <Input id={id} value={description} onChange={(e) => setDescription(e.target.value)} />
          )}
        </Field>
        <Field label="Benefícios (um por linha)">
          {({ id }) => (
            <Textarea id={id} value={benefits} onChange={(e) => setBenefits(e.target.value)} />
          )}
        </Field>
        {!isFree && (
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            Disponível para contratação
          </label>
        )}
        {(formError ?? update.error?.message) && (
          <Alert tone="error">{formError ?? update.error?.message}</Alert>
        )}
        {update.isSuccess && <Alert tone="success">Plano salvo.</Alert>}
        <Button type="submit" isLoading={update.isPending} className="self-start">
          Salvar plano
        </Button>
      </form>
    </Card>
  );
}

/** /admin/planos — a interface checa o papel; o RLS garante que só admin grava. */
export function AdminPlansPage() {
  const admin = useIsAdmin();
  const plans = useBillingPlans();

  if (admin.isPending || plans.isPending) return <Skeleton className="h-96 w-full" />;
  if (admin.isError) return <Alert tone="error">{admin.error.message}</Alert>;
  if (!admin.data) return <Alert tone="error">Área restrita a administradores.</Alert>;
  if (plans.isError) return <Alert tone="error">{plans.error.message}</Alert>;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-3xl font-black">Planos (admin)</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Preço, benefícios, disponibilidade e limite do plano Gratuito. Alterações valem na hora
          para novas contratações.
        </p>
      </header>
      {plans.data.map((plan) => (
        <PlanEditor key={`${plan.id}-${plan.updated_at}`} plan={plan} />
      ))}
    </div>
  );
}
