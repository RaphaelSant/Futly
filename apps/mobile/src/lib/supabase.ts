import 'expo-sqlite/localStorage/install';
import { createFutlyClient } from '@futly/supabase';
import { AppState } from 'react-native';

export const supabase = createFutlyClient({
  // Acesso literal (dot-notation) é obrigatório para o Expo embutir as variáveis.
  url: process.env.EXPO_PUBLIC_SUPABASE_URL,
  anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  options: {
    auth: {
      storage: localStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
});

// Renova o token apenas com o app em primeiro plano.
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    void supabase.auth.startAutoRefresh();
  } else {
    void supabase.auth.stopAutoRefresh();
  }
});
