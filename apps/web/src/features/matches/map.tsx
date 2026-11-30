import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM, type Coordinates } from '@futly/shared';
import type { MatchListing } from '@futly/supabase';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Link } from 'react-router';
import { formatMatchWhen, matchPath } from './format';

// OpenStreetMap: uso em desenvolvimento/MVP. Para produção, definir provedor
// de tiles com SLA (decisão pendente nº 10 no ROADMAP).
const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

function pinIcon(kind: 'match' | 'user' | 'pick', label?: string) {
  const color = kind === 'user' ? '#38bdf8' : '#20c875';
  const html =
    kind === 'user'
      ? `<span style="display:block;width:16px;height:16px;border-radius:9999px;background:${color};border:3px solid #fff;box-shadow:0 0 0 4px rgba(56,189,248,.3)"></span>`
      : `<span style="display:flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0 6px;border-radius:9999px;background:${color};color:#06130c;font:800 13px/1 Inter,system-ui,sans-serif;border:2px solid #101713;box-shadow:0 2px 6px rgba(0,0,0,.5)">${label ?? '⚽'}</span>`;
  const size = kind === 'user' ? 22 : 30;
  return L.divIcon({
    html,
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/** Recalcula o tamanho quando o container muda (ex.: aba Mapa/Lista no celular). */
function AutoResize() {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);
  return null;
}

const toLatLng = (c: Coordinates): [number, number] => [c.latitude, c.longitude];

interface VenueGroup {
  venueId: string;
  venueName: string;
  position: [number, number];
  matches: MatchListing[];
}

function groupByVenue(listings: MatchListing[]): VenueGroup[] {
  const groups = new Map<string, VenueGroup>();
  for (const match of listings) {
    const group = groups.get(match.venue_id);
    if (group) {
      group.matches.push(match);
    } else {
      groups.set(match.venue_id, {
        venueId: match.venue_id,
        venueName: match.venue_name,
        position: [match.venue_latitude, match.venue_longitude],
        matches: [match],
      });
    }
  }
  return [...groups.values()];
}

function FitToPoints({ points }: { points: Array<[number, number]> }) {
  const map = useMap();
  const key = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0]!, Math.max(map.getZoom(), 14));
      return;
    }
    map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 15 });
    // `key` resume `points`; evita reajustar o mapa a cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
}

export function MatchesMap({
  listings,
  userLocation,
  className,
}: {
  listings: MatchListing[];
  userLocation?: Coordinates | undefined;
  className?: string;
}) {
  const groups = useMemo(() => groupByVenue(listings), [listings]);
  const points = useMemo(() => {
    const venuePoints = groups.map((g) => g.position);
    return userLocation ? [...venuePoints, toLatLng(userLocation)] : venuePoints;
  }, [groups, userLocation]);

  return (
    <MapContainer
      center={toLatLng(userLocation ?? DEFAULT_MAP_CENTER)}
      zoom={DEFAULT_MAP_ZOOM}
      scrollWheelZoom
      className={className}
      aria-label="Mapa de partidas"
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
      <AutoResize />
      <FitToPoints points={points} />
      {userLocation && (
        <Marker position={toLatLng(userLocation)} icon={pinIcon('user')} title="Você está aqui" />
      )}
      {groups.map((group) => (
        <Marker
          key={group.venueId}
          position={group.position}
          icon={pinIcon(
            'match',
            group.matches.length > 1 ? String(group.matches.length) : undefined,
          )}
          title={group.venueName}
        >
          <Popup>
            <p style={{ fontWeight: 800, margin: 0 }}>{group.venueName}</p>
            <ul style={{ margin: '6px 0 0', padding: 0, listStyle: 'none' }}>
              {group.matches.map((match) => (
                <li key={match.id} style={{ marginTop: 4 }}>
                  <Link to={matchPath(match.id)}>{match.title}</Link>
                  <br />
                  <small>{formatMatchWhen(match.starts_at, match.ends_at)}</small>
                </li>
              ))}
            </ul>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}

/** Mapa de um único local (detalhe da partida). */
export function VenueMap({ position, className }: { position: Coordinates; className?: string }) {
  return (
    <MapContainer
      center={toLatLng(position)}
      zoom={15}
      scrollWheelZoom={false}
      className={className}
      aria-label="Mapa do local"
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
      <Marker position={toLatLng(position)} icon={pinIcon('pick')} />
    </MapContainer>
  );
}

function ClickToPick({ onPick }: { onPick: (coords: Coordinates) => void }) {
  useMapEvents({
    click(event) {
      onPick({ latitude: event.latlng.lat, longitude: event.latlng.lng });
    },
  });
  return null;
}

function Recenter({ position }: { position: Coordinates | null }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.setView(toLatLng(position), Math.max(map.getZoom(), 16));
  }, [map, position]);
  return null;
}

/** Seleção de ponto: clique no mapa ou arraste o marcador. */
export function LocationPicker({
  value,
  onChange,
  className,
}: {
  value: Coordinates | null;
  onChange: (coords: Coordinates) => void;
  className?: string;
}) {
  return (
    <MapContainer
      center={toLatLng(value ?? DEFAULT_MAP_CENTER)}
      zoom={value ? 16 : DEFAULT_MAP_ZOOM}
      scrollWheelZoom
      className={className}
      aria-label="Mapa para marcar o local"
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
      <AutoResize />
      <ClickToPick onPick={onChange} />
      <Recenter position={value} />
      {value && (
        <Marker
          position={toLatLng(value)}
          icon={pinIcon('pick')}
          draggable
          eventHandlers={{
            dragend(event) {
              const { lat, lng } = (event.target as L.Marker).getLatLng();
              onChange({ latitude: lat, longitude: lng });
            },
          }}
        />
      )}
    </MapContainer>
  );
}
