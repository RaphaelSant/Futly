import { Link, NavLink, Outlet } from 'react-router';
import { Button, Logo } from '../components/ui';
import { useAuth } from '../features/auth/authContext';
import { useIsAdmin } from '../features/billing/queries';
import { useUnreadNotifications } from '../features/notifications/queries';
import { OfflineBanner } from './OfflineBanner';

const memberNav = [
  { to: '/', label: 'Início', end: true },
  { to: '/explorar', label: 'Explorar', end: false },
  { to: '/partidas/nova', label: 'Criar partida', end: true },
  { to: '/minhas-partidas', label: 'Minhas partidas', end: false },
  { to: '/rankings', label: 'Rankings', end: false },
  { to: '/planos', label: 'PRO', end: false },
  { to: '/perfil', label: 'Perfil', end: false },
] as const;

const guestNav = [
  { to: '/explorar', label: 'Explorar', end: false },
  { to: '/rankings', label: 'Rankings', end: false },
  { to: '/planos', label: 'Planos', end: false },
] as const;

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `shrink-0 rounded-lg px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
    isActive ? 'text-primary' : 'text-text-secondary hover:text-text-primary'
  }`;

/** Layout das páginas internas. Também atende visitantes nas rotas públicas. */
export function AppLayout() {
  const { user, isLoading, signOut } = useAuth();
  const navItems = user ? memberNav : guestNav;

  return (
    <div className="flex min-h-dvh flex-col">
      <OfflineBanner />
      <header className="sticky top-0 z-[1100] border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <NavLink to={user ? '/' : '/explorar'} aria-label="FUTLY — início" className="shrink-0">
            <Logo />
          </NavLink>
          <div className="flex min-w-0 items-center gap-1">
            <nav aria-label="Principal" className="flex min-w-0 items-center gap-1 overflow-x-auto">
              {navItems.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
                  {item.label}
                </NavLink>
              ))}
              {user && <AdminLink />}
            </nav>
            {user && <NotificationBell />}
            {!isLoading &&
              (user ? (
                <Button variant="ghost" onClick={() => void signOut()} className="ml-1 shrink-0">
                  Sair
                </Button>
              ) : (
                <>
                  <NavLink to="/entrar" className={linkClass}>
                    Entrar
                  </NavLink>
                  <Link
                    to="/cadastro"
                    className="ml-1 inline-flex min-h-10 shrink-0 items-center rounded-xl bg-primary px-4 text-sm font-bold text-on-primary hover:bg-primary-hover"
                  >
                    Criar conta
                  </Link>
                </>
              ))}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-border py-6 text-center text-xs text-text-secondary">
        FUTLY · by Techsolv
      </footer>
    </div>
  );
}

function NotificationBell() {
  const unread = useUnreadNotifications();
  const count = unread.data ?? 0;
  return (
    <NavLink
      to="/notificacoes"
      aria-label={count > 0 ? `Notificações: ${count} não lidas` : 'Notificações'}
      className={({ isActive }) =>
        `relative ml-1 inline-flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
          isActive ? 'text-primary' : 'text-text-secondary hover:text-text-primary'
        }`
      }
    >
      <span aria-hidden className="text-lg">
        🔔
      </span>
      {count > 0 && (
        <span
          aria-hidden
          className="absolute top-0.5 right-0.5 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] leading-4 font-black text-on-primary"
        >
          {count > 9 ? '9+' : count}
        </span>
      )}
    </NavLink>
  );
}

function AdminLink() {
  const admin = useIsAdmin();
  if (!admin.data) return null;
  return (
    <NavLink to="/admin/planos" className={linkClass}>
      Admin
    </NavLink>
  );
}
