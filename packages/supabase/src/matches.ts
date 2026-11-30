import type {
  MatchModality,
  RegistrationStatus,
  MatchStatus,
  MatchVisibility,
  MatchWrite,
  SkillLevel,
  TeamFormationMethod,
  VenueCreate,
} from '@futly/shared';
import type { FutlyClient } from './client';
import type { Tables } from './database.types';
import { FutlyDataError, toDataError } from './errors';

export type Match = Tables<'matches'>;
export type Venue = Omit<Tables<'venues'>, 'location'>;

/** Linha de `match_listings` com as colunas que o banco garante como NOT NULL. */
export interface MatchListing {
  id: string;
  organizer_id: string;
  organizer_name: string | null;
  title: string;
  description: string | null;
  modality: MatchModality;
  starts_at: string;
  ends_at: string;
  capacity: number;
  skill_level: SkillLevel | null;
  price_cents: number | null;
  currency: string;
  visibility: MatchVisibility;
  status: MatchStatus;
  team_formation_method: TeamFormationMethod;
  rules: string | null;
  created_at: string;
  updated_at: string;
  venue_id: string;
  venue_name: string;
  venue_address: string;
  venue_neighborhood: string | null;
  venue_latitude: number;
  venue_longitude: number;
  venue_type: MatchModality;
  city_id: string;
  city_name: string;
  state_code: string;
  /** Vagas ocupadas (confirmados + check-in). */
  confirmed_count: number;
  waitlist_count: number;
  /** Status do usuário logado nesta partida (null se não inscrito ou visitante). */
  my_status: RegistrationStatus | null;
}

type ListingRow = Tables<'match_listings'>;

/**
 * O gerador de tipos marca toda coluna de view como anulável. As colunas abaixo
 * vêm de colunas NOT NULL de matches/venues/cities (join interno), então uma
 * linha sem elas indica erro de contrato e é descartada.
 */
function toListing(row: ListingRow): MatchListing | null {
  const {
    id,
    organizer_id,
    title,
    modality,
    starts_at,
    ends_at,
    capacity,
    currency,
    visibility,
    status,
    team_formation_method,
    created_at,
    updated_at,
    venue_id,
    venue_name,
    venue_address,
    venue_latitude,
    venue_longitude,
    venue_type,
    city_id,
    city_name,
    state_code,
  } = row;
  if (
    id === null ||
    organizer_id === null ||
    title === null ||
    modality === null ||
    starts_at === null ||
    ends_at === null ||
    capacity === null ||
    currency === null ||
    visibility === null ||
    status === null ||
    team_formation_method === null ||
    created_at === null ||
    updated_at === null ||
    venue_id === null ||
    venue_name === null ||
    venue_address === null ||
    venue_latitude === null ||
    venue_longitude === null ||
    venue_type === null ||
    city_id === null ||
    city_name === null ||
    state_code === null
  ) {
    return null;
  }
  return {
    ...row,
    confirmed_count: row.confirmed_count ?? 0,
    waitlist_count: row.waitlist_count ?? 0,
    my_status: row.my_status,
    id,
    organizer_id,
    title,
    modality,
    starts_at,
    ends_at,
    capacity,
    currency,
    visibility,
    status,
    team_formation_method,
    created_at,
    updated_at,
    venue_id,
    venue_name,
    venue_address,
    venue_latitude,
    venue_longitude,
    venue_type,
    city_id,
    city_name,
    state_code,
  };
}

export function toListings(rows: ListingRow[]): MatchListing[] {
  return rows.flatMap((row) => toListing(row) ?? []);
}

// ---------------------------------------------------------------------------
// Descoberta
// ---------------------------------------------------------------------------
export interface MatchSearchFilters {
  /** Centro da busca por raio. Sem coordenadas, busca em todas as cidades. */
  latitude?: number | undefined;
  longitude?: number | undefined;
  radiusKm?: number | undefined;
  cityId?: string | undefined;
  modality?: MatchModality | undefined;
  skillLevel?: SkillLevel | undefined;
  /** ISO. Padrão no banco: agora. */
  from?: string | undefined;
  to?: string | undefined;
  /** Só partidas com vaga livre. */
  onlyAvailable?: boolean | undefined;
}

export async function searchMatches(
  client: FutlyClient,
  filters: MatchSearchFilters,
): Promise<MatchListing[]> {
  const { data, error } = await client.rpc('search_matches', {
    ...(filters.latitude !== undefined && filters.longitude !== undefined
      ? { _lat: filters.latitude, _lng: filters.longitude, _radius_km: filters.radiusKm ?? 25 }
      : {}),
    ...(filters.cityId ? { _city_id: filters.cityId } : {}),
    ...(filters.modality ? { _modality: filters.modality } : {}),
    ...(filters.skillLevel ? { _skill_level: filters.skillLevel } : {}),
    ...(filters.from ? { _from: filters.from } : {}),
    ...(filters.to ? { _to: filters.to } : {}),
    ...(filters.onlyAvailable ? { _only_available: true } : {}),
  });
  if (error) throw toDataError(error);
  return toListings(data);
}

/** Partida visível para quem consulta (pública, própria ou admin). */
export async function getMatchListing(
  client: FutlyClient,
  matchId: string,
): Promise<MatchListing | null> {
  const { data, error } = await client
    .from('match_listings')
    .select('*')
    .eq('id', matchId)
    .maybeSingle();
  if (error) throw toDataError(error);
  return data ? toListing(data) : null;
}

/** Abre uma partida (inclusive privada) pelo token do link de convite. */
export async function getMatchByInvite(
  client: FutlyClient,
  token: string,
): Promise<MatchListing | null> {
  const { data, error } = await client.rpc('get_match_by_invite', { _token: token });
  if (error) throw toDataError(error);
  return toListings(data)[0] ?? null;
}

export async function listMyOrganizedMatches(
  client: FutlyClient,
  userId: string,
): Promise<MatchListing[]> {
  const { data, error } = await client
    .from('match_listings')
    .select('*')
    .eq('organizer_id', userId)
    .order('starts_at', { ascending: false })
    .limit(100);
  if (error) throw toDataError(error);
  return toListings(data);
}

// ---------------------------------------------------------------------------
// Organizador
// ---------------------------------------------------------------------------
export async function createMatch(client: FutlyClient, match: MatchWrite): Promise<Match> {
  const { data, error } = await client.from('matches').insert(match).select('*').single();
  if (error) throw toDataError(error);
  return data;
}

export async function updateMatch(
  client: FutlyClient,
  matchId: string,
  match: MatchWrite,
): Promise<Match> {
  const { data, error } = await client
    .from('matches')
    .update(match)
    .eq('id', matchId)
    .select('*')
    .maybeSingle();
  if (error) throw toDataError(error);
  if (!data) throw new FutlyDataError('Você não tem permissão para editar esta partida.');
  return data;
}

export async function cancelMatch(client: FutlyClient, matchId: string): Promise<Match> {
  const { data, error } = await client
    .from('matches')
    .update({ status: 'cancelled' })
    .eq('id', matchId)
    .select('*')
    .maybeSingle();
  if (error) throw toDataError(error);
  if (!data) throw new FutlyDataError('Você não tem permissão para cancelar esta partida.');
  return data;
}

/** Token do link de convite. Só o organizador consegue ler (RLS). */
export async function getMatchInviteToken(
  client: FutlyClient,
  matchId: string,
): Promise<string | null> {
  const { data, error } = await client
    .from('match_invites')
    .select('token')
    .eq('match_id', matchId)
    .maybeSingle();
  if (error) throw toDataError(error);
  return data?.token ?? null;
}

// ---------------------------------------------------------------------------
// Locais
// ---------------------------------------------------------------------------
const VENUE_COLUMNS =
  'id, name, description, address, neighborhood, city_id, latitude, longitude, venue_type, created_by, moderation_status, created_at, updated_at';

export async function listVenues(
  client: FutlyClient,
  { cityId, search }: { cityId?: string | undefined; search?: string | undefined },
): Promise<Venue[]> {
  let query = client.from('venues').select(VENUE_COLUMNS).neq('moderation_status', 'rejected');
  if (cityId) query = query.eq('city_id', cityId);
  const term = search?.trim().replace(/[%_,()]/g, ' ');
  if (term) query = query.or(`name.ilike.%${term}%,address.ilike.%${term}%`);
  const { data, error } = await query.order('name').limit(50);
  if (error) throw toDataError(error);
  return data;
}

export async function getVenue(client: FutlyClient, venueId: string): Promise<Venue | null> {
  const { data, error } = await client
    .from('venues')
    .select(VENUE_COLUMNS)
    .eq('id', venueId)
    .maybeSingle();
  if (error) throw toDataError(error);
  return data;
}

export async function createVenue(client: FutlyClient, venue: VenueCreate): Promise<Venue> {
  const { data, error } = await client.from('venues').insert(venue).select(VENUE_COLUMNS).single();
  if (error) throw toDataError(error);
  return data;
}
