import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SignInPage } from './SignInPage';

const signInWithPassword = vi.fn();

vi.mock('../../lib/supabase', () => ({
  supabase: { auth: { signInWithPassword: (...args: unknown[]) => signInWithPassword(...args) } },
}));

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/entrar', element: <SignInPage /> },
      { path: '/', element: <p>Página inicial</p> },
    ],
    { initialEntries: ['/entrar'] },
  );
  render(<RouterProvider router={router} />);
}

describe('SignInPage', () => {
  beforeEach(() => {
    signInWithPassword.mockReset();
  });

  it('valida campos antes de chamar o Supabase', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('E-mail inválido.')).toBeInTheDocument();
    expect(screen.getByText('Informe a senha.')).toBeInTheDocument();
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it('mostra erro traduzido para credenciais inválidas', async () => {
    signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials', message: 'x' } });
    renderPage();
    await userEvent.type(screen.getByLabelText('E-mail'), 'jogador@example.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'senha-errada');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('E-mail ou senha incorretos.')).toBeInTheDocument();
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: 'jogador@example.com',
      password: 'senha-errada',
    });
  });

  it('redireciona após login com sucesso', async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    renderPage();
    await userEvent.type(screen.getByLabelText('E-mail'), 'jogador@example.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'senha-certa-123');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('Página inicial')).toBeInTheDocument();
  });
});
