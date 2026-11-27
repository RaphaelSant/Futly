import { Navigate, Outlet, useLocation } from 'react-router';
import { FullPageSpinner } from '../../components/ui';
import { useAuth } from './authContext';

/**
 * Protege rotas na interface. A segurança real é aplicada pelo RLS no banco;
 * este guard só melhora a navegação.
 */
export function RequireAuth() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <FullPageSpinner />;
  if (!user) {
    return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

/** Rotas só para visitantes (login, cadastro). */
export function GuestOnly() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <FullPageSpinner />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}
