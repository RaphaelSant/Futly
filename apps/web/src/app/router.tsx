import { createBrowserRouter } from 'react-router';
import { ForgotPasswordPage } from '../features/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '../features/auth/ResetPasswordPage';
import { GuestOnly, RequireAuth } from '../features/auth/RouteGuards';
import { SignInPage } from '../features/auth/SignInPage';
import { SignUpPage } from '../features/auth/SignUpPage';
import { ProfilePage } from '../features/profile/ProfilePage';
import { AppLayout } from '../layouts/AppLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { HomePage } from '../pages/HomePage';
import { NotFoundPage } from '../pages/NotFoundPage';

// Telas de partidas carregadas sob demanda: o Leaflet fica fora do bundle inicial.
const explore = () => import('../features/matches/ExplorePage');
const detail = () => import('../features/matches/MatchDetailPage');
const form = () => import('../features/matches/MatchFormPage');
const mine = () => import('../features/matches/MyMatchesPage');
const rankings = () => import('../features/matches/RankingsPage');
const plans = () => import('../features/billing/PlansPage');
const adminPlans = () => import('../features/billing/AdminPlansPage');
const notifications = () => import('../features/notifications/NotificationsPage');

export const routes = [
  {
    element: <AuthLayout />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          { path: '/entrar', element: <SignInPage /> },
          { path: '/cadastro', element: <SignUpPage /> },
          { path: '/esqueci-senha', element: <ForgotPasswordPage /> },
        ],
      },
      // Fora do GuestOnly: o link de recuperação cria uma sessão temporária.
      { path: '/redefinir-senha', element: <ResetPasswordPage /> },
    ],
  },
  {
    element: <AppLayout />,
    children: [
      // Públicas: partidas públicas e convites abrem sem login (decisão do roadmap).
      { path: '/explorar', lazy: () => explore().then((m) => ({ Component: m.ExplorePage })) },
      {
        path: '/partidas/:matchId',
        lazy: () => detail().then((m) => ({ Component: m.MatchDetailPage })),
      },
      { path: '/rankings', lazy: () => rankings().then((m) => ({ Component: m.RankingsPage })) },
      { path: '/planos', lazy: () => plans().then((m) => ({ Component: m.PlansPage })) },
      { path: '/convite/:token', lazy: () => detail().then((m) => ({ Component: m.InvitePage })) },
      {
        element: <RequireAuth />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/perfil', element: <ProfilePage /> },
          {
            path: '/admin/planos',
            lazy: () => adminPlans().then((m) => ({ Component: m.AdminPlansPage })),
          },
          {
            path: '/notificacoes',
            lazy: () => notifications().then((m) => ({ Component: m.NotificationsPage })),
          },
          {
            path: '/minhas-partidas',
            lazy: () => mine().then((m) => ({ Component: m.MyMatchesPage })),
          },
          {
            path: '/partidas/nova',
            lazy: () => form().then((m) => ({ Component: m.NewMatchPage })),
          },
          {
            path: '/partidas/:matchId/editar',
            lazy: () => form().then((m) => ({ Component: m.EditMatchPage })),
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];

export const router = createBrowserRouter(routes);
