import {
  MATCH_MODALITIES,
  MATCH_MODALITY_LABELS,
  venueCreateSchema,
  type Coordinates,
  type VenueCreate,
  type VenueCreateInput,
} from '@futly/shared';
import type { Venue } from '@futly/supabase';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Alert, Button, Field, Input, Select, Spinner, Textarea } from '../../components/ui';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useCities } from '../profile/queries';
import { LocationPicker } from './map';
import { useCreateVenue, useVenues } from './queries';

interface VenuePickerProps {
  cityId: string;
  onCityChange: (cityId: string) => void;
  selected: Venue | null;
  onSelect: (venue: Venue) => void;
  error?: string | undefined;
}

/** Escolhe um local existente da cidade ou cadastra um novo. */
export function VenuePicker({ cityId, onCityChange, selected, onSelect, error }: VenuePickerProps) {
  const cities = useCities();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const venues = useVenues(cityId || undefined, search);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Cidade">
          {({ id }) => (
            <Select
              id={id}
              value={cityId}
              disabled={cities.isPending}
              onChange={(event) => {
                onCityChange(event.target.value);
                setCreating(false);
              }}
            >
              <option value="">Escolha a cidade</option>
              {cities.data?.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {cityId && !creating && (
          <Field label="Buscar local">
            {({ id }) => (
              <Input
                id={id}
                type="search"
                placeholder="Nome ou endereço"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            )}
          </Field>
        )}
      </div>

      {selected && !creating && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-primary/50 bg-primary/10 p-4">
          <div>
            <p className="text-xs font-semibold tracking-wide text-primary uppercase">
              Local escolhido
            </p>
            <p className="font-bold">{selected.name}</p>
            <p className="text-sm text-text-secondary">{selected.address}</p>
          </div>
        </div>
      )}

      {cityId && !creating && (
        <div className="flex flex-col gap-2">
          {venues.isPending ? (
            <div className="flex items-center gap-2 text-sm text-text-secondary">
              <Spinner size="sm" /> Carregando locais…
            </div>
          ) : venues.isError ? (
            <Alert tone="error">{venues.error.message}</Alert>
          ) : venues.data.length === 0 ? (
            <p className="text-sm text-text-secondary">
              {search
                ? 'Nenhum local com esse nome.'
                : 'Nenhum local cadastrado nesta cidade ainda.'}
            </p>
          ) : (
            <ul className="flex max-h-64 flex-col gap-2 overflow-y-auto pr-1" aria-label="Locais">
              {venues.data.map((venue) => (
                <li key={venue.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(venue)}
                    aria-pressed={selected?.id === venue.id}
                    className={`w-full rounded-xl border p-3 text-left transition-colors ${
                      selected?.id === venue.id
                        ? 'border-primary bg-primary/10'
                        : 'border-border hover:border-primary/50'
                    }`}
                  >
                    <span className="block text-sm font-bold">{venue.name}</span>
                    <span className="block text-xs text-text-secondary">
                      {venue.address} · {MATCH_MODALITY_LABELS[venue.venue_type]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Button variant="secondary" onClick={() => setCreating(true)} className="self-start">
            + Cadastrar novo local
          </Button>
        </div>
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

      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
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
  const geo = useGeolocation();
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<VenueCreateInput, unknown, VenueCreate>({
    resolver: zodResolver(venueCreateSchema),
    defaultValues: { city_id: cityId, venue_type: 'society', name: '', address: '' },
  });

  const latitude = useWatch({ control, name: 'latitude' });
  const longitude = useWatch({ control, name: 'longitude' });
  const point: Coordinates | null =
    typeof latitude === 'number' && typeof longitude === 'number' ? { latitude, longitude } : null;

  const setPoint = (coords: Coordinates) => {
    setValue('latitude', coords.latitude, { shouldValidate: true });
    setValue('longitude', coords.longitude, { shouldValidate: true });
  };

  // Quando a localização chega, marca o ponto no mapa.
  const geoState = geo.state;
  useEffect(() => {
    if (geoState.status !== 'success') return;
    setValue('latitude', geoState.coords.latitude, { shouldValidate: true });
    setValue('longitude', geoState.coords.longitude, { shouldValidate: true });
  }, [geoState, setValue]);

  // Sem <form> aninhado: o formulário da partida envolve este bloco.
  const submit = handleSubmit((values) => create.mutate(values, { onSuccess: onCreated }));

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-background p-4">
      <h3 className="font-bold">Novo local</h3>
      {create.isError && <Alert tone="error">{create.error.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome do local" error={errors.name?.message}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              placeholder="Ex.: Arena Society Norte"
              aria-describedby={describedBy}
              aria-invalid={invalid}
              {...register('name')}
            />
          )}
        </Field>
        <Field label="Tipo de campo" error={errors.venue_type?.message}>
          {({ id, describedBy, invalid }) => (
            <Select
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              {...register('venue_type')}
            >
              {MATCH_MODALITIES.map((value) => (
                <option key={value} value={value}>
                  {MATCH_MODALITY_LABELS[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Endereço" error={errors.address?.message}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              placeholder="Rua, número"
              aria-describedby={describedBy}
              aria-invalid={invalid}
              {...register('address')}
            />
          )}
        </Field>
        <Field label="Bairro (opcional)" error={errors.neighborhood?.message}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              {...register('neighborhood')}
            />
          )}
        </Field>
      </div>
      <Field label="Observações (opcional)" error={errors.description?.message}>
        {({ id, describedBy, invalid }) => (
          <Textarea
            id={id}
            placeholder="Estacionamento, vestiário, ponto de referência…"
            aria-describedby={describedBy}
            aria-invalid={invalid}
            {...register('description')}
          />
        )}
      </Field>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">Localização no mapa</p>
          <Button
            variant="ghost"
            isLoading={geo.state.status === 'loading'}
            onClick={() => {
              if (geoState.status === 'success') setPoint(geoState.coords);
              else geo.request();
            }}
          >
            📍 Estou no local
          </Button>
        </div>
        <LocationPicker
          value={point}
          onChange={setPoint}
          className="h-72 w-full overflow-hidden rounded-xl border border-border"
        />
        <p className="text-xs text-text-secondary">
          Toque no mapa para marcar o campo. Arraste o marcador para ajustar.
        </p>
        {geo.state.status === 'error' && <Alert tone="warning">{geo.state.message}</Alert>}
        {(errors.latitude ?? errors.longitude) && (
          <p role="alert" className="text-xs font-medium text-danger">
            {(errors.latitude ?? errors.longitude)?.message}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button isLoading={create.isPending} onClick={() => void submit()}>
          Salvar local
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
