import type { Coordinates } from '@futly/shared';
import * as Location from 'expo-location';
import { useCallback, useState } from 'react';

type LocationState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; coords: Coordinates }
  | { status: 'error'; message: string };

/**
 * Localização sob demanda: pede permissão só quando o usuário toca em "Perto de mim".
 * A posição fica apenas na memória da tela; nada é enviado para ser salvo.
 */
export function useCurrentLocation() {
  const [state, setState] = useState<LocationState>({ status: 'idle' });

  const request = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setState({
          status: 'error',
          message: 'Permissão de localização negada. Escolha a cidade nos filtros.',
        });
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setState({
        status: 'success',
        coords: { latitude: position.coords.latitude, longitude: position.coords.longitude },
      });
    } catch {
      setState({ status: 'error', message: 'Não foi possível obter sua localização agora.' });
    }
  }, []);

  const clear = useCallback(() => setState({ status: 'idle' }), []);

  return { state, request, clear };
}
