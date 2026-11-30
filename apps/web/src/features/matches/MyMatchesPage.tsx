import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Button } from '../../components/ui';
import { MatchCard, MatchListSkeleton } from './components';
import { useMyOrganizedMatches } from './queries';

export function MyMatchesPage() {
  const query = useMyOrganizedMatches();
  // Referência fixa de "agora" para separar próximas e anteriores.
  const [now] = useState(() => Date.now());
  const upcoming = (query.data ?? [])
    .filter((m) => m.status === 'scheduled' && new Date(m.ends_at).getTime() >= now)
    .reverse();
  const past = (query.data ?? []).filter((m) => !upcoming.includes(m));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-black">Minhas partidas</h1>
          <p className="mt-1 text-sm text-text-secondary">Partidas que você organiza.</p>
        </div>
        <Link
          to="/partidas/nova"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary-hover"
        >
          + Criar partida
        </Link>
      </header>

      {query.isPending ? (
        <MatchListSkeleton />
      ) : query.isError ? (
        <div className="flex flex-col items-start gap-3">
          <Alert tone="error">{query.error.message}</Alert>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : query.data.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <p className="text-lg font-bold">Você ainda não organizou partidas</p>
          <p className="mt-1 text-sm text-text-secondary">
            Escolha o local, o horário e o número de vagas. Leva um minuto.
          </p>
        </div>
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">Próximas</h2>
            {upcoming.length === 0 ? (
              <p className="text-sm text-text-secondary">Nenhuma partida agendada.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {upcoming.map((match) => (
                  <li key={match.id}>
                    <MatchCard match={match} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          {past.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-lg font-bold">Anteriores e canceladas</h2>
              <ul className="flex flex-col gap-3 opacity-80">
                {past.map((match) => (
                  <li key={match.id}>
                    <MatchCard match={match} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
