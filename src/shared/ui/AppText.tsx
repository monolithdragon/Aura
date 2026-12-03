import { Text, type TextProps, type TextStyle } from 'react-native';

import { type ColorTokens, type TypographyVariant, useTheme } from '@/shared/theme';

/** Csak azok a színek, amelyek szövegszínként értelmesek. */
export type TextColor = keyof Pick<
  ColorTokens,
  | 'text'
  | 'textSecondary'
  | 'textMuted'
  | 'accent'
  | 'onAccent'
  | 'onAccentSoft'
  | 'danger'
  | 'success'
  | 'warning'
>;

export type AppTextProps = TextProps & {
  /** Betűstílus (méret, vastagság, sormagasság) */
  variant?: TypographyVariant;
  /** Szemantikus szövegszín */
  color?: TextColor;
  align?: TextStyle['textAlign'];
};

const HEADING_VARIANTS: readonly TypographyVariant[] = ['display', 'title', 'heading'];

/**
 * Az app egyetlen szövegkomponense. A React Native `Text` helyett ezt használd:
 * így minden szöveg a téma betűit és színeit kapja.
 */
export function AppText({ variant = 'body', color = 'text', align, style, ...rest }: AppTextProps) {
  const theme = useTheme();

  return (
    <Text
      // A címsorokat a képernyőolvasó (TalkBack/VoiceOver) címsorként jelzi
      accessibilityRole={HEADING_VARIANTS.includes(variant) ? 'header' : undefined}
      maxFontSizeMultiplier={theme.maxFontSizeMultiplier}
      {...rest}
      style={[theme.typography[variant], { color: theme.colors[color], textAlign: align }, style]}
    />
  );
}
