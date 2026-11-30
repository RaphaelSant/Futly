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
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Alert, Button, Field } from '@/components/ui';
import { ChoiceField, DateTimeField, formStyles } from './formControls';
import { useSaveMatch, useVenue } from './hooks';
import { VenuePicker } from './VenuePicker';

const options = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
  values.map((value) => ({ value, label: labels[value] }));

const MODALITY_OPTIONS = options(MATCH_MODALITIES, MATCH_MODALITY_LABELS);
const LEVEL_OPTIONS = [
  { value: '' as const, label: 'Todos os níveis' },
  ...options(SKILL_LEVELS, SKILL_LEVEL_LABELS),
];
const VISIBILITY_OPTIONS = options(MATCH_VISIBILITIES, MATCH_VISIBILITY_LABELS);
const FORMATION_OPTIONS = options(TEAM_FORMATION_METHODS, TEAM_FORMATION_METHOD_LABELS);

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
      capacity: '14',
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
    capacity: String(match.capacity),
    skill_level: match.skill_level ?? '',
    price: centsToInput(match.price_cents),
    visibility: match.visibility,
    team_formation_method: match.team_formation_method,
  };
}

const asText = (value: unknown): string =>
  typeof value === 'string' ? value : value == null ? '' : String(value);

export function MatchForm({
  match,
  initialCityId,
}: {
  match: MatchListing | null;
  initialCityId: string;
}) {
  const router = useRouter();
  const save = useSaveMatch(match?.id);
  const [cityId, setCityId] = useState(initialCityId);
  const [pickedVenue, setPickedVenue] = useState<Venue | null>(null);
  const currentVenue = useVenue(match && !pickedVenue ? match.venue_id : undefined);
  const selectedVenue = pickedVenue ?? currentVenue.data ?? null;
  const isEdit = Boolean(match);

  const {
    control,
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
      onSuccess: (saved) =>
        router.replace({ pathname: '/partidas/[id]', params: { id: saved.id } }),
    });
  });

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {save.isError && <Alert tone="error">{save.error.message}</Alert>}

        <View style={formStyles.card}>
          <Text style={formStyles.h2}>1. Local</Text>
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
        </View>

        <View style={formStyles.card}>
          <Text style={formStyles.h2}>2. Partida</Text>
          <Controller
            control={control}
            name="title"
            render={({ field }) => (
              <Field
                label="Nome da partida"
                placeholder="Ex.: Pelada de quinta"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.title?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="modality"
            render={({ field }) => (
              <ChoiceField
                label="Modalidade"
                options={MODALITY_OPTIONS}
                value={field.value}
                onChange={field.onChange}
                error={errors.modality?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="date"
            render={({ field }) => (
              <DateTimeField
                label="Data"
                mode="date"
                date={field.value}
                time={getValues('start_time')}
                onChange={field.onChange}
                error={errors.date?.message}
              />
            )}
          />
          <View style={formStyles.row}>
            <Controller
              control={control}
              name="start_time"
              render={({ field }) => (
                <DateTimeField
                  label="Início"
                  mode="time"
                  date={getValues('date')}
                  time={field.value}
                  onChange={field.onChange}
                  error={errors.start_time?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="end_time"
              render={({ field }) => (
                <DateTimeField
                  label="Término"
                  mode="time"
                  date={getValues('date')}
                  time={field.value}
                  onChange={field.onChange}
                  error={errors.end_time?.message}
                />
              )}
            />
          </View>
          <Controller
            control={control}
            name="capacity"
            render={({ field }) => (
              <Field
                label={`Vagas (${MATCH_LIMITS.minCapacity} a ${MATCH_LIMITS.maxCapacity} jogadores)`}
                keyboardType="number-pad"
                value={asText(field.value)}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.capacity?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="skill_level"
            render={({ field }) => (
              <ChoiceField
                label="Nível"
                options={LEVEL_OPTIONS}
                value={asText(field.value) as (typeof LEVEL_OPTIONS)[number]['value']}
                onChange={field.onChange}
                error={errors.skill_level?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="price"
            render={({ field }) => (
              <Field
                label="Valor por jogador (opcional, só informativo)"
                placeholder="Ex.: 15 ou 12,50"
                keyboardType="decimal-pad"
                value={asText(field.value)}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.price?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="team_formation_method"
            render={({ field }) => (
              <ChoiceField
                label="Montagem dos times"
                options={FORMATION_OPTIONS}
                value={field.value}
                onChange={field.onChange}
                error={errors.team_formation_method?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="visibility"
            render={({ field }) => (
              <ChoiceField
                label="Quem pode ver"
                options={VISIBILITY_OPTIONS}
                value={field.value}
                onChange={field.onChange}
                error={errors.visibility?.message}
              />
            )}
          />
          <Text style={formStyles.muted}>
            Pública aparece no mapa para todos. Privada fica fora da busca e abre só pelo link de
            convite.
          </Text>
          <Controller
            control={control}
            name="description"
            render={({ field }) => (
              <Field
                label="Descrição (opcional)"
                multiline
                style={styles.multiline}
                value={asText(field.value)}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.description?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="rules"
            render={({ field }) => (
              <Field
                label="Regras e observações (opcional)"
                multiline
                style={styles.multiline}
                value={asText(field.value)}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.rules?.message}
              />
            )}
          />
        </View>

        <Button
          title={isEdit ? 'Salvar alterações' : 'Publicar partida'}
          isLoading={save.isPending}
          onPress={() => {
            if (isEdit && !isDirty) {
              router.back();
              return;
            }
            void onSubmit();
          }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 16, paddingBottom: 48 },
  multiline: { minHeight: 96, paddingTop: 12, textAlignVertical: 'top' },
});
