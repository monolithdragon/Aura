import type { Href } from 'expo-router';

import type { TFunction } from '@/shared/i18n';

/**
 * Egy szekció az admin dashboardon (Registry minta).
 *
 * Minden feature a SAJÁT szekcióját írja le így (pl. `appSettingsSection`), a dashboard
 * pedig csak a kapott listát mutatja. Új szekcióhoz így a dashboard kódja nem változik:
 * kell egy leírás, egy útvonal a `src/app/staff/admin/` mappában, és egy sor a listában
 * (`src/app/staff/admin/index.tsx`).
 */
export type DashboardSection = {
  /** Egyedi azonosító (a lista kulcsa) */
  id: string;
  /** Az útvonal, ahová a szekció visz */
  href: Href;
  /** Egy emoji a szekció neve előtt */
  icon: string;
  /** A szekció neve, a felület nyelvén. A `t` a fordító függvény */
  title: (t: TFunction) => string;
  /** Egy rövid mondat arról, mi van a szekcióban */
  description: (t: TFunction) => string;
};
