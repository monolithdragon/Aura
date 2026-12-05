import type { Translations } from './hu';

/** Német szövegek (tegező „du” hangnem). A kulcsokat a hu.ts határozza meg. */
export const de: Translations = {
  common: {
    appName: 'Aura',
  },
  home: {
    tagline: 'Hier hört dir immer jemand zu.',
    greeting: 'Hallo, {{name}}!',
    designSystem: 'Design system',
  },
  onboarding: {
    intro:
      'Hier bleibst du anonym: Wir fragen nie nach deiner E-Mail-Adresse, Telefonnummer oder deinem echten Namen. Wähle einen Spitznamen, mit dem dich die Hosts ansprechen.',
    nameLabel: 'Wie sollen wir dich nennen?',
    start: "Los geht's",
  },
  profile: {
    displayName: {
      label: 'Benutzername',
      helper:
        '{{min}}–{{max}} Zeichen: Buchstaben, Ziffern, Leerzeichen, Punkt, Bindestrich oder Unterstrich.',
      roll: '🎲 Anderer Name',
      rollLabel: 'Anderer zufälliger Name',
      rerolled: 'Dieser Name war schon vergeben, deshalb hast du einen neuen bekommen.',
      save: 'Speichern',
      changeIntro:
        'Unter diesem Namen sehen dich die anderen in Gesprächen. Du kannst ihn jederzeit ändern.',
      editHint: 'Öffnet die Namensänderung',
      errors: {
        tooShort: 'Mindestens {{min}} Zeichen.',
        tooLong: 'Höchstens {{max}} Zeichen.',
        invalidCharacters:
          'Beginne und ende mit einem Buchstaben oder einer Ziffer. Dazwischen sind Leerzeichen, Punkt, Bindestrich und Unterstrich erlaubt.',
        invalid: 'Dieser Name ist nicht erlaubt. Versuch einen anderen.',
        reserved: 'Diesen Namen kannst du nicht wählen. Versuch einen anderen.',
        taken: 'Diesen Namen verwendet schon jemand. Versuch einen anderen.',
      },
    },
  },
  errors: {
    network:
      'Wir erreichen den Server nicht. Prüfe deine Internetverbindung und versuch es noch einmal.',
    rateLimited: 'Zu viele Versuche. Warte kurz und versuch es noch einmal.',
    unknown: 'Etwas ist schiefgelaufen. Versuch es noch einmal.',
  },
  startup: {
    title: 'Keine Verbindung',
    message:
      'Wir erreichen den Server gerade nicht. Dein Konto ist sicher, es fehlt nur die Verbindung. Prüfe dein Internet und versuch es noch einmal.',
    retry: 'Erneut versuchen',
  },
  staff: {
    roles: {
      host: 'Host',
      admin: 'Admin',
    },
    signOut: 'Abmelden',
    login: {
      title: 'Anmeldung für Mitarbeitende',
      intro: 'Diese Anmeldung ist für die Hosts und den Admin.',
      anonymousWarning:
        'Achtung: Auf diesem Handy bist du gerade anonym als {{name}} angemeldet. Wenn du dich als Mitarbeiter:in anmeldest, geht dieses anonyme Konto mit seinen Gesprächen auf diesem Handy verloren.',
      email: 'E-Mail-Adresse',
      password: 'Passwort',
      submit: 'Anmelden',
      errors: {
        emailRequired: 'Gib deine E-Mail-Adresse ein.',
        passwordRequired: 'Gib dein Passwort ein.',
        invalidCredentials: 'E-Mail-Adresse oder Passwort ist falsch.',
        notStaff:
          'Das ist kein Mitarbeiterkonto. Bitte den Admin, deine Rolle einzustellen, und melde dich dann erneut an.',
      },
    },
    twoFactor: {
      title: 'Zwei-Faktor-Authentifizierung',
      setupIntro:
        'Für Mitarbeiterkonten ist die Zwei-Faktor-Authentifizierung Pflicht: Neben dem Passwort brauchst du einen 6-stelligen Code aus einer Authenticator-App. Installiere eine (z. B. Google Authenticator oder Microsoft Authenticator) und starte dann die Einrichtung.',
      start: 'Einrichtung starten',
      addStep: '1. Füge Aura in deiner Authenticator-App hinzu.',
      openApp: 'In der Authenticator-App öffnen',
      openAppFailed:
        'Wir haben keine Authenticator-App gefunden, die das öffnen kann. Füge Aura manuell mit dem Schlüssel unten hinzu.',
      manualKey: 'Oder füge Aura manuell mit diesem Schlüssel hinzu (Konto: Aura):',
      codeStep: '2. Gib den 6-stelligen Code ein, den die App anzeigt.',
      verifyIntro: 'Gib den 6-stelligen Code aus deiner Authenticator-App ein.',
      codeLabel: '6-stelliger Code',
      verify: 'Bestätigen',
      lostDevice:
        'Handy verloren oder neu? Bitte den Admin, deine Zwei-Faktor-Authentifizierung zurückzusetzen.',
      errors: {
        invalidFormat: 'Der Code hat 6 Ziffern.',
        wrongCode:
          'Falscher Code. Schau noch einmal in die App: Der Code ändert sich alle 30 Sekunden.',
      },
    },
    home: {
      greeting: 'Hallo, {{name}}!',
      greetingNoName: 'Hallo!',
      signedInAs: 'Du bist als Mitarbeiter:in angemeldet ({{role}}).',
      placeholder: 'Deine Gespräche erscheinen bald hier.',
    },
  },
  theme: {
    label: 'Design',
    mode: {
      system: 'System',
      light: 'Hell',
      dark: 'Dunkel',
    },
    accentLabel: 'Akzentfarbe',
    accents: {
      violet: 'Violett',
      blue: 'Blau',
      teal: 'Türkis',
      rose: 'Rosa',
      amber: 'Bernstein',
    },
  },
  language: {
    label: 'Sprache',
    system: 'System',
    systemDescription: 'Folgt deinem Telefon (jetzt: {{language}})',
    names: {
      hu: 'Ungarisch',
      en: 'Englisch',
      de: 'Deutsch',
    },
  },
  settings: {
    title: 'Einstellungen',
    sections: {
      profile: 'Profil',
      appearance: 'Darstellung',
      about: 'Über die App',
    },
    version: 'Version',
    storedLocally: 'Diese Einstellungen werden nur auf diesem Telefon gespeichert.',
  },
  showcase: {
    title: 'Design system',
    subtitle:
      'Entwickleransicht: die Basiskomponenten im aktuellen Design und in der aktuellen Sprache.',
    active: 'Aktiv: {{scheme}} / {{accent}} / {{language}}',
    sections: {
      theme: 'Design',
      language: 'Sprache',
      typography: 'Typografie',
      buttons: 'Schaltflächen',
      textField: 'Eingabefeld',
      avatars: 'Avatare',
      colors: 'Farben',
    },
    typographySample: 'Zwölf Boxkämpfer jagen Viktor quer über den großen Sylter Deich',
    buttons: {
      save: 'Speichern',
      secondary: 'Sekundär',
      ghost: 'Dezent (ghost)',
      delete: 'Löschen',
      disabled: 'Deaktiviert',
      fullWidth: 'Volle Breite, groß',
    },
    username: {
      label: 'Benutzername',
      placeholder: 'z. B. Stille Eule',
      helper: '{{min}}–{{max}} Zeichen',
      tooShort_one: 'Noch {{count}} Zeichen.',
      tooShort_other: 'Noch {{count}} Zeichen.',
    },
  },
};
