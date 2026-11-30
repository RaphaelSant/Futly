import { DEFAULT_MAP_CENTER, formatMatchWhen, type Coordinates } from '@futly/shared';
import type { MatchListing } from '@futly/supabase';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Callout, Marker } from 'react-native-maps';
import { colors } from '@/theme/colors';

const DEFAULT_DELTA = { latitudeDelta: 0.12, longitudeDelta: 0.12 };

interface VenueGroup {
  venueId: string;
  venueName: string;
  coordinate: Coordinates;
  matches: MatchListing[];
}

function groupByVenue(listings: MatchListing[]): VenueGroup[] {
  const groups = new Map<string, VenueGroup>();
  for (const match of listings) {
    const group = groups.get(match.venue_id);
    if (group) group.matches.push(match);
    else
      groups.set(match.venue_id, {
        venueId: match.venue_id,
        venueName: match.venue_name,
        coordinate: { latitude: match.venue_latitude, longitude: match.venue_longitude },
        matches: [match],
      });
  }
  return [...groups.values()];
}

/**
 * Mapa de partidas. Usa o provedor padrão de cada plataforma (Apple Maps no iOS,
 * Google Maps no Android). Build de loja no Android exige chave do Google Maps.
 */
export function MatchesMap({
  listings,
  userLocation,
}: {
  listings: MatchListing[];
  userLocation?: Coordinates | undefined;
}) {
  const router = useRouter();
  const mapRef = useRef<MapView>(null);
  const groups = useMemo(() => groupByVenue(listings), [listings]);

  useEffect(() => {
    const points = groups.map((g) => g.coordinate);
    if (userLocation) points.push(userLocation);
    if (points.length === 0) return;
    if (points.length === 1) {
      mapRef.current?.animateToRegion({ ...points[0]!, latitudeDelta: 0.03, longitudeDelta: 0.03 });
      return;
    }
    mapRef.current?.fitToCoordinates(points, {
      edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
      animated: true,
    });
  }, [groups, userLocation]);

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={{ ...(userLocation ?? DEFAULT_MAP_CENTER), ...DEFAULT_DELTA }}
      showsUserLocation={Boolean(userLocation)}
      userInterfaceStyle="dark"
      accessibilityLabel="Mapa de partidas"
    >
      {groups.map((group) => (
        <Marker
          key={group.venueId}
          coordinate={group.coordinate}
          pinColor={colors.primary}
          title={group.venueName}
        >
          <Callout
            onPress={() => {
              const first = group.matches[0];
              if (group.matches.length === 1 && first) {
                router.push({ pathname: '/partidas/[id]', params: { id: first.id } });
              }
            }}
          >
            <View style={styles.callout}>
              <Text style={styles.calloutTitle}>{group.venueName}</Text>
              {group.matches.slice(0, 4).map((match) => (
                <Text key={match.id} style={styles.calloutLine} numberOfLines={1}>
                  {match.title} · {formatMatchWhen(match.starts_at, match.ends_at)}
                </Text>
              ))}
              <Text style={styles.calloutHint}>
                {group.matches.length === 1
                  ? 'Toque para ver a partida'
                  : `${group.matches.length} partidas aqui · veja na lista`}
              </Text>
            </View>
          </Callout>
        </Marker>
      ))}
    </MapView>
  );
}

/** Mapa estático de um local (detalhe da partida). */
export function VenueMap({ coordinate, title }: { coordinate: Coordinates; title: string }) {
  return (
    <MapView
      style={styles.venueMap}
      initialRegion={{ ...coordinate, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
      scrollEnabled={false}
      zoomEnabled={false}
      rotateEnabled={false}
      pitchEnabled={false}
      userInterfaceStyle="dark"
      accessibilityLabel={`Mapa do local ${title}`}
    >
      <Marker coordinate={coordinate} pinColor={colors.primary} title={title} />
    </MapView>
  );
}

const styles = StyleSheet.create({
  callout: { maxWidth: 240, gap: 2, padding: 4 },
  calloutTitle: { fontWeight: '800', fontSize: 14, color: '#101713' },
  calloutLine: { fontSize: 12, color: '#304238' },
  calloutHint: { fontSize: 11, color: '#18A862', marginTop: 4, fontWeight: '700' },
  venueMap: { height: 200, width: '100%' },
});
