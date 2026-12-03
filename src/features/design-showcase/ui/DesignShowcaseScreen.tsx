import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import {
  type ColorTokens,
  type Theme,
  type ThemeMode,
  type TypographyVariant,
  useTheme,
  useThemedStyles,
  useThemeStore,
} from '@/shared/theme';
import {
  AccentPicker,
  AppText,
  Avatar,
  Button,
  Card,
  Screen,
  SegmentedControl,
  type SegmentedOption,
  TextField,
} from '@/shared/ui';

// TODO(3. feladat): a feliratokat fordítási kulcsokra cseréljük.
const MODE_OPTIONS: readonly SegmentedOption<ThemeMode>[] = [
  { value: 'system', label: 'Rendszer' },
  { value: 'light', label: 'Világos' },
  { value: 'dark', label: 'Sötét' },
];

const TYPOGRAPHY_VARIANTS: readonly TypographyVariant[] = [
  'display',
  'title',
  'heading',
  'body',
  'bodyStrong',
  'label',
  'caption',
];

const SAMPLE_NAMES = [
  'Csendes Bagoly',
  'Mosolygó Napraforgó',
  'Őszi Szél',
  'Aura',
  'Kíváncsi Róka',
];

/**
 * Fejlesztői „kirakat”: minden alap komponens és szín egy helyen,
 * hogy téma- és akcentusváltáskor egyszerre lásd az összeset.
 */
export function DesignShowcaseScreen() {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const accent = useThemeStore((state) => state.accent);
  const setAccent = useThemeStore((state) => state.setAccent);

  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  // A „Mentés” gomb bemutatja a töltés állapotot: 1,5 mp után magától visszaáll
  useEffect(() => {
    if (!loading) {
      return;
    }
    const timer = setTimeout(() => setLoading(false), 1500);
    return () => clearTimeout(timer);
  }, [loading]);

  const nameError =
    name.length > 0 && name.trim().length < 3 ? 'Legalább 3 karakter legyen.' : undefined;

  return (
    <Screen scroll>
      <AppText variant="display">Design system</AppText>
      <AppText color="textSecondary">
        Fejlesztői nézet: az alap komponensek az aktuális témában.
      </AppText>

      <Section title="Téma" index={0}>
        <SegmentedControl
          accessibilityLabel="Téma"
          options={MODE_OPTIONS}
          value={mode}
          onChange={setMode}
        />
        <AccentPicker value={accent} onChange={setAccent} />
        <AppText variant="caption" color="textSecondary">
          Aktív: {theme.scheme} / {theme.accent}
        </AppText>
      </Section>

      <Section title="Tipográfia" index={1}>
        {TYPOGRAPHY_VARIANTS.map((variant) => (
          <AppText key={variant} variant={variant}>
            {variant} – Árvíztűrő tükörfúrógép
          </AppText>
        ))}
      </Section>

      <Section title="Gombok" index={2}>
        <Button title="Mentés" loading={loading} onPress={() => setLoading(true)} />
        <Button title="Másodlagos" variant="secondary" />
        <Button title="Szerény (ghost)" variant="ghost" />
        <Button title="Törlés" variant="danger" />
        <Button title="Letiltva" disabled />
        <Button title="Teljes szélesség, nagy" size="lg" fullWidth />
      </Section>

      <Section title="Beviteli mező" index={3}>
        <TextField
          label="Felhasználónév"
          placeholder="pl. Csendes Bagoly"
          value={name}
          onChangeText={setName}
          error={nameError}
          helperText="3–24 karakter"
          autoCapitalize="none"
          autoCorrect={false}
        />
      </Section>

      <Section title="Avatarok" index={4}>
        <View style={styles.row}>
          {SAMPLE_NAMES.map((sample, i) => (
            <Avatar key={sample} name={sample} size={i === 0 ? 'lg' : i % 2 ? 'md' : 'sm'} />
          ))}
        </View>
      </Section>

      <Section title="Színek" index={5}>
        <View style={styles.swatches}>
          {(Object.keys(theme.colors) as (keyof ColorTokens)[]).map((key) => (
            <View key={key} style={styles.swatchItem}>
              <View style={[styles.swatch, { backgroundColor: theme.colors[key] }]} />
              <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                {key}
              </AppText>
            </View>
          ))}
        </View>
      </Section>
    </Screen>
  );
}

type SectionProps = { title: string; index: number; children: ReactNode };

/** Egy kártya címmel, ami lépcsőzetesen, alulról beúszva jelenik meg. */
function Section({ title, index, children }: SectionProps) {
  const theme = useTheme();
  return (
    <Animated.View entering={FadeInDown.delay(index * 60).duration(theme.motion.duration.slow)}>
      <Card>
        <AppText variant="heading">{title}</AppText>
        {children}
      </Card>
    </Animated.View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      flexWrap: 'wrap',
    },
    swatches: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.md,
    },
    swatchItem: {
      width: 96,
      gap: theme.spacing.xs,
    },
    swatch: {
      height: 40,
      borderRadius: theme.radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.borderStrong,
    },
  });
