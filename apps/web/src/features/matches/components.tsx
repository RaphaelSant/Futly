import {
  MATCH_MODALITY_LABELS,
  MATCH_STATUS_LABELS,
  REGISTRATION_STATUS_LABELS,
  SKILL_LEVEL_LABELS,
  TEAM_FORMATION_METHOD_LABELS,
  distanceKm,
  formatDistance,
  formatPriceCents,
  type Coordinates,
} from '@futly/shared';
import type { MatchListing } from '@futly/supabase';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Alert, Button, Card, Spinner } from '../../components/ui';
import { formatMatchDay, formatMatchWhen, formatTimeRange, matchPath } from './format';
import { VenueMap } from './map';

type BadgeTone = 'neutral' | 'primary' | 'danger';

const badgeTones: Record<BadgeTone, string> = {
  neutral: 'border-border text-text-secondary',
  primary: 'border-primary/40 bg-primary/10 text-primary',
  danger: 'border-danger/40 bg-danger/10 text-red-300',
};

function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: BadgeTone }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeTones[tone]}`}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ match }: { match: Pick<MatchListing, 'status' | 'visibility'> }) {
  return (
    <>
      {match.status !== 'scheduled' && (
        <Badge tone={match.status === 'cancelled' ? 'danger' : 'neutral'}>
          {MATCH_STATUS_LABELS[match.status]}
        </Badge>
      )}
      {match.visibility === 'private' && <Badge>🔒 Privada</Badge>}
    </>
  );
}

function venueLine(match: MatchListing): string {
  const neighborhood = match.venue_neighborhood ? ` · ${match.venue_neighborhood}` : '';
  return `${match.venue_name}${neighborhood} · ${match.city_name}`;
}

export function MatchCard({
  match,
  origin,
}: {
  match: MatchListing;
  origin?: Coordinates | undefined;
}) {
  const distance = origin
    ? distanceKm(origin, { latitude: match.venue_latitude, longitude: match.venue_longitude })
    : null;
  return (
    <Link
      to={matchPath(match.id)}
      className="group block rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-primary/60 focus-visible:border-primary"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-primary uppercase">
            {formatMatchWhen(match.starts_at, match.ends_at)}
          </p>
          <h3 className="mt-1 truncate text-base font-bold group-hover:text-primary">
            {match.title}
          </h3>
          <p className="mt-0.5 truncate text-sm text-text-secondary">{venueLine(match)}</p>
        </div>
        {distance !== null && (
          <span className="shrink-0 text-xs font-semibold text-text-secondary">
            {formatDistance(distance)}
          </span>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge tone="primary">{MATCH_MODALITY_LABELS[match.modality]}</Badge>
        <Badge tone={match.confirmed_count >= match.capacity ? 'danger' : 'neutral'}>
          {match.confirmed_count}/{match.capacity} vagas
        </Badge>
        {match.my_status && match.my_status !== 'cancelled' && (
          <Badge tone="primary">{REGISTRATION_STATUS_LABELS[match.my_status]}</Badge>
        )}
        <Badge>
          {match.skill_level ? SKILL_LEVEL_LABELS[match.skill_level] : 'Todos os níveis'}
        </Badge>
        <Badge>{formatPriceCents(match.price_cents)}</Badge>
        <StatusBadge match={match} />
      </div>
      {match.organizer_name && (
        <p className="mt-3 text-xs text-text-secondary">Organizada por {match.organizer_name}</p>
      )}
    </Link>
  );
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-wide text-text-secondary uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium">{children}</dd>
    </div>
  );
}

/** Conteúdo completo da partida (detalhe e convite). */
export function MatchDetails({
  match,
  actions,
  roster,
}: {
  match: MatchListing;
  actions?: ReactNode;
  roster?: ReactNode;
}) {
  const { venue_latitude: lat, venue_longitude: lng } = match;
  const mapsUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="primary">{MATCH_MODALITY_LABELS[match.modality]}</Badge>
          <StatusBadge match={match} />
        </div>
        <h1 className="font-display text-3xl font-black sm:text-4xl">{match.title}</h1>
        <p className="text-text-secondary">
          {formatMatchDay(match.starts_at)} · {formatTimeRange(match.starts_at, match.ends_at)}
        </p>
        {match.status === 'cancelled' && (
          <Alert tone="warning">Esta partida foi cancelada pelo organizador.</Alert>
        )}
      </header>

      {actions}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="flex flex-col gap-6">
          <Card>
            <dl className="grid gap-4 sm:grid-cols-2">
              <InfoRow label="Vagas">{match.capacity} jogadores</InfoRow>
              <InfoRow label="Nível">
                {match.skill_level ? SKILL_LEVEL_LABELS[match.skill_level] : 'Todos os níveis'}
              </InfoRow>
              <InfoRow label="Valor por jogador">{formatPriceCents(match.price_cents)}</InfoRow>
              <InfoRow label="Times">
                {TEAM_FORMATION_METHOD_LABELS[match.team_formation_method]}
              </InfoRow>
              {match.organizer_name && (
                <InfoRow label="Organizador">{match.organizer_name}</InfoRow>
              )}
            </dl>
          </Card>
          {match.description && (
            <Card>
              <h2 className="text-lg font-bold">Sobre a partida</h2>
              <p className="mt-2 text-sm whitespace-pre-line text-text-secondary">
                {match.description}
              </p>
            </Card>
          )}
          {match.rules && (
            <Card>
              <h2 className="text-lg font-bold">Regras e observações</h2>
              <p className="mt-2 text-sm whitespace-pre-line text-text-secondary">{match.rules}</p>
            </Card>
          )}
          {roster}
        </div>

        <Card className="flex flex-col gap-3 self-start overflow-hidden p-0 sm:p-0">
          <VenueMap position={{ latitude: lat, longitude: lng }} className="h-56 w-full" />
          <div className="flex flex-col gap-1 px-5 pb-5">
            <p className="font-bold">{match.venue_name}</p>
            <p className="text-sm text-text-secondary">{match.venue_address}</p>
            <p className="text-sm text-text-secondary">
              {match.venue_neighborhood ? `${match.venue_neighborhood} · ` : ''}
              {match.city_name} – {match.state_code}
            </p>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2 text-sm font-semibold text-primary hover:underline"
            >
              Abrir no mapa ↗
            </a>
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Link para compartilhar. Partida privada usa o token de convite. */
export function ShareLink({ url, isPrivate }: { url: string | null; isPrivate: boolean }) {
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator;

  if (!url) {
    return (
      <div className="flex items-center gap-2 text-sm text-text-secondary">
        <Spinner size="sm" /> Gerando link…
      </div>
    );
  }

  const copy = () => {
    void navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-text-secondary">
        {isPrivate
          ? 'Partida privada: só quem tiver este link consegue ver.'
          : 'Compartilhe com a galera:'}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          value={url}
          aria-label="Link da partida"
          onFocus={(event) => event.currentTarget.select()}
          className="min-h-11 w-full rounded-xl border border-border bg-background px-4 text-sm text-text-primary"
        />
        <Button variant="secondary" onClick={copy}>
          {copied ? 'Copiado ✓' : 'Copiar'}
        </Button>
        {canShare && (
          <Button
            variant="secondary"
            onClick={() => void navigator.share({ url }).catch(() => undefined)}
          >
            Compartilhar
          </Button>
        )}
      </div>
    </div>
  );
}

export function MatchListSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-3">
      <span className="sr-only">Carregando partidas…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-32 animate-pulse rounded-2xl bg-surface" />
      ))}
    </div>
  );
}
