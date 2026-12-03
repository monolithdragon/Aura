import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { type Theme, useThemedStyles } from '@/shared/theme';
import { AppText, Button, Screen } from '@/shared/ui';

/**
 * Ideiglenes kezdőképernyő.
 * TODO(3. feladat): a szövegeket fordítási kulcsokra cseréljük.
 */
export default function HomeScreen() {
  const styles = useThemedStyles(createStyles);

  return (
    <Screen style={styles.container}>
      <AppText variant="display" color="accent">
        Aura
      </AppText>
      <AppText color="textSecondary">Itt mindig meghallgatnak.</AppText>

      {/* Csak fejlesztés közben látszik */}
      {__DEV__ ? (
        <Button
          title="Design system"
          variant="secondary"
          onPress={() => router.push('/design-system')}
          style={styles.devButton}
        />
      ) : null}
    </Screen>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
    },
    devButton: {
      alignSelf: 'center',
      marginTop: theme.spacing.xl,
    },
  });
