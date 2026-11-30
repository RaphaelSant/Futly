import {
  DEFAULT_MAP_CENTER,
  MATCH_MODALITIES,
  MATCH_MODALITY_LABELS,
  venueCreateSchema,
  type MatchModality,
  type VenueCreate,
  type VenueCreateInput,
} from '@futly/shared';
import type { Venue } from '@futly/supabase';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Alert, Button, Field } from '@/components/ui';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import { colors } from '@/theme/colors';
import { ChoiceField, CityPickerModal, CitySelect, formStyles } from './formControls';
import { useCreateVenue, useVenues } from './hooks';

const MODALITY_OPTIONS = MATCH_MODALITIES.map((value) => ({
  value,
  label: MATCH_MODALITY_LABELS[value],
}));

export function VenuePicker({
  cityId,
  onCityChange,
  selected,
  onSelect,
  error,
}: {
  cityId: string;
  onCityChange: (cityId: string) => void;
  selected: Venue | null;
  onSelect: (venue: Venue) => void;
  error?: string | undefined;
}) {
  const [cityOpen, setCityOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const venues = useVenues(cityId || undefined, search);

  return (
    <View style={{ gap: 14 }}>
      <CitySelect label="Cidade" cityId={cityId} onPress={() => setCityOpen(true)} />
      <CityPickerModal
        visible={cityOpen}
        selectedId={cityId || null}
        allowAll={false}
        onSelect={(id) => {
          if (id) onCityChange(id);
          setCreating(false);
        }}
        onClose={() => setCityOpen(false)}
      />

      {selected && !creating && (
        <View style={styles.selected}>
          <Text style={styles.kicker}>LOCAL ESCOLHIDO</Text>
          <Text style={styles.venueName}>{selected.name}</Text>
          <Text style={formStyles.muted}>{selected.address}</Text>
        </View>
      )}

      {cityId && !creating && (
        <>
          <Field
            label="Buscar local"
            placeholder="Nome ou endereço"
            value={search}
            onChangeText={setSearch}
            autoCorrect={false}
          />
          {venues.isPending ? (
            <ActivityIndicator color={colors.primary} accessibilityLabel="Carregando locais" />
          ) : venues.isError ? (
            <Alert tone="error">{venues.error.message}</Alert>
          ) : venues.data.length === 0 ? (
            <Text style={formStyles.muted}>
              {search
                ? 'Nenhum local com esse nome.'
                : 'Nenhum local cadastrado nesta cidade ainda.'}
            </Text>
          ) : (
            <View style={{ gap: 8 }}>
              {venues.data.slice(0, 15).map((venue) => {
                const active = selected?.id === venue.id;
                return (
                  <Pressable
                    key={venue.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => onSelect(venue)}
                    style={[styles.venueRow, active && styles.venueRowActive]}
                  >
                    <Text style={styles.venueRowTitle}>{venue.name}</Text>
                    <Text style={formStyles.muted}>
                      {venue.address} · {MATCH_MODALITY_LABELS[venue.venue_type]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          <Button
            title="+ Cadastrar novo local"
            variant="secondary"
            onPress={() => setCreating(true)}
          />
        </>
      )}

      {cityId && creating && (
        <NewVenueForm
          cityId={cityId}
          onCancel={() => setCreating(false)}
          onCreated={(venue) => {
            setCreating(false);
            onSelect(venue);
          }}
        />
      )}

      {error ? (
        <Text accessibilityRole="alert" style={formStyles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function NewVenueForm({
  cityId,
  onCancel,
  onCreated,
}: {
  cityId: string;
  onCancel: () => void;
  onCreated: (venue: Venue) => void;
}) {
  const create = useCreateVenue();
  const location = useCurrentLocation();
  const mapRef = useRef<MapView>(null);
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<VenueCreateInput, unknown, VenueCreate>({
    resolver: zodResolver(venueCreateSchema),
    defaultValues: {
      city_id: cityId,
      venue_type: 'society',
      name: '',
      address: '',
      neighborhood: '',
      description: '',
    },
  });

  const latitude = useWatch({ control, name: 'latitude' });
  const longitude = useWatch({ control, name: 'longitude' });
  const point =
    typeof latitude === 'number' && typeof longitude === 'number' ? { latitude, longitude } : null;

  const setPoint = (coords: { latitude: number; longitude: number }) => {
    setValue('latitude', coords.latitude, { shouldValidate: true });
    setValue('longitude', coords.longitude, { shouldValidate: true });
  };

  // Quando a localização chega, marca o ponto e centraliza o mapa.
  const locationState = location.state;
  useEffect(() => {
    if (locationState.status !== 'success') return;
    setValue('latitude', locationState.coords.latitude, { shouldValidate: true });
    setValue('longitude', locationState.coords.longitude, { shouldValidate: true });
    mapRef.current?.animateToRegion({
      ...locationState.coords,
      latitudeDelta: 0.005,
      longitudeDelta: 0.005,
    });
  }, [locationState, setValue]);

  const submit = handleSubmit((values) => create.mutate(values, { onSuccess: onCreated }));
  const pointError = (errors.latitude ?? errors.longitude)?.message;

  return (
    <View style={[formStyles.card, { backgroundColor: colors.background }]}>
      <Text style={formStyles.h2}>Novo local</Text>
      {create.isError && <Alert tone="error">{create.error.message}</Alert>}
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <Field
            label="Nome do local"
            placeholder="Ex.: Arena Society Norte"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.name?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="venue_type"
        render={({ field }) => (
          <ChoiceField<MatchModality>
            label="Tipo de campo"
            options={MODALITY_OPTIONS}
            value={field.value as MatchModality}
            onChange={field.onChange}
            error={errors.venue_type?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="address"
        render={({ field }) => (
          <Field
            label="Endereço"
            placeholder="Rua, número"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.address?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="neighborhood"
        render={({ field }) => (
          <Field
            label="Bairro (opcional)"
            value={typeof field.value === 'string' ? field.value : ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.neighborhood?.message}
          />
        )}
      />

      <View style={{ gap: 8 }}>
        <View style={styles.mapHeader}>
          <Text style={styles.label}>Localização no mapa</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              if (locationState.status === 'success') setPoint(locationState.coords);
              else void location.request();
            }}
            hitSlop={8}
          >
            <Text style={styles.link}>
              {locationState.status === 'loading' ? 'Localizando…' : '📍 Estou no local'}
            </Text>
          </Pressable>
        </View>
        <View style={[styles.mapBox, pointError ? { borderColor: colors.danger } : null]}>
          <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            initialRegion={{
              ...(point ?? DEFAULT_MAP_CENTER),
              latitudeDelta: 0.08,
              longitudeDelta: 0.08,
            }}
            onPress={(event) => setPoint(event.nativeEvent.coordinate)}
            userInterfaceStyle="dark"
            accessibilityLabel="Mapa para marcar o local"
          >
            {point && (
              <Marker
                coordinate={point}
                pinColor={colors.primary}
                draggable
                onDragEnd={(event) => setPoint(event.nativeEvent.coordinate)}
              />
            )}
          </MapView>
        </View>
        <Text style={formStyles.muted}>
          Toque no mapa para marcar o campo. Segure e arraste o pino para ajustar.
        </Text>
        {locationState.status === 'error' && <Alert tone="error">{locationState.message}</Alert>}
        {pointError ? (
          <Text accessibilityRole="alert" style={formStyles.error}>
            {pointError}
          </Text>
        ) : null}
      </View>

      <Button title="Salvar local" isLoading={create.isPending} onPress={() => void submit()} />
      <Button title="Cancelar" variant="secondary" onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  selected: {
    borderWidth: 1,
    borderColor: 'rgba(32,200,117,0.5)',
    backgroundColor: 'rgba(32,200,117,0.1)',
    borderRadius: 14,
    padding: 14,
    gap: 2,
  },
  kicker: { color: colors.primary, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  venueName: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  venueRow: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, gap: 2 },
  venueRowActive: { borderColor: colors.primary, backgroundColor: 'rgba(32,200,117,0.1)' },
  venueRowTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  mapHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  link: { color: colors.primary, fontWeight: '700' },
  mapBox: {
    height: 260,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
});
