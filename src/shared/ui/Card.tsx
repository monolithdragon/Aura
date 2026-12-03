import { StyleSheet, View, type ViewProps } from 'react-native';

import { type Theme, useThemedStyles } from '@/shared/theme';

export type CardProps = ViewProps & {
  /** Legyen-e belső margó (alapból igen) */
  padded?: boolean;
};

/** Kiemelt, enyhén árnyékolt felület összetartozó tartalomnak. */
export function Card({ padded = true, style, ...rest }: CardProps) {
  const styles = useThemedStyles(createStyles);
  return <View style={[styles.card, padded && styles.padded, style]} {...rest} />;
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.lg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border,
      boxShadow: theme.elevation.sm,
      gap: theme.spacing.sm,
    },
    padded: {
      padding: theme.spacing.lg,
    },
  });
