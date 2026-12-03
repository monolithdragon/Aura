import { Pressable, StyleSheet, View } from 'react-native';

import {
  ACCENTS,
  type AccentName,
  getTheme,
  type Theme,
  useTheme,
  useThemedStyles,
} from '@/shared/theme';

/** TODO(3. feladat): a neveket fordítási kulcsokra cseréljük. */
const ACCENT_LABELS: Record<AccentName, string> = {
  violet: 'Ibolya',
  blue: 'Kék',
  teal: 'Türkiz',
  rose: 'Rózsa',
  amber: 'Borostyán',
};

export type AccentPickerProps = {
  value: AccentName;
  onChange: (accent: AccentName) => void;
};

/** Színminták az akcentus szín kiválasztásához. A kiválasztottat gyűrű jelzi. */
export function AccentPicker({ value, onChange }: AccentPickerProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Akcentus szín" style={styles.row}>
      {ACCENTS.map((accent) => {
        const selected = accent === value;
        // A minta az aktuális (világos/sötét) témában mutatja az adott akcentust
        const swatchColor = getTheme(theme.scheme, accent).colors.accent;
        return (
          <Pressable
            key={accent}
            accessibilityRole="radio"
            accessibilityLabel={ACCENT_LABELS[accent]}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(accent)}
            style={[styles.ring, selected && styles.ringSelected]}
          >
            <View style={[styles.swatch, { backgroundColor: swatchColor }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const SWATCH_SIZE = 32;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    ring: {
      width: theme.minTouchSize,
      height: theme.minTouchSize,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.full,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    ringSelected: {
      borderColor: theme.colors.text,
    },
    swatch: {
      width: SWATCH_SIZE,
      height: SWATCH_SIZE,
      borderRadius: SWATCH_SIZE / 2,
    },
  });
