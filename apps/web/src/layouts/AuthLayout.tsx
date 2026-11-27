import { Link, Outlet } from 'react-router';
import { Logo } from '../components/ui';
import { OfflineBanner } from './OfflineBanner';

export function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <OfflineBanner />
      <div className="grid flex-1 lg:grid-cols-2">
        <aside className="relative hidden overflow-hidden border-r border-border bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                'linear-gradient(90deg, #fff 1px, transparent 1px), linear-gradient(#fff 1px, transparent 1px)',
              backgroundSize: '64px 64px',
            }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-1/2 size-[28rem] -translate-1/2 rounded-full border-4 border-primary/20"
          />
          <Link to="/" className="relative">
            <Logo withTagline />
          </Link>
          <div className="relative max-w-md">
            <p className="font-display text-4xl leading-tight font-black">
              Encontre seu próximo jogo.
              <br />
              Convide seus amigos.
              <br />
              <span className="text-primary">Entre em campo.</span>
            </p>
            <p className="mt-4 text-text-secondary">
              Partidas perto de você, times montados em segundos e seu histórico registrado a cada
              gol.
            </p>
          </div>
        </aside>
        <main className="flex flex-col items-center justify-center px-5 py-10">
          <Link to="/" className="mb-8 lg:hidden">
            <Logo withTagline />
          </Link>
          <div className="w-full max-w-sm">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
