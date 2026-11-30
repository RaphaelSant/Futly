import {
  MATCH_LIMITS,
  MATCH_MODALITIES,
  MATCH_MODALITY_LABELS,
  MATCH_VISIBILITIES,
  MATCH_VISIBILITY_LABELS,
  SKILL_LEVELS,
  SKILL_LEVEL_LABELS,
  TEAM_FORMATION_METHODS,
  TEAM_FORMATION_METHOD_LABELS,
  matchFormSchema,
  toLocalDateInput,
  toLocalTimeInput,
  type MatchFormInput,
  type MatchWrite,
} from '@futly/shared';
import type { MatchListing, Venue } from '@futly/supabase';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { Alert, Button, Card, Field, Input, Select, Skeleton, Textarea } from '../../components/ui';
import { useAuth } from '../auth/authContext';
import { useMyProfile } from '../profile/queries';
import { matchPath } from './format';
import { useMatch, useSaveMatch, useVenue } from './queries';
import { VenuePicker } from './VenuePicker';

function centsToInput(cents: number | null): string {
  if (!cents) return '';
  return (cents / 100).toFixed(2).replace('.', ',').replace(',00', '');
}

function defaultsFrom(match: MatchListing | null): MatchFormInput {
  if (!match) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return {
      title: '',
      description: '',
      rules: '',
      modality: 'society',
      venue_id: '',
      date: toLocalDateInput(tomorrow.toISOString()),
      start_time: '19:00',
      end_time: '20:00',
      capacity: 14,
      skill_level: '',
      price: '',
      visibility: 'public',
      team_formation_method: 'draw',
    };
  }
  return {
    title: match.title,
    description: match.description ?? '',
    rules: match.rules ?? '',
    modality: match.modality,
    venue_id: match.venue_id,
    date: toLocalDateInput(match.starts_at),
    start_time: toLocalTimeInput(match.starts_at),
    end_time: toLocalTimeInput(match.ends_at),
    capacity: match.capacity,
    skill_level: match.skill_level ?? '',
    price: centsToInput(match.price_cents),
    visibility: match.visibility,
    team_formation_method: match.team_formation_method,
  };
}

/** /partidas/nova */
export function NewMatchPage() {
  const profile = useMyProfile();
  if (profile.isPending) return <FormSkeleton />;
  return <MatchForm match={null} initialCityId={profile.data?.city_id ?? ''} />;
}

/** /partidas/:id/editar — só o organizador (a interface checa; o RLS garante). */
export function EditMatchPage() {
  const { matchId = '' } = useParams();
  const { user } = useAuth();
  const query = useMatch(matchId);

  if (query.isPending) return <FormSkeleton />;
  if (query.isError) return <Alert tone="error">{query.error.message}</Alert>;
  if (!query.data || query.data.organizer_id !== user?.id) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Alert tone="error">Só o organizador pode editar esta partida.</Alert>
        <Link to="/explorar" className="text-sm font-semibold text-primary hover:underline">
          Explorar partidas
        </Link>
      </div>
    );
  }
  if (query.data.status !== 'scheduled') {
    return (
      <div className="flex flex-col items-start gap-4">
        <Alert tone="warning">Partidas canceladas ou encerradas não podem ser editadas.</Alert>
        <Link
          to={matchPath(matchId)}
          className="text-sm font-semibold text-primary hover:underline"
        >
          Voltar para a partida
        </Link>
      </div>
    );
  }
  return <MatchForm match={query.data} initialCityId={query.data.city_id} />;
}

function FormSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Carregando…</span>
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-72 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

function MatchForm({
  match,
  initialCityId,
}: {
  match: MatchListing | null;
  initialCityId: string;
}) {
  const navigate = useNavigate();
  const save = useSaveMatch(match?.id);
  const [cityId, setCityId] = useState(initialCityId);
  const [pickedVenue, setPickedVenue] = useState<Venue | null>(null);
  const currentVenue = useVenue(match && !pickedVenue ? match.venue_id : undefined);
  const selectedVenue = pickedVenue ?? currentVenue.data ?? null;

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isDirty },
  } = useForm<MatchFormInput, unknown, MatchWrite>({
    resolver: zodResolver(matchFormSchema),
    defaultValues: defaultsFrom(match),
  });

  const onSubmit = handleSubmit((values) => {
    save.mutate(values, {
      onSuccess: (saved) => navigate(matchPath(saved.id), { replace: Boolean(match) }),
    });
  });

  const isEdit = Boolean(match);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-3xl font-black">
          {isEdit ? 'Editar partida' : 'Criar partida'}
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          {isEdit
            ? 'As mudanças de horário, local e vagas ficam registradas no histórico da partida.'
            : 'Defina onde, quando e quantos. Você pode editar depois.'}
        </p>
      </header>

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        {save.isError && <Alert tone="error">{save.error.message}</Alert>}

        <Card className="flex flex-col gap-5">
          <h2 className="text-lg font-bold">1. Local</h2>
          <input type="hidden" {...register('venue_id')} />
          <VenuePicker
            cityId={cityId}
            onCityChange={(value) => {
              setCityId(value);
              setPickedVenue(null);
              setValue('venue_id', '', { shouldDirty: true });
            }}
            selected={selectedVenue}
            onSelect={(venue) => {
              setPickedVenue(venue);
              setValue('venue_id', venue.id, { shouldDirty: true, shouldValidate: true });
              if (!isEdit && getValues('modality') !== venue.venue_type) {
                setValue('modality', venue.venue_type, { shouldDirty: true });
              }
            }}
            error={errors.venue_id?.message}
          />
        </Card>

        <Card className="flex flex-col gap-5">
          <h2 className="text-lg font-bold">2. Partida</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Nome da partida" error={errors.title?.message}>
              {({ id, describedBy, invalid }) => (
                <Input
                  id={id}
                  placeholder="Ex.: Pelada de quinta"
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  {...register('title')}
                />
              )}
            </Field>
            <Field label="Modalidade" error={errors.modality?.message}>
              {({ id, describedBy, invalid }) => (
                <Select
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  {...register('modality')}
                >
                  {MATCH_MODALITIES.map((value) => (
                    <option key={value} value={value}>
                      {MATCH_MODALITY_LABELS[value]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Data" error={errors.date?.message}>
              {({ id, describedBy, invalid }) => (
                <Input
                  id={id}
                  type="date"
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  {...register('date')}
                />
              )}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Início" error={errors.start_time?.message}>
                {({ id, describedBy, invalid }) => (
                  <Input
                    id={id}
                    type="time"
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    {...register('start_time')}
                  />
                )}
              </Field>
              <Field label="Término" error={errors.end_time?.message}>
                {({ id, describedBy, invalid }) => (
                  <Input
                    id={id}
                    type="time"
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    {...register('end_time')}
                  />
                )}
              </Field>
            </div>
            <Field
              label="Vagas"
              hint={`Total de jogadores, de ${MATCH_LIMITS.minCapacity} a ${MATCH_LIMITS.maxCapacity}.`}
              error={errors.capacity?.message}
            >
              {({ id, describedBy, invalid }) => (
                <Input
                  id={id}
                  type="number"
                  inputMode="numeric"
                  min={MATCH_LIMITS.minCapacity}
                  max={MATCH_LIMITS.maxCapacity}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  {...register('capacity')}
                />
              )}
            </Field>
            <Field label="Nível" error={errors.skill_level?.message}>
              {({ id, describedBy, invalid }) => (
                <Select
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  {...register('skill_level')}
                >
                  <option value="">Todos os níveis</option>
                  {SKILL_LEVELS.map((value) => (
                    <option key={value} value={value}>
                      {SKILL_LEVEL_LABELS[value]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field
              label="Valor por jogador (opcional)"
              hint="Só informativo; o pagamento é combinado com o organizador."
              error={errors.price?.message}
            >
              {({ id, describedBy, invalid }) => (
                <Input
                  id={id}
                  inputMode="decimal"
                  placeholder="Ex.: 15 ou 12,50"
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  {...register('price')}
                />
              )}
            </Field>
            <Field label="Montagem dos times" error={errors.team_formation_method?.message}>
              {({ id, describedBy, invalid }) => (
                <Select
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  {...register('team_formation_method')}
                >
                  {TEAM_FORMATION_METHODS.map((value) => (
                    <option key={value} value={value}>
                      {TEAM_FORMATION_METHOD_LABELS[value]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <Field label="Quem pode ver" error={errors.visibility?.message}>
            {({ id, describedBy }) => (
              <div
                id={id}
                aria-describedby={describedBy}
                role="radiogroup"
                className="grid gap-2 sm:grid-cols-2"
              >
                {MATCH_VISIBILITIES.map((value) => (
                  <label
                    key={value}
                    className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3 has-checked:border-primary has-checked:bg-primary/10"
                  >
                    <input
                      type="radio"
                      value={value}
                      className="mt-1 accent-primary"
                      {...register('visibility')}
                    />
                    <span>
                      <span className="block text-sm font-bold">
                        {MATCH_VISIBILITY_LABELS[value]}
                      </span>
                      <span className="block text-xs text-text-secondary">
                        {value === 'public'
                          ? 'Aparece no mapa e na busca para todos.'
                          : 'Fora da busca. Você compartilha o link de convite.'}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </Field>

          <Field label="Descrição (opcional)" error={errors.description?.message}>
            {({ id, describedBy, invalid }) => (
              <Textarea
                id={id}
                placeholder="Clima da pelada, o que levar…"
                aria-describedby={describedBy}
                aria-invalid={invalid}
                {...register('description')}
              />
            )}
          </Field>
          <Field label="Regras e observações (opcional)" error={errors.rules?.message}>
            {({ id, describedBy, invalid }) => (
              <Textarea
                id={id}
                placeholder="Ex.: chuteira society, tolerância de 10 minutos, cancelamento até 12h antes."
                aria-describedby={describedBy}
                aria-invalid={invalid}
                {...register('rules')}
              />
            )}
          </Field>
        </Card>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" isLoading={save.isPending} disabled={isEdit && !isDirty}>
            {isEdit ? 'Salvar alterações' : 'Publicar partida'}
          </Button>
          <Button variant="ghost" onClick={() => navigate(-1)}>
            Voltar
          </Button>
        </div>
      </form>
    </div>
  );
}
