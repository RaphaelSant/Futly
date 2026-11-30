import {
  DOMINANT_FEET,
  DOMINANT_FOOT_LABELS,
  PLAYER_POSITIONS,
  PLAYER_POSITION_LABELS,
  PROFILE_VISIBILITIES,
  PROFILE_VISIBILITY_LABELS,
  SKILL_LEVELS,
  SKILL_LEVEL_LABELS,
  profileUpdateSchema,
  type ProfileUpdate,
  type ProfileUpdateInput,
} from '@futly/shared';
import { getAvatarUrl, type Profile } from '@futly/supabase';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation } from 'react-router';
import { Alert, Button, Card, Field, Input, Select, Skeleton, Textarea } from '../../components/ui';
import { supabase } from '../../lib/supabase';
import { PlayerStatsCard } from '../matches/PlayerStatsCard';
import { useCities, useMyProfile, useUpdateMyProfile, useUploadAvatar } from './queries';

export function ProfilePage() {
  const profileQuery = useMyProfile();
  const location = useLocation();
  const welcome = Boolean((location.state as { welcome?: boolean } | null)?.welcome);

  if (profileQuery.isPending) return <ProfileSkeleton />;
  if (profileQuery.isError) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Alert tone="error">{profileQuery.error.message}</Alert>
        <Button variant="secondary" onClick={() => void profileQuery.refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-3xl font-black">Meu perfil</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Como os outros jogadores vão te encontrar em campo.
        </p>
      </header>
      {welcome && (
        <Alert tone="success">
          Conta criada! Complete seu perfil para os organizadores te conhecerem melhor.
        </Alert>
      )}
      <AvatarCard profile={profileQuery.data} />
      <PlayerStatsCard userId={profileQuery.data.id} />
      <ProfileForm key={profileQuery.data.updated_at} profile={profileQuery.data} />
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Carregando perfil…</span>
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

function AvatarCard({ profile }: { profile: Profile }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadAvatar();
  const avatarUrl = getAvatarUrl(supabase, profile.avatar_path);
  const initials = profile.display_name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <Card className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="flex items-center gap-4">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={`Foto de ${profile.display_name}`}
            className="size-20 rounded-full border-2 border-primary object-cover"
          />
        ) : (
          <div
            aria-hidden
            className="flex size-20 items-center justify-center rounded-full border-2 border-primary bg-background text-2xl font-black text-primary"
          >
            {initials}
          </div>
        )}
        <div>
          <p className="text-lg font-bold">{profile.display_name}</p>
          <p className="text-sm text-text-secondary">@{profile.username}</p>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:ml-auto sm:items-end">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label="Escolher foto de perfil"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) upload.mutate(file);
            event.target.value = '';
          }}
        />
        <Button
          variant="secondary"
          isLoading={upload.isPending}
          onClick={() => inputRef.current?.click()}
        >
          {profile.avatar_path ? 'Trocar foto' : 'Enviar foto'}
        </Button>
        <p className="text-xs text-text-secondary">JPG, PNG ou WEBP até 2 MB.</p>
        {upload.isError && <Alert tone="error">{upload.error.message}</Alert>}
      </div>
    </Card>
  );
}

function toFormValues(profile: Profile): ProfileUpdateInput {
  return {
    display_name: profile.display_name,
    username: profile.username,
    city_id: profile.city_id ?? '',
    neighborhood: profile.neighborhood ?? '',
    preferred_position: profile.preferred_position ?? '',
    dominant_foot: profile.dominant_foot ?? '',
    skill_level: profile.skill_level ?? '',
    bio: profile.bio ?? '',
    visibility: profile.visibility,
  };
}

function ProfileForm({ profile }: { profile: Profile }) {
  const cities = useCities();
  const update = useUpdateMyProfile();
  const [saved, setSaved] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<ProfileUpdateInput, unknown, ProfileUpdate>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: toFormValues(profile),
  });

  const onSubmit = handleSubmit((values) => {
    setSaved(false);
    update.mutate(values, { onSuccess: () => setSaved(true) });
  });

  return (
    <Card>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Nome público" error={errors.display_name?.message}>
            {({ id, describedBy, invalid }) => (
              <Input
                id={id}
                aria-describedby={describedBy}
                aria-invalid={invalid}
                {...register('display_name')}
              />
            )}
          </Field>
          <Field
            label="Nome de usuário"
            hint="Letras minúsculas, números e _ (3 a 30)."
            error={errors.username?.message}
          >
            {({ id, describedBy, invalid }) => (
              <Input
                id={id}
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby={describedBy}
                aria-invalid={invalid}
                {...register('username')}
              />
            )}
          </Field>
          <Field
            label="Cidade"
            error={errors.city_id?.message}
            hint={cities.isError ? 'Não foi possível carregar as cidades.' : undefined}
          >
            {({ id, describedBy, invalid }) => (
              <Select
                id={id}
                disabled={cities.isPending}
                aria-describedby={describedBy}
                aria-invalid={invalid}
                {...register('city_id')}
              >
                <option value="">{cities.isPending ? 'Carregando…' : 'Selecione'}</option>
                {cities.data?.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name} — {city.state_code}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Bairro" error={errors.neighborhood?.message}>
            {({ id, describedBy, invalid }) => (
              <Input
                id={id}
                aria-describedby={describedBy}
                aria-invalid={invalid}
                {...register('neighborhood')}
              />
            )}
          </Field>
          <Field label="Posição preferida" error={errors.preferred_position?.message}>
            {({ id, describedBy, invalid }) => (
              <Select
                id={id}
                aria-describedby={describedBy}
                aria-invalid={invalid}
                {...register('preferred_position')}
              >
                <option value="">Não informar</option>
                {PLAYER_POSITIONS.map((value) => (
                  <option key={value} value={value}>
                    {PLAYER_POSITION_LABELS[value]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Pé dominante" error={errors.dominant_foot?.message}>
            {({ id, describedBy, invalid }) => (
              <Select
                id={id}
                aria-describedby={describedBy}
                aria-invalid={invalid}
                {...register('dominant_foot')}
              >
                <option value="">Não informar</option>
                {DOMINANT_FEET.map((value) => (
                  <option key={value} value={value}>
                    {DOMINANT_FOOT_LABELS[value]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Nível técnico" hint="Autodeclarado." error={errors.skill_level?.message}>
            {({ id, describedBy, invalid }) => (
              <Select
                id={id}
                aria-describedby={describedBy}
                aria-invalid={invalid}
                {...register('skill_level')}
              >
                <option value="">Não informar</option>
                {SKILL_LEVELS.map((value) => (
                  <option key={value} value={value}>
                    {SKILL_LEVEL_LABELS[value]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field
            label="Visibilidade do perfil"
            hint="Quem pode ver seu perfil."
            error={errors.visibility?.message}
          >
            {({ id, describedBy, invalid }) => (
              <Select
                id={id}
                aria-describedby={describedBy}
                aria-invalid={invalid}
                {...register('visibility')}
              >
                {PROFILE_VISIBILITIES.map((value) => (
                  <option key={value} value={value}>
                    {PROFILE_VISIBILITY_LABELS[value]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Bio" hint="Até 280 caracteres." error={errors.bio?.message}>
          {({ id, describedBy, invalid }) => (
            <Textarea
              id={id}
              rows={3}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              {...register('bio')}
            />
          )}
        </Field>

        {update.isError && <Alert tone="error">{update.error.message}</Alert>}
        {saved && !isDirty && <Alert tone="success">Perfil atualizado.</Alert>}

        <div className="flex justify-end">
          <Button type="submit" isLoading={update.isPending} disabled={!isDirty}>
            Salvar alterações
          </Button>
        </div>
      </form>
    </Card>
  );
}
