import type { Translations } from './hu';

/** Angol szövegek. A kulcsokat a hu.ts határozza meg – a TypeScript ellenőrzi. */
export const en: Translations = {
  common: {
    appName: 'Aura',
    retry: 'Try again',
    cancel: 'Cancel',
    yes: 'yes',
    no: 'no',
  },
  home: {
    tagline: 'Someone here always listens.',
    greeting: 'Hi, {{name}}!',
    designSystem: 'Design system',
  },
  hostDirectory: {
    intro:
      'Choose someone you would like to talk to. You can write to any host, each in a separate conversation.',
    empty: 'No hosts are available yet. Check back later!',
    noBio: 'No introduction yet.',
    openHint: 'Opens their introduction',
    unavailable: 'This host is not available right now.',
    sendMessage: 'Send a message',
    privacy: 'In the app, only the two of you can see your conversation.',
  },
  chat: {
    unavailable: 'This conversation is not available.',
    comingSoon: 'This is where you will talk. Messaging is coming soon.',
  },
  onboarding: {
    intro:
      'You stay anonymous here: we never ask for your email, phone number or real name. Pick a nickname. The hosts will call you by it.',
    nameLabel: 'What should we call you?',
    start: "Let's start",
  },
  profile: {
    displayName: {
      label: 'Username',
      helper: '{{min}}–{{max}} characters: letters, numbers, spaces, dots, hyphens or underscores.',
      roll: '🎲 Another name',
      rollLabel: 'Another random name',
      rerolled: 'That name was already taken, so here is a new one.',
      save: 'Save',
      changeIntro: 'Others see you by this name in conversations. You can change it any time.',
      editHint: 'Opens the name change',
      errors: {
        tooShort: 'Use at least {{min}} characters.',
        tooLong: 'Use at most {{max}} characters.',
        invalidCharacters:
          'Start and end with a letter or number. Spaces, dots, hyphens and underscores are fine in between.',
        invalid: 'This name is not allowed. Try another one.',
        reserved: "You can't use this name. Try another one.",
        taken: 'Someone is already using this name. Try another one.',
      },
    },
    bio: {
      title: 'My introduction',
      label: 'Introduction',
      intro:
        'A few sentences about yourself. Anonymous users see this in the host list before they write to you.',
      placeholder: 'e.g. I am happy to listen if you had a hard day.',
      counter: '{{length}}/{{max}}',
      tooLong: 'Use at most {{max}} characters.',
      save: 'Save',
    },
  },
  errors: {
    network: "We can't reach the server. Check your internet connection and try again.",
    rateLimited: 'Too many attempts. Wait a little and try again.',
    unknown: 'Something went wrong. Please try again.',
    forbidden: "You don't have permission to do this.",
  },
  maintenance: {
    title: 'Maintenance',
    message:
      "Aura is under maintenance right now. We'll be back soon. Your account and your conversations are safe.",
    autoCheck: 'The app also checks by itself every 30 seconds whether it is over.',
  },
  startup: {
    title: 'No connection',
    message:
      "We can't reach the server right now. Your account is safe, only the connection is missing. Check your internet and try again.",
    retry: 'Try again',
  },
  staff: {
    roles: {
      anonymous: 'anonymous',
      host: 'host',
      admin: 'admin',
    },
    signOut: 'Sign out',
    login: {
      title: 'Staff sign-in',
      intro: 'This sign-in is for hosts and the admin.',
      anonymousWarning:
        'Heads up: on this phone you are currently signed in anonymously as {{name}}. If you sign in as staff, this anonymous account and its conversations will be lost from this phone.',
      email: 'Email',
      password: 'Password',
      submit: 'Sign in',
      errors: {
        emailRequired: 'Enter your email address.',
        passwordRequired: 'Enter your password.',
        invalidCredentials: 'Wrong email or password.',
        notStaff:
          'This is not a staff account. Ask the admin to set your role, then sign in again.',
        accountDisabled:
          'The admin has disabled your account. If you think this is a mistake, let them know.',
      },
    },
    twoFactor: {
      title: 'Two-step verification',
      setupIntro:
        'Staff accounts require two-step verification: besides your password, you also need a 6-digit code from an authenticator app. Install one (for example Google Authenticator or Microsoft Authenticator), then start the setup.',
      start: 'Start setup',
      addStep: '1. Add Aura to your authenticator app.',
      openApp: 'Open in authenticator app',
      openAppFailed:
        "We couldn't find an authenticator app to open. Add it manually with the key below.",
      manualKey: 'Or add it manually with this key (account: Aura):',
      codeStep: '2. Enter the 6-digit code the app shows.',
      verifyIntro: 'Enter the 6-digit code from your authenticator app.',
      codeLabel: '6-digit code',
      verify: 'Verify',
      lostDevice: 'Lost or new phone? Ask the admin to reset your two-step verification.',
      errors: {
        invalidFormat: 'The code has 6 digits.',
        wrongCode: 'Wrong code. Check the app again: the code changes every 30 seconds.',
      },
    },
    home: {
      greeting: 'Hi, {{name}}!',
      greetingNoName: 'Hi!',
      signedInAs: 'You are signed in as staff ({{role}}).',
      placeholder: 'Your conversations will show up here soon.',
      openDashboard: 'Admin dashboard',
      editBio: 'My introduction',
    },
  },
  admin: {
    dashboard: {
      title: 'Admin dashboard',
      intro: 'Configure the app here. Every change you make is recorded in the log.',
    },
    overview: {
      title: 'Overview',
      description: 'How many hosts and anonymous users there are',
      privacy: 'Totals only. This view never shows messages or personal data.',
      hosts: 'Hosts',
      active: 'Active',
      inactive: 'Disabled',
      anonymous: 'Anonymous users',
      total: 'Total',
      named: 'With a name',
      newLast7Days: 'New (7 days)',
    },
    auditLog: {
      title: 'Log',
      description: 'Who changed what, and when',
      empty: 'The log has no entries yet.',
      end: 'No more entries.',
      unknownActor: 'from the database (e.g. Studio)',
      created: 'new',
      deleted: 'deleted',
      tables: {
        profiles: 'Profile',
        appSettings: 'App settings',
        twoFactor: 'Two-step verification',
      },
      fields: {
        role: 'Role',
        isActive: 'Active',
        displayName: 'Name',
        maintenanceMode: 'Maintenance mode',
        twoFactor: '2FA set up',
      },
    },
  },
  appSettings: {
    title: 'App settings',
    description: 'Maintenance mode',
    maintenance: {
      label: 'Maintenance mode',
      description:
        'When on, anonymous users see the “Maintenance” screen. Staff (you too) can keep using the app.',
      confirmTitle: 'Turn on maintenance mode?',
      confirmMessage: 'Anonymous users cannot use the app until you turn it off.',
      confirm: 'Turn on',
    },
    updatedAt: 'Last changed: {{date}}',
  },
  hosts: {
    title: 'Hosts',
    description: 'New host, disabling, resetting 2FA',
    intro:
      'Create new hosts and disable them here. If a host loses their phone, you can reset their two-step verification (2FA) here.',
    add: 'New host',
    empty: 'No hosts yet. Create the first one with the “New host” button.',
    active: 'Active',
    inactive: 'Disabled',
    twoFactorOn: '2FA: set up',
    twoFactorOff: '2FA: not set up yet',
    lastSignIn: 'Last sign-in: {{date}}',
    neverSignedIn: 'Has not signed in yet',
    resetTwoFactor: 'Reset 2FA',
    deactivate: 'Disable',
    reactivate: 'Reactivate',
    resetConfirm: {
      title: 'Reset 2FA for {{name}}?',
      message:
        '{{name}} will be signed out on every phone and will set up a new authenticator app at the next sign-in. The password stays the same.',
      confirm: 'Reset',
    },
    deactivateConfirm: {
      title: 'Disable the account of {{name}}?',
      message:
        '{{name}} will be signed out on every phone and cannot sign in until you reactivate the account. The account and its conversations are kept.',
      confirm: 'Disable',
    },
    new: {
      title: 'New host',
      intro:
        'The new host signs in with this email and password (Settings → tap the Version row 7 times) and sets up two-step verification at the first sign-in.',
      name: 'Name',
      email: 'Email',
      password: 'Initial password',
      rollPassword: '🎲 Another password',
      rollPasswordLabel: 'Another random password',
      handOver: 'Hand it over in person or through a secure channel, not by email.',
      submit: 'Create host',
      created: '✅ {{name}} has been created',
      createdIntro: 'Hand these details over. You will not see the password again.',
      done: 'Done',
      errors: {
        emailRequired: 'Enter the email address.',
        emailInvalid: 'This is not a valid email address.',
        emailTaken: 'There is already an account with this email address.',
        weakPassword: 'The server found the password too weak. Get another one.',
      },
    },
  },
  theme: {
    label: 'Theme',
    mode: {
      system: 'System',
      light: 'Light',
      dark: 'Dark',
    },
    accentLabel: 'Accent color',
    accents: {
      violet: 'Violet',
      blue: 'Blue',
      teal: 'Teal',
      rose: 'Rose',
      amber: 'Amber',
    },
  },
  language: {
    label: 'Language',
    system: 'System',
    systemDescription: 'Follows your phone (now: {{language}})',
    names: {
      hu: 'Hungarian',
      en: 'English',
      de: 'German',
    },
  },
  settings: {
    title: 'Settings',
    sections: {
      profile: 'Profile',
      appearance: 'Appearance',
      about: 'About',
    },
    version: 'Version',
    storedLocally: 'These settings are stored only on this phone.',
  },
  showcase: {
    title: 'Design system',
    subtitle: 'Developer view: the base components in the current theme and language.',
    active: 'Active: {{scheme}} / {{accent}} / {{language}}',
    sections: {
      theme: 'Theme',
      language: 'Language',
      typography: 'Typography',
      buttons: 'Buttons',
      textField: 'Text field',
      avatars: 'Avatars',
      colors: 'Colors',
    },
    typographySample: 'The quick brown fox jumps over the lazy dog',
    buttons: {
      save: 'Save',
      secondary: 'Secondary',
      ghost: 'Subtle (ghost)',
      delete: 'Delete',
      disabled: 'Disabled',
      fullWidth: 'Full width, large',
    },
    username: {
      label: 'Username',
      placeholder: 'e.g. Quiet Owl',
      helper: '{{min}}–{{max}} characters',
      tooShort_one: 'Type {{count}} more character.',
      tooShort_other: 'Type {{count}} more characters.',
    },
  },
};
