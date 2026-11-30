import type { MatchListing } from '@futly/supabase';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Alert, Button, Card, Skeleton } from '../../components/ui';
import { useAuth } from '../auth/authContext';
import { MatchDetails, ShareLink } from './components';
import { useCancelMatch, useInviteToken, useMatch, useMatchByInvite } from './queries';

function DetailSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Carregando partida…</span>
      <Skeleton className="h-6 w-24" />
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="mt-4 h-64 w-full" />
    </div>
  );
}

function NotFound({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="font-display text-3xl font-black">Partida não encontrada</h1>
      <p className="text-text-secondary">{message}</p>
      <Link to="/explorar" className="text-sm font-semibold text-primary hover:underline">
        Explorar partidas
      </Link>
    </div>
  );
}

function OrganizerPanel({ match }: { match: MatchListing }) {
  const isPrivate = match.visibility === 'private';
  const token = useInviteToken(match.id, isPrivate);
  const cancel = useCancelMatch(match.id);
  const [confirming, setConfirming] = useState(false);
  const editable = match.status === 'scheduled';

  const url = isPrivate
    ? token.data
      ? `${window.location.origin}/convite/${token.data}`
      : null
    : `${window.location.origin}/partidas/${match.id}`;

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Você organiza esta partida</h2>
        {editable && (
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/partidas/${match.id}/editar`}
              className="inline-flex min-h-11 items-center rounded-xl border border-border bg-surface px-5 text-sm font-bold hover:bg-surface-raised"
            >
              Editar
            </Link>
            {confirming ? (
              <>
                <Button
                  variant="danger"
                  isLoading={cancel.isPending}
                  onClick={() => cancel.mutate()}
                >
                  Confirmar cancelamento
                </Button>
                <Button variant="ghost" onClick={() => setConfirming(false)}>
                  Voltar
                </Button>
              </>
            ) : (
              <Button variant="ghost" onClick={() => setConfirming(true)}>
                Cancelar partida
              </Button>
            )}
          </div>
        )}
      </div>
      {confirming && !cancel.isError && (
        <Alert tone="warning">
          Cancelar não pode ser desfeito. A partida continua visível com o aviso de cancelada.
        </Alert>
      )}
      {cancel.isError && <Alert tone="error">{cancel.error.message}</Alert>}
      {editable &&
        (token.isError ? (
          <Alert tone="error">Não foi possível carregar o link de convite.</Alert>
        ) : (
          <ShareLink url={url ?? null} isPrivate={isPrivate} />
        ))}
    </Card>
  );
}

function GuestCallToAction() {
  const { user } = useAuth();
  if (user) return null;
  return (
    <Alert tone="info">
      <Link to="/entrar" className="font-semibold text-primary hover:underline">
        Entre
      </Link>{' '}
      ou{' '}
      <Link to="/cadastro" className="font-semibold text-primary hover:underline">
        crie sua conta
      </Link>{' '}
      para participar das partidas.
    </Alert>
  );
}

function MatchView({ match }: { match: MatchListing }) {
  const { user } = useAuth();
  const isOrganizer = user?.id === match.organizer_id;
  return (
    <MatchDetails
      match={match}
      actions={isOrganizer ? <OrganizerPanel match={match} /> : <GuestCallToAction />}
    />
  );
}

/** /partidas/:id — pública, própria ou admin (RLS). */
export function MatchDetailPage() {
  const { matchId = '' } = useParams();
  const query = useMatch(matchId);

  if (query.isPending) return <DetailSkeleton />;
  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Alert tone="error">{query.error.message}</Alert>
        <Button variant="secondary" onClick={() => void query.refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  }
  if (!query.data) {
    return (
      <NotFound message="Ela pode ter sido removida ou ser privada. Partidas privadas abrem só pelo link de convite." />
    );
  }
  return <MatchView match={query.data} />;
}

/** /convite/:token — abre partida privada (ou pública) pelo link. */
export function InvitePage() {
  const { token = '' } = useParams();
  const query = useMatchByInvite(token);

  if (query.isPending) return <DetailSkeleton />;
  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Alert tone="error">{query.error.message}</Alert>
        <Button variant="secondary" onClick={() => void query.refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  }
  if (!query.data) {
    return (
      <NotFound message="O link de convite é inválido ou expirou. Peça um novo ao organizador." />
    );
  }
  return <MatchView match={query.data} />;
}
