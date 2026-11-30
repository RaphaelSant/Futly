import { Stack, useLocalSearchParams } from 'expo-router';
import { MatchDetails } from '@/features/matches/MatchDetails';
import { useMatch } from '@/features/matches/hooks';
import { ErrorScreen, LoadingScreen, NotFoundScreen } from '@/features/matches/ScreenStates';

export default function MatchScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const query = useMatch(id);

  if (query.isPending) return <LoadingScreen label="Carregando partida" />;
  if (query.isError) {
    return <ErrorScreen message={query.error.message} onRetry={() => void query.refetch()} />;
  }
  if (!query.data) {
    return (
      <NotFoundScreen message="Ela pode ter sido removida ou ser privada. Partidas privadas abrem só pelo link de convite." />
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: query.data.title }} />
      <MatchDetails match={query.data} />
    </>
  );
}
