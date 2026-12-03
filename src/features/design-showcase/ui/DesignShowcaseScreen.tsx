import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import {
  LANGUAGE_NAMES,
  type LanguagePreference,
  SUPPORTED_LANGUAGES,
  useLanguage,
  useLanguageStore,
  useTranslation,
} from '@/shared/i18n';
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
  TextField,
} from '@/shared/ui';

// ⚠️ Modul szinten csak az ÉRTÉKEK listája áll. A feliratot a komponens rakja hozzá a t()-vel,
// mert az itt kiszámolt szöveg az import pillanatában „befagyna”, és nem követné a nyelvváltást.
const THEME_MODES: readonly ThemeMode[] = ['system', 'light', 'dark'];
const LANGUAGE_PREFERENCES: readonly LanguagePreference[] = ['system', ...SUPPORTED_LANGUAGES];

const TYPOGRAPHY_VARIANTS: readonly TypographyVariant[] = [
  'display',
  'title',
  'heading',
  'body',
  'bodyStrong',
  'label',
  'caption',
];

/** Minta-álnevek az avatarokhoz (adat, nem felirat – ezért nem fordítjuk). */
const SAMPLE_NAMES = [
  'Csendes Bagoly',
  'Mosolygó Napraforgó',
  'Őszi Szél',
  'Aura',
  'Kíváncsi Róka',
];

const MIN_NAME_LENGTH = 3;
const MAX_NAME_LENGTH = 24;

/**
 * Fejlesztői „kirakat”: minden alap komponens és szín egy helyen,
 * hogy téma-, akcentus- és nyelvváltáskor egyszerre lásd az összeset.
 */
export function DesignShowcaseScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const accent = useThemeStore((state) => state.accent);
  const setAccent = useThemeStore((state) => state.setAccent);
  const language = useLanguage();
  const languagePreference = useLanguageStore((state) => state.preference);
  const setLanguagePreference = useLanguageStore((state) => state.setPreference);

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

  const modeOptions = THEME_MODES.map((value) => ({ value, label: t(`theme.mode.${value}`) }));

  // Többes szám: a `count` alapján választ a tooShort_one és a tooShort_other közül
  const missing = MIN_NAME_LENGTH - name.trim().length;
  const nameError =
    name.length > 0 && missing > 0
      ? t('showcase.username.tooShort', { count: missing })
      : undefined;

  return (
    <Screen scroll>
      <AppText variant="display">{t('showcase.title')}</AppText>
      <AppText color="textSecondary">{t('showcase.subtitle')}</AppText>

      <Section title={t('showcase.sections.theme')} index={0}>
        <SegmentedControl
          accessibilityLabel={t('theme.label')}
          options={modeOptions}
          value={mode}
          onChange={setMode}
        />
        <AccentPicker value={accent} onChange={setAccent} />
        <AppText variant="caption" color="textSecondary">
          {t('showcase.active', {
            scheme: t(`theme.mode.${theme.scheme}`),
            accent: t(`theme.accents.${theme.accent}`),
            language: LANGUAGE_NAMES[language],
          })}
        </AppText>
      </Section>

      <Section title={t('showcase.sections.language')} index={1}>
        {/* Gombsor: 4 lehetőség egy SegmentedControlban keskeny telefonon nem férne ki */}
        <View style={styles.row}>
          {LANGUAGE_PREFERENCES.map((value) => (
            <Button
              key={value}
              title={value === 'system' ? t('language.system') : LANGUAGE_NAMES[value]}
              variant={value === languagePreference ? 'primary' : 'secondary'}
              onPress={() => setLanguagePreference(value)}
            />
          ))}
        </View>
      </Section>

      <Section title={t('showcase.sections.typography')} index={2}>
        {TYPOGRAPHY_VARIANTS.map((variant) => (
          <AppText key={variant} variant={variant}>
            {`${variant} – ${t('showcase.typographySample')}`}
          </AppText>
        ))}
      </Section>

      <Section title={t('showcase.sections.buttons')} index={3}>
        <Button
          title={t('showcase.buttons.save')}
          loading={loading}
          onPress={() => setLoading(true)}
        />
        <Button title={t('showcase.buttons.secondary')} variant="secondary" />
        <Button title={t('showcase.buttons.ghost')} variant="ghost" />
        <Button title={t('showcase.buttons.delete')} variant="danger" />
        <Button title={t('showcase.buttons.disabled')} disabled />
        <Button title={t('showcase.buttons.fullWidth')} size="lg" fullWidth />
      </Section>

      <Section title={t('showcase.sections.textField')} index={4}>
        <TextField
          label={t('showcase.username.label')}
          placeholder={t('showcase.username.placeholder')}
          value={name}
          onChangeText={setName}
          error={nameError}
          helperText={t('showcase.username.helper', {
            min: MIN_NAME_LENGTH,
            max: MAX_NAME_LENGTH,
          })}
          maxLength={MAX_NAME_LENGTH}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </Section>

      <Section title={t('showcase.sections.avatars')} index={5}>
        <View style={styles.row}>
          {SAMPLE_NAMES.map((sample, i) => (
            <Avatar key={sample} name={sample} size={i === 0 ? 'lg' : i % 2 ? 'md' : 'sm'} />
          ))}
        </View>
      </Section>

      <Section title={t('showcase.sections.colors')} index={6}>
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
