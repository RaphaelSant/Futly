import { useCallback, useState } from 'react';
import type { Coordinates } from '@futly/shared';

type GeoState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; coords: Coordinates }
  | { status: 'error'; message: string };

/**
 * Localização sob demanda: só pede permissão quando o usuário clica.
 * A posição fica apenas na memória da página; nada é salvo no servidor.
 */
export function useGeolocation() {
  const [state, setState] = useState<GeoState>({ status: 'idle' });

  const request = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setState({ status: 'error', message: 'Seu navegador não informa a localização.' });
      return;
    }
    setState({ status: 'loading' });
    navigator.geolocation.getCurrentPosition(
      (position) =>
        setState({
          status: 'success',
          coords: { latitude: position.coords.latitude, longitude: position.coords.longitude },
        }),
      (error) =>
        setState({
          status: 'error',
          message:
            error.code === error.PERMISSION_DENIED
              ? 'Permissão de localização negada. Escolha a cidade nos filtros.'
              : 'Não foi possível obter sua localização agora.',
        }),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  }, []);

  const clear = useCallback(() => setState({ status: 'idle' }), []);

  return { state, request, clear };
}
