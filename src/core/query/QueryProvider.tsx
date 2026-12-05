import { focusManager, type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { createQueryClient } from './queryClient';

type QueryProviderProps = {
  children: ReactNode;
  /** Tesztben saját kliens adható át. Az appban magától jön létre */
  client?: QueryClient;
};

/**
 * A TanStack Query bekapcsolása az app számára (`useQuery`, `useMutation`).
 * Az app gyökerébe kerül (src/app/_layout.tsx).
 */
export function QueryProvider({ children, client }: QueryProviderProps) {
  // A kliens egyszer jön létre, és az újrarajzolások között is megmarad
  const [queryClient] = useState(() => client ?? createQueryClient());

  useEffect(() => {
    // Mobilon nincs „ablakfókusz”: azt, hogy az app előtérbe került, az AppState jelzi.
    // Ilyenkor a TanStack Query magától frissíti az elavult adatokat.
    if (Platform.OS === 'web') {
      return;
    }
    const subscription = AppState.addEventListener('change', (status) => {
      focusManager.setFocused(status === 'active');
    });
    return () => subscription.remove();
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
