import type { Translations } from './hu';

/** Német szövegek (tegező „du” hangnem). A kulcsokat a hu.ts határozza meg. */
export const de: Translations = {
  common: {
    appName: 'Aura',
    retry: 'Erneut versuchen',
    cancel: 'Abbrechen',
    yes: 'ja',
    no: 'nein',
  },
  home: {
    tagline: 'Hier hört dir immer jemand zu.',
    greeting: 'Hallo, {{name}}!',
    designSystem: 'Design system',
  },
  hostDirectory: {
    intro:
      'Wähle jemanden, mit dem du gern reden möchtest. Du kannst jedem Host schreiben, jedem in einem eigenen Gespräch.',
    empty: 'Gerade ist noch kein Host erreichbar. Schau später wieder vorbei!',
    noBio: 'Noch keine Vorstellung.',
    openHint: 'Öffnet die Vorstellung',
    unavailable: 'Dieser Host ist gerade nicht erreichbar.',
    sendMessage: 'Nachricht schreiben',
    privacy: 'In der App seht nur ihr beide euer Gespräch.',
  },
  chat: {
    unavailable: 'Dieses Gespräch ist nicht verfügbar.',
    comingSoon: 'Hier werdet ihr miteinander schreiben. Nachrichten kommen bald.',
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
    bio: {
      title: 'Meine Vorstellung',
      label: 'Vorstellung',
      intro:
        'Ein paar Sätze über dich. Anonyme Nutzer:innen sehen das in der Host-Liste, bevor sie dir schreiben.',
      placeholder: 'z. B. Ich höre dir gern zu, wenn du einen schweren Tag hattest.',
      counter: '{{length}}/{{max}}',
      tooLong: 'Höchstens {{max}} Zeichen.',
      save: 'Speichern',
    },
  },
  errors: {
    network:
      'Wir erreichen den Server nicht. Prüfe deine Internetverbindung und versuch es noch einmal.',
    rateLimited: 'Zu viele Versuche. Warte kurz und versuch es noch einmal.',
    unknown: 'Etwas ist schiefgelaufen. Versuch es noch einmal.',
    forbidden: 'Dazu hast du keine Berechtigung.',
  },
  maintenance: {
    title: 'Wartung',
    message:
      'Aura wird gerade gewartet, wir sind bald zurück. Dein Konto und deine Gespräche sind sicher.',
    autoCheck: 'Die App prüft auch selbst alle 30 Sekunden, ob die Wartung vorbei ist.',
  },
  startup: {
    title: 'Keine Verbindung',
    message:
      'Wir erreichen den Server gerade nicht. Dein Konto ist sicher, es fehlt nur die Verbindung. Prüfe dein Internet und versuch es noch einmal.',
    retry: 'Erneut versuchen',
  },
  staff: {
    roles: {
      anonymous: 'anonym',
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
        accountDisabled:
          'Der Admin hat dein Konto gesperrt. Wenn du denkst, dass das ein Fehler ist, melde dich beim Admin.',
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
      openDashboard: 'Admin-Dashboard',
      editBio: 'Meine Vorstellung',
    },
  },
  admin: {
    dashboard: {
      title: 'Admin-Dashboard',
      intro: 'Hier stellst du die App ein. Jede Änderung wird im Protokoll festgehalten.',
    },
    overview: {
      title: 'Übersicht',
      description: 'Wie viele Hosts und anonyme Nutzer es gibt',
      privacy: 'Nur Gesamtzahlen. Diese Ansicht zeigt nie Nachrichten oder persönliche Daten.',
      hosts: 'Hosts',
      active: 'Aktiv',
      inactive: 'Gesperrt',
      anonymous: 'Anonyme Nutzer',
      total: 'Gesamt',
      named: 'Mit Namen',
      newLast7Days: 'Neu (7 Tage)',
    },
    auditLog: {
      title: 'Protokoll',
      description: 'Wer hat wann was geändert',
      empty: 'Das Protokoll hat noch keine Einträge.',
      end: 'Keine weiteren Einträge.',
      unknownActor: 'aus der Datenbank (z. B. Studio)',
      created: 'neu',
      deleted: 'gelöscht',
      tables: {
        profiles: 'Profil',
        appSettings: 'App-Einstellungen',
        twoFactor: 'Zwei-Faktor-Authentifizierung',
      },
      fields: {
        role: 'Rolle',
        isActive: 'Aktiv',
        displayName: 'Name',
        maintenanceMode: 'Wartungsmodus',
        twoFactor: '2FA eingerichtet',
      },
    },
  },
  appSettings: {
    title: 'App-Einstellungen',
    description: 'Wartungsmodus',
    maintenance: {
      label: 'Wartungsmodus',
      description:
        'Wenn er an ist, sehen anonyme Nutzer den Bildschirm „Wartung“. Mitarbeitende (auch du) können die App weiter nutzen.',
      confirmTitle: 'Wartungsmodus einschalten?',
      confirmMessage: 'Bis du ihn ausschaltest, können anonyme Nutzer die App nicht verwenden.',
      confirm: 'Einschalten',
    },
    updatedAt: 'Zuletzt geändert: {{date}}',
  },
  hosts: {
    title: 'Hosts',
    description: 'Neuer Host, Sperren, 2FA zurücksetzen',
    intro:
      'Hier legst du neue Hosts an und sperrst sie. Wenn ein Host sein Handy verliert, kannst du hier die Zwei-Faktor-Authentifizierung (2FA) zurücksetzen.',
    add: 'Neuer Host',
    empty: 'Noch keine Hosts. Lege den ersten mit „Neuer Host“ an.',
    active: 'Aktiv',
    inactive: 'Gesperrt',
    twoFactorOn: '2FA: eingerichtet',
    twoFactorOff: '2FA: noch nicht eingerichtet',
    lastSignIn: 'Zuletzt angemeldet: {{date}}',
    neverSignedIn: 'Noch nie angemeldet',
    resetTwoFactor: '2FA zurücksetzen',
    deactivate: 'Sperren',
    reactivate: 'Entsperren',
    resetConfirm: {
      title: '2FA von {{name}} zurücksetzen?',
      message:
        '{{name}} wird auf allen Handys abgemeldet und richtet bei der nächsten Anmeldung eine neue Authenticator-App ein. Das Passwort bleibt gleich.',
      confirm: 'Zurücksetzen',
    },
    deactivateConfirm: {
      title: 'Konto von {{name}} sperren?',
      message:
        '{{name}} wird auf allen Handys abgemeldet und kann sich nicht anmelden, bis du das Konto entsperrst. Das Konto und die Gespräche bleiben erhalten.',
      confirm: 'Sperren',
    },
    new: {
      title: 'Neuer Host',
      intro:
        'Der neue Host meldet sich mit dieser E-Mail-Adresse und diesem Passwort an (Einstellungen → 7-mal auf die Zeile „Version“ tippen) und richtet bei der ersten Anmeldung die Zwei-Faktor-Authentifizierung ein.',
      name: 'Name',
      email: 'E-Mail-Adresse',
      password: 'Startpasswort',
      rollPassword: '🎲 Anderes Passwort',
      rollPasswordLabel: 'Anderes zufälliges Passwort',
      handOver: 'Gib es persönlich oder über einen sicheren Kanal weiter, nicht per E-Mail.',
      submit: 'Host anlegen',
      created: '✅ {{name}} wurde angelegt',
      createdIntro: 'Gib diese Daten weiter. Das Passwort siehst du später nicht mehr.',
      done: 'Fertig',
      errors: {
        emailRequired: 'Gib die E-Mail-Adresse ein.',
        emailInvalid: 'Das ist keine gültige E-Mail-Adresse.',
        emailTaken: 'Mit dieser E-Mail-Adresse gibt es schon ein Konto.',
        weakPassword: 'Der Server findet das Passwort zu schwach. Hol dir ein anderes.',
      },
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
