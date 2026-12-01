import type { BillingPlan } from '@futly/supabase';
import type { User } from '@supabase/supabase-js';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../auth/authContext';
import { PlansPage } from './PlansPage';

const checkout = vi.fn();

const plan = (overrides: Partial<BillingPlan>): BillingPlan => ({
  id: overrides.code ?? 'x',
  code: 'free',
  name: 'Gratuito',
  description: null,
  price_cents: 0,
  currency: 'BRL',
  billing_cycle: null,
  features: {},
  benefits: ['Jogar'],
  is_active: true,
  sort_order: 0,
  created_at: '',
  updated_at: '',
  ...overrides,
});

vi.mock('./queries', () => ({
  useBillingPlans: () => ({
    isPending: false,
    isError: false,
    data: [
      plan({ code: 'free' }),
      plan({
        code: 'pro_monthly',
        name: 'FUTLY PRO Mensal',
        price_cents: 990,
        billing_cycle: 'monthly',
        sort_order: 1,
      }),
    ],
  }),
  useBillingStatus: () => ({
    data: {
      plan_code: 'free',
      plan_name: 'Gratuito',
      is_pro: false,
      pro_expires_at: null,
      subscription_status: null,
      current_period_end: null,
      cancel_at_period_end: false,
      pending_checkout_url: null,
    },
  }),
  useStartCheckout: () => ({ mutate: checkout, isPending: false, isError: false, error: null }),
  useCancelSubscription: () => ({
    mutate: vi.fn(),
    isPending: false,
    isError: false,
    isSuccess: false,
    error: null,
  }),
}));

function renderPage(userId: string | null) {
  const auth: AuthContextValue = {
    session: null,
    user: userId ? ({ id: userId } as User) : null,
    isLoading: false,
    isPasswordRecovery: false,
    clearPasswordRecovery: () => undefined,
    signOut: async () => undefined,
  };
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter>
        <PlansPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('PlansPage', () => {
  it('visitante é convidado a entrar para contratar', () => {
    renderPage(null);
    expect(screen.getByRole('link', { name: 'Entre para contratar' })).toHaveAttribute(
      'href',
      '/entrar',
    );
  });

  it('só assina depois de aceitar as condições de cobrança', async () => {
    renderPage('u1');
    const subscribe = screen.getByRole('button', { name: 'Pagar PRO Mensal com Pix' });
    expect(subscribe).toBeDisabled();
    await userEvent.click(screen.getByLabelText(/Li e aceito as condições/));
    await userEvent.click(subscribe);
    expect(checkout).toHaveBeenCalledWith('pro_monthly');
  });

  it('marca o plano atual', () => {
    renderPage('u1');
    expect(screen.getByText('Plano atual')).toBeInTheDocument();
  });
});
