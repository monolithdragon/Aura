/**
 * Magyar szövegek – a FORRÁSNYELV.
 *
 * Új szöveg mindig ide kerül először. A TypeScript ezután az en.ts-ben és a de.ts-ben
 * hibát jelez, amíg ott is fel nem veszed (ugyanazzal a kulccsal).
 *
 * Szabályok:
 * - Hangnem: barátságos, tegező („Írj egy üzenetet”), németül „du”.
 * - Változó: {{nev}} – a t() második paraméterében kell átadni.
 * - Többes szám: kulcs_one / kulcs_other, a t()-nek `count`-ot kell átadni.
 *   Magyarul a szám után egyes szám áll („3 üzenet”), ezért itt a két alak gyakran azonos.
 *
 * Az `as const` miatt a TypeScript a konkrét szövegeket is ismeri, így ellenőrizni tudja,
 * hogy minden {{változót}} átadtál-e.
 */
export const hu = {
  common: {
    appName: 'Aura',
    retry: 'Újrapróbálás',
    cancel: 'Mégse',
    yes: 'igen',
    no: 'nem',
  },
  home: {
    tagline: 'Itt mindig meghallgatnak.',
    greeting: 'Szia, {{name}}!',
    designSystem: 'Design system',
  },
  onboarding: {
    intro:
      'Itt anonim maradsz: nem kérünk e-mail-címet, telefonszámot vagy a valódi nevedet. Válassz egy becenevet, ezen szólítanak majd a hostok.',
    nameLabel: 'Hogyan szólítsunk?',
    start: 'Kezdjük',
  },
  profile: {
    displayName: {
      label: 'Felhasználónév',
      helper: '{{min}}–{{max}} karakter: betű, szám, szóköz, pont, kötőjel vagy aláhúzás.',
      roll: '🎲 Másik név',
      rollLabel: 'Másik véletlen név',
      rerolled: 'Ez a név már foglalt volt, ezért kaptál egy újat.',
      save: 'Mentés',
      changeIntro: 'Ezen a néven látnak mások a beszélgetésekben. Bármikor megváltoztathatod.',
      editHint: 'Megnyitja a névváltoztatást',
      errors: {
        tooShort: 'Legalább {{min}} karakter legyen.',
        tooLong: 'Legfeljebb {{max}} karakter lehet.',
        invalidCharacters:
          'Betűvel vagy számmal kezdődjön és végződjön. Közte szóköz, pont, kötőjel és aláhúzás is lehet.',
        invalid: 'Ez a név nem megfelelő. Próbálj egy másikat.',
        reserved: 'Ezt a nevet nem választhatod. Próbálj egy másikat.',
        taken: 'Ezt a nevet már valaki használja. Próbálj egy másikat.',
      },
    },
  },
  errors: {
    network: 'Nem érjük el a szervert. Ellenőrizd az internetkapcsolatot, és próbáld újra.',
    rateLimited: 'Túl sok próbálkozás. Várj egy kicsit, és próbáld újra.',
    unknown: 'Valami hiba történt. Próbáld újra.',
    forbidden: 'Ehhez nincs jogosultságod.',
  },
  maintenance: {
    title: 'Karbantartás',
    message:
      'Az Aurán épp karbantartás folyik, hamarosan visszajövünk. A fiókod és a beszélgetéseid biztonságban vannak.',
    autoCheck: 'Az app félpercenként magától is megnézi, véget ért-e.',
  },
  startup: {
    title: 'Nincs kapcsolat',
    message:
      'Most nem érjük el a szervert. A fiókod biztonságban van, csak a kapcsolat hiányzik. Ellenőrizd az internetet, és próbáld újra.',
    retry: 'Újrapróbálás',
  },
  staff: {
    roles: {
      anonymous: 'anonim',
      host: 'host',
      admin: 'admin',
    },
    signOut: 'Kijelentkezés',
    login: {
      title: 'Munkatárs belépés',
      intro: 'Ez a belépés a hostoknak és az adminnak szól.',
      anonymousWarning:
        'Figyelem: ezen a telefonon most {{name}} néven, anonim felhasználóként vagy bent. Ha munkatársként belépsz, ez az anonim fiók a beszélgetéseivel együtt elvész erről a telefonról.',
      email: 'E-mail-cím',
      password: 'Jelszó',
      submit: 'Belépés',
      errors: {
        emailRequired: 'Add meg az e-mail-címed.',
        passwordRequired: 'Add meg a jelszavad.',
        invalidCredentials: 'Hibás e-mail-cím vagy jelszó.',
        notStaff:
          'Ez nem munkatársi fiók. Kérd meg az admint, hogy állítsa be a szerepköröd, és lépj be újra.',
      },
    },
    twoFactor: {
      title: 'Kétlépcsős azonosítás',
      setupIntro:
        'A munkatársi fiókhoz kötelező a kétlépcsős azonosítás: a jelszó mellé egy hitelesítő app 6 jegyű kódja is kell. Telepíts egy ilyen appot (pl. Google Authenticator vagy Microsoft Authenticator), majd kezdd el a beállítást.',
      start: 'Beállítás indítása',
      addStep: '1. Add hozzá az Aurát a hitelesítő appodhoz.',
      openApp: 'Megnyitás a hitelesítő appban',
      openAppFailed:
        'Nem találtunk hitelesítő appot, amelyik megnyitná. Add hozzá kézzel, az alábbi kulccsal.',
      manualKey: 'Vagy add hozzá kézzel ezzel a kulccsal (fiók: Aura):',
      codeStep: '2. Írd be a 6 jegyű kódot, amit az app mutat.',
      verifyIntro: 'Írd be a hitelesítő appod 6 jegyű kódját.',
      codeLabel: '6 jegyű kód',
      verify: 'Ellenőrzés',
      lostDevice:
        'Elveszett vagy új a telefonod? Kérd meg az admint, hogy állítsa vissza a kétlépcsős azonosításodat.',
      errors: {
        invalidFormat: 'A kód 6 számjegyből áll.',
        wrongCode: 'Hibás kód. Nézd meg újra az appban: a kód 30 másodpercenként változik.',
      },
    },
    home: {
      greeting: 'Szia, {{name}}!',
      greetingNoName: 'Szia!',
      signedInAs: 'Munkatársként vagy bejelentkezve ({{role}}).',
      placeholder: 'Hamarosan itt jelennek meg a beszélgetéseid.',
      openDashboard: 'Admin dashboard',
    },
  },
  admin: {
    dashboard: {
      title: 'Admin dashboard',
      intro: 'Itt állíthatod be az appot. Minden módosításod bekerül a naplóba.',
    },
    overview: {
      title: 'Áttekintés',
      description: 'Hány host és anonim felhasználó van',
      privacy: 'Csak összesített számok. Üzenetet és személyes adatot ez a nézet soha nem mutat.',
      hosts: 'Hostok',
      active: 'Aktív',
      inactive: 'Letiltott',
      anonymous: 'Anonim felhasználók',
      total: 'Összesen',
      named: 'Névvel',
      newLast7Days: 'Új (7 nap)',
    },
    auditLog: {
      title: 'Napló',
      description: 'Ki, mit, mikor módosított',
      empty: 'Még nincs bejegyzés a naplóban.',
      end: 'Nincs több bejegyzés.',
      unknownActor: 'az adatbázisból (pl. Studio)',
      created: 'új',
      deleted: 'törölve',
      tables: {
        profiles: 'Profil',
        appSettings: 'Alkalmazás-beállítások',
      },
      fields: {
        role: 'Szerepkör',
        isActive: 'Aktív',
        displayName: 'Név',
        maintenanceMode: 'Karbantartási mód',
      },
    },
  },
  appSettings: {
    title: 'Alkalmazás-beállítások',
    description: 'Karbantartási mód',
    maintenance: {
      label: 'Karbantartási mód',
      description:
        'Bekapcsolva az anonim felhasználók a „Karbantartás” képernyőt látják. A munkatársak (te is) tovább használhatják az appot.',
      confirmTitle: 'Bekapcsolod a karbantartási módot?',
      confirmMessage: 'Amíg ki nem kapcsolod, az anonim felhasználók nem használhatják az appot.',
      confirm: 'Bekapcsolás',
    },
    updatedAt: 'Utoljára módosítva: {{date}}',
  },
  theme: {
    label: 'Téma',
    mode: {
      system: 'Rendszer',
      light: 'Világos',
      dark: 'Sötét',
    },
    accentLabel: 'Akcentus szín',
    accents: {
      violet: 'Ibolya',
      blue: 'Kék',
      teal: 'Türkiz',
      rose: 'Rózsa',
      amber: 'Borostyán',
    },
  },
  language: {
    label: 'Nyelv',
    system: 'Rendszer',
    systemDescription: 'A telefon nyelvét követi (most: {{language}})',
    // A nyelvek neve a felület nyelvén – a nyelvválasztóban a saját név alatt jelenik meg
    names: {
      hu: 'Magyar',
      en: 'Angol',
      de: 'Német',
    },
  },
  settings: {
    title: 'Beállítások',
    sections: {
      profile: 'Profil',
      appearance: 'Megjelenés',
      about: 'Névjegy',
    },
    version: 'Verzió',
    storedLocally: 'Ezeket a beállításokat csak ezen a telefonon tároljuk.',
  },
  showcase: {
    title: 'Design system',
    subtitle: 'Fejlesztői nézet: az alap komponensek az aktuális témában és nyelven.',
    active: 'Aktív: {{scheme}} / {{accent}} / {{language}}',
    sections: {
      theme: 'Téma',
      language: 'Nyelv',
      typography: 'Tipográfia',
      buttons: 'Gombok',
      textField: 'Beviteli mező',
      avatars: 'Avatarok',
      colors: 'Színek',
    },
    typographySample: 'Árvíztűrő tükörfúrógép',
    buttons: {
      save: 'Mentés',
      secondary: 'Másodlagos',
      ghost: 'Szerény (ghost)',
      delete: 'Törlés',
      disabled: 'Letiltva',
      fullWidth: 'Teljes szélesség, nagy',
    },
    username: {
      label: 'Felhasználónév',
      placeholder: 'pl. Csendes Bagoly',
      helper: '{{min}}–{{max}} karakter',
      tooShort_one: 'Még {{count}} karakter kell.',
      tooShort_other: 'Még {{count}} karakter kell.',
    },
  },
} as const;

/**
 * A fordítások „alakja”: ugyanazok a kulcsok, mint a magyarban, de bármilyen szöveggel.
 * Az en.ts és a de.ts ezt kapja típusként, így hiányzó vagy elgépelt kulcsnál hibát kapsz.
 */
export type TranslationShape<T> = {
  readonly [K in keyof T]: T[K] extends string ? string : TranslationShape<T[K]>;
};

export type Translations = TranslationShape<typeof hu>;
