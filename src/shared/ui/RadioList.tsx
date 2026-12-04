import { Pressable, StyleSheet, View } from 'react-native';

import { type Theme, useThemedStyles } from '@/shared/theme';

import { AppText } from './AppText';

export type RadioOption<T extends string> = {
  value: T;
  label: string;
  /** Halványabb második sor a felirat alatt (nem kötelező) */
  description?: string;
};

export type RadioListProps<T extends string> = {
  options: readonly RadioOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** A lista neve a képernyőolvasónak (pl. „Nyelv”) */
  accessibilityLabel: string;
};

/**
 * Függőleges lista egymást kizáró lehetőségekből (rádiógombok).
 * Akkor jó, ha a lehetőségek nem férnek el egy SegmentedControlban, vagy leírás is tartozik
 * hozzájuk. Minden sor teljes szélességében megérinthető, és legalább 48 pont magas.
 */
export function RadioList<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: RadioListProps<T>) {
  const styles = useThemedStyles(createStyles);

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            // A képernyőolvasó a feliratot és a leírást együtt olvassa fel
            accessibilityLabel={
              option.description ? `${option.label}, ${option.description}` : option.label
            }
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.row,
              index > 0 && styles.divider,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.texts}>
              <AppText>{option.label}</AppText>
              {option.description ? (
                <AppText variant="caption" color="textSecondary">
                  {option.description}
                </AppText>
              ) : null}
            </View>
            <View style={[styles.radio, selected && styles.radioSelected]}>
              {selected ? <View style={styles.radioDot} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const RADIO_SIZE = 22;
const DOT_SIZE = 10;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      minHeight: theme.minTouchSize,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    divider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
    },
    pressed: {
      opacity: 0.6,
    },
    texts: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    radio: {
      width: RADIO_SIZE,
      height: RADIO_SIZE,
      borderRadius: RADIO_SIZE / 2,
      borderWidth: 2,
      borderColor: theme.colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioSelected: {
      borderColor: theme.colors.accent,
    },
    radioDot: {
      width: DOT_SIZE,
      height: DOT_SIZE,
      borderRadius: DOT_SIZE / 2,
      backgroundColor: theme.colors.accent,
    },
  });
