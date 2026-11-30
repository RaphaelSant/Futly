import { Link } from 'react-router';
import { Card } from '../components/ui';
import { useMyProfile } from '../features/profile/queries';

export function HomePage() {
  const profile = useMyProfile();
  const firstName = profile.data?.display_name.split(' ')[0];

  return (
    <div className="flex flex-col gap-8">
      <section>
        <p className="text-sm font-semibold tracking-widest text-primary uppercase">Bem-vindo</p>
        <h1 className="mt-1 font-display text-4xl font-black">
          {firstName ? `E aí, ${firstName}!` : 'E aí, craque!'}
        </h1>
        <p className="mt-2 max-w-xl text-text-secondary">
          Encontre partidas perto de você ou organize a sua. Confirmação de presença e estatísticas
          chegam nas próximas etapas.
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <h2 className="text-lg font-bold">Complete seu perfil</h2>
          <p className="mt-1 text-sm text-text-secondary">
            Posição, pé dominante e cidade ajudam organizadores a montar os times.
          </p>
          <Link
            to="/perfil"
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary-hover"
          >
            Editar perfil
          </Link>
        </Card>
        <Card>
          <h2 className="text-lg font-bold">Explorar partidas</h2>
          <p className="mt-1 text-sm text-text-secondary">
            Veja no mapa as partidas públicas perto de você em Rondônia.
          </p>
          <Link
            to="/explorar"
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary-hover"
          >
            Explorar
          </Link>
        </Card>
        <Card className="sm:col-span-2">
          <h2 className="text-lg font-bold">Organize uma partida</h2>
          <p className="mt-1 text-sm text-text-secondary">
            Escolha o local, o horário e as vagas. Pública no mapa ou privada só com link.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/partidas/nova"
              className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-on-primary hover:bg-primary-hover"
            >
              Criar partida
            </Link>
            <Link
              to="/minhas-partidas"
              className="inline-flex min-h-11 items-center rounded-xl border border-border bg-surface px-5 text-sm font-bold hover:bg-surface-raised"
            >
              Minhas partidas
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
