import type { ReactNode } from 'react';
import { ScrollView, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';

import { type Theme, useThemedStyles } from '@/shared/theme';

export type ScreenProps = {
  children: ReactNode;
  /** Görgethető legyen-e a tartalom (hosszú képernyőknél) */
  scroll?: boolean;
  /** Legyen-e belső margó (padding) */
  padded?: boolean;
  /** Mely széleken hagyjon helyet a notch, az állapotsor és a navigációs sáv miatt */
  edges?: readonly Edge[];
  /** A tartalom stílusa */
  style?: StyleProp<ViewStyle>;
};

/**
 * Minden képernyő alapja: téma szerinti háttér + biztonságos terület (notch, állapotsor).
 */
export function Screen({
  children,
  scroll = false,
  padded = true,
  edges = ['top', 'bottom', 'left', 'right'],
  style,
}: ScreenProps) {
  const styles = useThemedStyles(createStyles);
  const contentStyle = [styles.content, padded && styles.padded, style];

  return (
    <SafeAreaView style={styles.root} edges={edges}>
      {scroll ? (
        <ScrollView contentContainerStyle={contentStyle} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    fill: {
      flex: 1,
    },
    content: {
      gap: theme.spacing.lg,
    },
    padded: {
      padding: theme.spacing.lg,
    },
  });
