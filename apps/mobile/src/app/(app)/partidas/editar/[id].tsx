import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Alert } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { MatchForm } from '@/features/matches/MatchForm';
import { useMatch } from '@/features/matches/hooks';
import { ErrorScreen, LoadingScreen, NotFoundScreen } from '@/features/matches/ScreenStates';

/** Só o organizador edita (a tela checa; o RLS garante). */
export default function EditMatchScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const query = useMatch(id);

  if (query.isPending) return <LoadingScreen label="Carregando partida" />;
  if (query.isError) {
    return <ErrorScreen message={query.error.message} onRetry={() => void query.refetch()} />;
  }
  if (!query.data) return <NotFoundScreen message="A partida não existe ou é privada." />;
  if (query.data.organizer_id !== session?.user.id) {
    return (
      <View style={{ padding: 20 }}>
        <Alert tone="error">Só o organizador pode editar esta partida.</Alert>
      </View>
    );
  }
  if (query.data.status !== 'scheduled') {
    return (
      <View style={{ padding: 20 }}>
        <Alert tone="error">Partidas canceladas ou encerradas não podem ser editadas.</Alert>
      </View>
    );
  }
  return <MatchForm match={query.data} initialCityId={query.data.city_id} />;
}
