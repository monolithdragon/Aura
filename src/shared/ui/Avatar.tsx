import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';

import { AppText } from './AppText';
import { getInitials, pickAvatarColorIndex } from './avatarUtils';

export type AvatarSize = 'sm' | 'md' | 'lg';

const SIZES: Record<AvatarSize, number> = { sm: 32, md: 44, lg: 64 };

export type AvatarProps = {
  /** A felhasználó (megjelenített) neve – ebből lesz a monogram és a szín */
  name: string;
  size?: AvatarSize;
};

/** Kör alakú monogram. A színe a névből adódik, így mindenkinek állandó „saját” színe van. */
export function Avatar({ name, size = 'md' }: AvatarProps) {
  const theme = useTheme();
  const dimension = SIZES[size];
  const index = pickAvatarColorIndex(name, theme.avatarColors.length);
  const color = theme.avatarColors[index] ?? {
    background: theme.colors.accentSoft,
    foreground: theme.colors.onAccentSoft,
  };

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      style={[
        styles.circle,
        {
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
          backgroundColor: color.background,
        },
      ]}
    >
      <AppText
        // A monogram ne nőjön ki a körből nagy betűméret-beállításnál sem
        maxFontSizeMultiplier={1}
        style={{
          color: color.foreground,
          fontSize: dimension * 0.4,
          lineHeight: dimension * 0.5,
          fontWeight: '600',
        }}
      >
        {getInitials(name)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
