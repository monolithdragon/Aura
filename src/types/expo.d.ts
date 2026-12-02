// Az Expo globális típusai (pl. process.env.EXPO_PUBLIC_*, kép- és betűtípus-importok).
// Az `expo start` ugyanezt az expo-env.d.ts fájlba generálja, de az nincs a gitben,
// ezért egy friss klónozásnál (pl. CI) a `npm run typecheck` nélküle hibát adna.
/// <reference types="expo/types" />
