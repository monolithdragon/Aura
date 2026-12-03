import type { Ref } from 'react';
import {
  type StyleProp,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { type Theme, useTheme, useThemedStyles } from '@/shared/theme';

import { AppText } from './AppText';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  /** A mező fölötti címke (a képernyőolvasó is ezt olvassa fel) */
  label: string;
  /** Hibaüzenet – ha meg van adva, a keret piros lesz */
  error?: string;
  /** Segítő szöveg a mező alatt (ha nincs hiba) */
  helperText?: string;
  /** React 19-ben a `ref` sima prop – így a szülő fókuszálhatja a mezőt */
  ref?: Ref<TextInputInstance>;
  containerStyle?: StyleProp<ViewStyle>;
};

/**
 * Beviteli mező címkével, hibaüzenettel és animált fókuszkerettel.
 */
export function TextField({
  label,
  error,
  helperText,
  ref,
  containerStyle,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const { colors } = theme;

  const restColor = error ? colors.danger : colors.borderStrong;
  const focusColor = error ? colors.danger : colors.accent;

  // 0 = nincs fókuszban, 1 = fókuszban; a keret színe a kettő között animálódik
  const focus = useSharedValue(0);
  const borderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focus.get(), [0, 1], [restColor, focusColor]),
  }));

  const animateTo = (value: number) =>
    focus.set(withTiming(value, { duration: theme.motion.duration.normal }));

  const message = error ?? helperText;

  return (
    <View style={[styles.container, containerStyle]}>
      <AppText variant="label" color="textSecondary">
        {label}
      </AppText>
      <Animated.View style={[styles.field, borderStyle]}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={message}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          keyboardAppearance={theme.scheme}
          maxFontSizeMultiplier={theme.maxFontSizeMultiplier}
          onFocus={(event) => {
            animateTo(1);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            animateTo(0);
            onBlur?.(event);
          }}
          style={styles.input}
          {...rest}
        />
      </Animated.View>
      {message ? (
        <AppText
          variant="caption"
          color={error ? 'danger' : 'textSecondary'}
          // A hibaüzenetet a képernyőolvasó azonnal felolvassa
          accessibilityRole={error ? 'alert' : undefined}
          accessibilityLiveRegion={error ? 'polite' : 'none'}
        >
          {message}
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.spacing.xs,
    },
    field: {
      minHeight: theme.minTouchSize,
      justifyContent: 'center',
      borderWidth: 1.5,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface,
      paddingHorizontal: theme.spacing.md,
    },
    input: {
      ...theme.typography.body,
      color: theme.colors.text,
      paddingVertical: theme.spacing.sm,
    },
  });
