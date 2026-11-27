import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <div
      role="status"
      className="bg-warning px-4 py-2 text-center text-sm font-semibold text-black"
    >
      Você está sem conexão. Algumas ações ficarão indisponíveis até a internet voltar.
    </div>
  );
}
