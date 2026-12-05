import { createContext, type ReactNode, useContext } from 'react';

/**
 * Az app szolgáltatásai (repository-k, service-ek) egy helyen: Dependency Injection.
 *
 * Itt üres, mert a `core` nem ismerheti a feature-öket. Minden feature a SAJÁT
 * szolgáltatását a domain interfésze mellett veszi fel ide, így:
 *
 * @example
 * declare module '@/core/di/ServiceProvider' {
 *   interface Services {
 *     auth: AuthService;
 *   }
 * }
 *
 * (Ugyanez a „típusbővítés” van az i18next.d.ts-ben is.) Hogy egy interfész mögött a
 * Supabase vagy egy tesztbeli „ál” változat dolgozik, azt a kompozíciós gyökér
 * (src/app/_layout.tsx), illetve a tesztekben a renderWithProviders dönti el.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- a feature-ök bővítik
export interface Services {}

const ServicesContext = createContext<Services | null>(null);

type ServiceProviderProps = {
  services: Services;
  children: ReactNode;
};

/** Az app gyökerébe kerül: innen éri el minden hook a szolgáltatásokat. */
export function ServiceProvider({ services, children }: ServiceProviderProps) {
  return <ServicesContext value={services}>{children}</ServicesContext>;
}

/**
 * Az app szolgáltatásai. Csak a feature-ök `application/` rétege használja (a hookokban),
 * a képernyők nem.
 */
export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) {
    throw new Error(
      'useServices(): hiányzik a ServiceProvider. Az appban a src/app/_layout.tsx, ' +
        'tesztben a renderWithProviders gondoskodik róla.',
    );
  }
  return services;
}
