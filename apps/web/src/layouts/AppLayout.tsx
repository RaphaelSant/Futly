import { NavLink, Outlet } from 'react-router';
import { Button, Logo } from '../components/ui';
import { useAuth } from '../features/auth/authContext';
import { OfflineBanner } from './OfflineBanner';

const navItems = [
  { to: '/', label: 'Início', end: true },
  { to: '/perfil', label: 'Perfil', end: false },
] as const;

export function AppLayout() {
  const { signOut } = useAuth();
  return (
    <div className="flex min-h-dvh flex-col">
      <OfflineBanner />
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5">
          <NavLink to="/" aria-label="FUTLY — início">
            <Logo />
          </NavLink>
          <nav aria-label="Principal" className="flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    isActive ? 'text-primary' : 'text-text-secondary hover:text-text-primary'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <Button variant="ghost" onClick={() => void signOut()} className="ml-2">
              Sair
            </Button>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-border py-6 text-center text-xs text-text-secondary">
        FUTLY · by Techsolv
      </footer>
    </div>
  );
}
