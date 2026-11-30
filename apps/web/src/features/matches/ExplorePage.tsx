import {
  MATCH_MODALITIES,
  MATCH_PERIOD_LABELS,
  MATCH_MODALITY_LABELS,
  SEARCH_RADII_KM,
  SKILL_LEVELS,
  SKILL_LEVEL_LABELS,
  periodEnd,
  type MatchModality,
  type MatchPeriod,
  type SkillLevel,
} from '@futly/shared';
import type { MatchSearchFilters } from '@futly/supabase';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Alert, Button, Field, Select } from '../../components/ui';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useAuth } from '../auth/authContext';
import { useCities } from '../profile/queries';
import { MatchCard, MatchListSkeleton } from './components';
import { MatchesMap } from './map';
import { useMatchSearch } from './queries';

const PERIODS = MATCH_PERIOD_LABELS;
type Period = MatchPeriod;

function isOneOf<T extends string>(values: readonly T[], value: string | null): value is T {
  return value !== null && (values as readonly string[]).includes(value);
}

export function ExplorePage() {
  const { user } = useAuth();
  const cities = useCities();
  const geo = useGeolocation();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<'list' | 'map'>('list');

  const cityId = params.get('cidade') ?? '';
  const modalityParam = params.get('modalidade');
  const modality: MatchModality | '' = isOneOf(MATCH_MODALITIES, modalityParam)
    ? modalityParam
    : '';
  const levelParam = params.get('nivel');
  const skillLevel: SkillLevel | '' = isOneOf(SKILL_LEVELS, levelParam) ? levelParam : '';
  const periodParam = params.get('quando');
  const period: Period = periodParam && periodParam in PERIODS ? (periodParam as Period) : 'all';
  const radiusParam = Number(params.get('raio'));
  const radiusKm = (SEARCH_RADII_KM as readonly number[]).includes(radiusParam) ? radiusParam : 25;

  // A localização fica só na memória da página (não vai para a URL).
  const userLocation = geo.state.status === 'success' ? geo.state.coords : undefined;

  const onlyAvailable = params.get('vagas') === '1';

  const filters = useMemo<MatchSearchFilters>(() => {
    return {
      ...(userLocation
        ? { latitude: userLocation.latitude, longitude: userLocation.longitude, radiusKm }
        : { cityId: cityId || undefined }),
      modality: modality || undefined,
      skillLevel: skillLevel || undefined,
      to: periodEnd(period),
      onlyAvailable: onlyAvailable || undefined,
    };
  }, [userLocation, radiusKm, cityId, modality, skillLevel, period, onlyAvailable]);

  const search = useMatchSearch(filters);

  const setParam = (key: string, value: string) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  };

  const results = search.data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-black">Explorar partidas</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Partidas públicas em Rondônia. Encontre um jogo perto de você.
          </p>
        </div>
        {user ? (
          <Link
            to="/partidas/nova"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary-hover"
          >
            + Criar partida
          </Link>
        ) : (
          <Link to="/entrar" className="text-sm font-semibold text-primary hover:underline">
            Entre para criar partidas
          </Link>
        )}
      </header>

      <section
        aria-label="Filtros"
        className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        {userLocation ? (
          <Field label="Distância">
            {({ id }) => (
              <Select
                id={id}
                value={radiusKm}
                onChange={(event) => setParam('raio', event.target.value)}
              >
                {SEARCH_RADII_KM.map((km) => (
                  <option key={km} value={km}>
                    Até {km} km
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : (
          <Field
            label="Cidade"
            hint={cities.isError ? 'Não foi possível carregar as cidades.' : undefined}
          >
            {({ id, describedBy }) => (
              <Select
                id={id}
                aria-describedby={describedBy}
                value={cityId}
                disabled={cities.isPending}
                onChange={(event) => setParam('cidade', event.target.value)}
              >
                <option value="">Todas de Rondônia</option>
                {cities.data?.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field label="Quando">
          {({ id }) => (
            <Select
              id={id}
              value={period}
              onChange={(event) => setParam('quando', event.target.value)}
            >
              {Object.entries(PERIODS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Modalidade">
          {({ id }) => (
            <Select
              id={id}
              value={modality}
              onChange={(event) => setParam('modalidade', event.target.value)}
            >
              <option value="">Todas</option>
              {MATCH_MODALITIES.map((value) => (
                <option key={value} value={value}>
                  {MATCH_MODALITY_LABELS[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Nível">
          {({ id }) => (
            <Select
              id={id}
              value={skillLevel}
              onChange={(event) => setParam('nivel', event.target.value)}
            >
              <option value="">Todos</option>
              {SKILL_LEVELS.map((value) => (
                <option key={value} value={value}>
                  {SKILL_LEVEL_LABELS[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="flex flex-col justify-end gap-1.5">
          {userLocation ? (
            <Button variant="secondary" onClick={geo.clear}>
              Buscar por cidade
            </Button>
          ) : (
            <Button
              variant="secondary"
              isLoading={geo.state.status === 'loading'}
              onClick={geo.request}
            >
              📍 Perto de mim
            </Button>
          )}
        </div>
      </section>

      <label className="-mt-2 flex cursor-pointer items-center gap-2 self-start text-sm font-semibold">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={onlyAvailable}
          onChange={(event) => setParam('vagas', event.target.checked ? '1' : '')}
        />
        Só partidas com vaga
      </label>
      {geo.state.status === 'error' && <Alert tone="warning">{geo.state.message}</Alert>}
      {geo.state.status === 'idle' && (
        <p className="-mt-3 text-xs text-text-secondary">
          “Perto de mim” usa sua localização só para esta busca; ela não é salva.
        </p>
      )}

      <div className="flex gap-2 lg:hidden" role="tablist" aria-label="Visualização">
        {(['list', 'map'] as const).map((value) => (
          <button
            key={value}
            role="tab"
            aria-selected={view === value}
            onClick={() => setView(value)}
            className={`min-h-11 flex-1 rounded-xl border text-sm font-bold ${
              view === value
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border text-text-secondary'
            }`}
          >
            {value === 'list' ? 'Lista' : 'Mapa'}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section
          aria-label="Resultados"
          aria-busy={search.isFetching}
          className={view === 'map' ? 'hidden lg:block' : ''}
        >
          {search.isPending ? (
            <MatchListSkeleton />
          ) : search.isError ? (
            <div className="flex flex-col items-start gap-3">
              <Alert tone="error">{search.error.message}</Alert>
              <Button variant="secondary" onClick={() => void search.refetch()}>
                Tentar novamente
              </Button>
            </div>
          ) : results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-8 text-center">
              <p className="text-lg font-bold">Nenhuma partida encontrada</p>
              <p className="mt-1 text-sm text-text-secondary">
                {userLocation
                  ? 'Aumente a distância ou mude os filtros.'
                  : 'Tente outra cidade, outra data ou limpe os filtros.'}
              </p>
              {user && (
                <Link
                  to="/partidas/nova"
                  className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary-hover"
                >
                  Seja o primeiro: crie uma partida
                </Link>
              )}
            </div>
          ) : (
            <>
              <p className="mb-3 text-sm text-text-secondary" aria-live="polite">
                {results.length} {results.length === 1 ? 'partida' : 'partidas'}
              </p>
              <ul className="flex flex-col gap-3">
                {results.map((match) => (
                  <li key={match.id}>
                    <MatchCard match={match} origin={userLocation} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section
          aria-label="Mapa"
          className={`${view === 'list' ? 'hidden lg:block' : ''} lg:sticky lg:top-20 lg:self-start`}
        >
          <MatchesMap
            listings={results}
            userLocation={userLocation}
            className="h-[60dvh] w-full overflow-hidden rounded-2xl border border-border lg:h-[calc(100dvh-7rem)]"
          />
        </section>
      </div>
    </div>
  );
}
