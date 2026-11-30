import type { ProfileUpdate } from '@futly/shared';
import type { FutlyClient } from './client';
import type { Tables } from './database.types';
import { FutlyDataError, toDataError, type PostgrestLikeError } from './errors';

export type Profile = Tables<'profiles'>;
export type City = Tables<'cities'>;

export const AVATAR_BUCKET = 'avatars';

const PROFILE_ERRORS = {
  '23505': 'Este nome de usuário já está em uso.',
  '23514': 'Algum dado do perfil está em formato inválido.',
};

function toProfileError(error: PostgrestLikeError): FutlyDataError {
  return toDataError(error, PROFILE_ERRORS);
}

export async function getMyProfile(client: FutlyClient, userId: string): Promise<Profile> {
  const { data, error } = await client.from('profiles').select('*').eq('id', userId).single();
  if (error) throw toProfileError(error);
  return data;
}

export async function updateMyProfile(
  client: FutlyClient,
  userId: string,
  update: ProfileUpdate,
): Promise<Profile> {
  const { data, error } = await client
    .from('profiles')
    .update(update)
    .eq('id', userId)
    .select('*')
    .single();
  if (error) throw toProfileError(error);
  return data;
}

export async function listActiveCities(client: FutlyClient): Promise<City[]> {
  const { data, error } = await client
    .from('cities')
    .select('*')
    .eq('is_active', true)
    .order('name');
  if (error) throw toProfileError(error);
  return data;
}

export async function isUsernameAvailable(client: FutlyClient, username: string): Promise<boolean> {
  const { data, error } = await client.rpc('is_username_available', { _username: username });
  if (error) throw toProfileError(error);
  return data;
}

/** Envia o avatar para `{userId}/avatar-{timestamp}.{ext}` e grava o caminho no perfil. */
export async function uploadAvatar(
  client: FutlyClient,
  userId: string,
  file: Blob,
  extension: 'jpg' | 'png' | 'webp',
): Promise<Profile> {
  const path = `${userId}/avatar-${Date.now()}.${extension}`;
  const { error: uploadError } = await client.storage
    .from(AVATAR_BUCKET)
    .upload(path, file, { upsert: false, contentType: file.type || undefined });
  if (uploadError) {
    throw new FutlyDataError('Não foi possível enviar a foto. Use JPG, PNG ou WEBP de até 2 MB.');
  }
  const { data, error } = await client
    .from('profiles')
    .update({ avatar_path: path })
    .eq('id', userId)
    .select('*')
    .single();
  if (error) throw toProfileError(error);
  return data;
}

export function getAvatarUrl(client: FutlyClient, avatarPath: string | null): string | null {
  if (!avatarPath) return null;
  return client.storage.from(AVATAR_BUCKET).getPublicUrl(avatarPath).data.publicUrl;
}
