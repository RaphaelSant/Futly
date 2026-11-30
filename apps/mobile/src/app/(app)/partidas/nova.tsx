import { MatchForm } from '@/features/matches/MatchForm';
import { useMyProfile } from '@/features/matches/hooks';
import { LoadingScreen } from '@/features/matches/ScreenStates';

export default function NewMatchScreen() {
  const profile = useMyProfile();
  if (profile.isPending) return <LoadingScreen label="Carregando" />;
  return <MatchForm match={null} initialCityId={profile.data?.city_id ?? ''} />;
}
