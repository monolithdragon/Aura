/**
 * WCAG kontrasztarány két szín között (1 = nincs kontraszt, 21 = fekete a fehéren).
 *
 * Elvárások (WCAG 2.2 AA):
 * - normál szöveg: legalább 4.5
 * - nagy szöveg, ikonok, beviteli mezők kerete: legalább 3
 *
 * Csak `#RRGGBB` formátumot fogad el.
 * Forrás: https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio
 */
export function contrastRatio(colorA: string, colorB: string): number {
  const lumA = relativeLuminance(colorA);
  const lumB = relativeLuminance(colorB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function relativeLuminance(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) {
    throw new Error(`contrastRatio: csak #RRGGBB formátum támogatott, kapott: ${hex}`);
  }
  const value = Number.parseInt(hex.slice(1), 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const [r = 0, g = 0, b = 0] = channels;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
