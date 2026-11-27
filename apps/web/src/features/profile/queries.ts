import type { ProfileUpdate } from '@futly/shared';
import {
  getMyProfile,
  listActiveCities,
  updateMyProfile,
  uploadAvatar,
  type Profile,
} from '@futly/supabase';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authContext';

export const profileKeys = {
  me: (userId: string) => ['profile', 'me', userId] as const,
  cities: ['cities', 'active'] as const,
};

function useRequiredUserId(): string {
  const { user } = useAuth();
  if (!user) throw new Error('Usuário não autenticado.');
  return user.id;
}

export function useMyProfile() {
  const userId = useRequiredUserId();
  return useQuery({
    queryKey: profileKeys.me(userId),
    queryFn: () => getMyProfile(supabase, userId),
  });
}

export function useCities() {
  return useQuery({
    queryKey: profileKeys.cities,
    queryFn: () => listActiveCities(supabase),
    staleTime: 60 * 60 * 1000,
  });
}

export function useUpdateMyProfile() {
  const userId = useRequiredUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (update: ProfileUpdate) => updateMyProfile(supabase, userId, update),
    onSuccess: (profile: Profile) => {
      queryClient.setQueryData(profileKeys.me(userId), profile);
    },
  });
}

const AVATAR_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export function avatarExtension(file: File): 'jpg' | 'png' | 'webp' | null {
  return (AVATAR_TYPES as Record<string, 'jpg' | 'png' | 'webp'>)[file.type] ?? null;
}

export function useUploadAvatar() {
  const userId = useRequiredUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const ext = avatarExtension(file);
      if (!ext) throw new Error('Formato não suportado. Use JPG, PNG ou WEBP.');
      if (file.size > MAX_AVATAR_BYTES) throw new Error('A foto deve ter no máximo 2 MB.');
      return uploadAvatar(supabase, userId, file, ext);
    },
    onSuccess: (profile: Profile) => {
      queryClient.setQueryData(profileKeys.me(userId), profile);
    },
  });
}
