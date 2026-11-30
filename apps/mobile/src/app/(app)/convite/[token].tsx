import { Stack, useLocalSearchParams } from 'expo-router';
import { MatchDetails } from '@/features/matches/MatchDetails';
import { useMatchByInvite } from '@/features/matches/hooks';
import { ErrorScreen, LoadingScreen, NotFoundScreen } from '@/features/matches/ScreenStates';

/** Deep link futly://convite/<token>: abre partida privada pelo link do organizador. */
export default function InviteScreen() {
  const { token = '' } = useLocalSearchParams<{ token: string }>();
  const query = useMatchByInvite(token);

  if (query.isPending) return <LoadingScreen label="Abrindo convite" />;
  if (query.isError) {
    return <ErrorScreen message={query.error.message} onRetry={() => void query.refetch()} />;
  }
  if (!query.data) {
    return (
      <NotFoundScreen message="O link de convite é inválido ou expirou. Peça um novo ao organizador." />
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: query.data.title }} />
      <MatchDetails match={query.data} inviteToken={token} />
    </>
  );
}
