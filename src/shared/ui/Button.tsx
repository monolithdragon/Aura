import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { type Theme, useTheme, useThemedStyles } from '@/shared/theme';

import { AppText } from './AppText';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg';

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  /** A gomb felirata */
  title: string;
  /** primary = fő művelet, secondary = másodlagos, ghost = szerény, danger = veszélyes */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Töltés közben pörgő jelzőt mutat, és nem nyomható */
  loading?: boolean;
  /** Kitölti a rendelkezésre álló szélességet */
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Gomb finom „lenyomás” animációval: megnyomáskor kicsit összemegy és elhalványul.
 * Ha a telefonon be van kapcsolva a „Mozgás csökkentése”, a Reanimated magától
 * animáció nélkül vált (ReduceMotion.System az alapértelmezés).
 */
export function Button({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  onPressIn,
  onPressOut,
  style,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const isDisabled = Boolean(disabled) || loading;
  const { background, foreground } = getVariantColors(theme, variant);

  // 0 = elengedve, 1 = lenyomva. React Compiler mellett .get()/.set() kell a .value helyett.
  const pressed = useSharedValue(0);
  const pressScale = theme.motion.pressScale;
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: 1 - pressed.get() * 0.15,
    transform: [{ scale: 1 - pressed.get() * (1 - pressScale) }],
  }));

  const animateTo = (value: number) =>
    pressed.set(withTiming(value, { duration: theme.motion.duration.fast }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPressIn={(event) => {
        animateTo(1);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        animateTo(0);
        onPressOut?.(event);
      }}
      style={[fullWidth ? styles.fullWidth : styles.hug, isDisabled && styles.disabled, style]}
      {...rest}
    >
      <Animated.View
        style={[
          styles.base,
          size === 'lg' ? styles.large : styles.medium,
          { backgroundColor: background },
          animatedStyle,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={foreground} />
        ) : (
          <AppText
            variant={size === 'lg' ? 'bodyStrong' : 'label'}
            style={[styles.label, { color: foreground }]}
            numberOfLines={1}
          >
            {title}
          </AppText>
        )}
      </Animated.View>
    </Pressable>
  );
}

function getVariantColors(theme: Theme, variant: ButtonVariant) {
  const { colors } = theme;
  switch (variant) {
    case 'primary':
      return { background: colors.accent, foreground: colors.onAccent };
    case 'secondary':
      return { background: colors.accentSoft, foreground: colors.onAccentSoft };
    case 'ghost':
      return { background: 'transparent', foreground: colors.accent };
    case 'danger':
      return { background: colors.danger, foreground: colors.onDanger };
  }
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    hug: {
      alignSelf: 'flex-start',
    },
    fullWidth: {
      alignSelf: 'stretch',
    },
    base: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.full,
    },
    medium: {
      minHeight: theme.minTouchSize,
      paddingHorizontal: theme.spacing.xl,
    },
    large: {
      minHeight: theme.minTouchSize + theme.spacing.sm,
      paddingHorizontal: theme.spacing.xxl,
    },
    label: {
      fontWeight: '600',
    },
    disabled: {
      opacity: 0.5,
    },
  });
