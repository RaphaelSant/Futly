import { Link } from 'react-router';
import { Logo } from '../components/ui';

export function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-5 text-center">
      <Logo />
      <p className="font-display text-7xl font-black text-primary">404</p>
      <h1 className="text-xl font-bold">Bola fora! Página não encontrada.</h1>
      <Link to="/" className="text-sm font-semibold text-primary hover:underline">
        Voltar para o início
      </Link>
    </main>
  );
}
