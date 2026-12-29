import { StyleSheet } from 'react-native';

/**
 * The app's typeface is Open Sans, as in the Flutter app (AppTextStyles.fontFamily).
 * Use these family names with fontFamily; the weight comes from the family, so
 * do not also set fontWeight on text that uses them.
 */
export const FONT = {
  regular: 'OpenSans-Regular',
  medium: 'OpenSans-Medium',
  semibold: 'OpenSans-SemiBold',
  bold: 'OpenSans-Bold',
} as const;

function familyForWeight(weight: unknown): string {
  const n = weight === 'bold' ? 700 : Number(weight);
  if (n >= 700) return FONT.bold;
  if (n >= 600) return FONT.semibold;
  if (n >= 500) return FONT.medium;
  return FONT.regular;
}

/**
 * Gives Open Sans to the text styles in a stylesheet that name no font.
 * Without it they fall back to the phone's own font. A weight picks the matching
 * family. A style with only a size, such as an emoji or a "large" variant, is
 * left alone, so it does not undo the weight of the style it is combined with.
 */
export function withAppFont<T>(sheet: T): T {
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(sheet as Record<string, unknown>)) {
    const style = value as Record<string, unknown> | null;
    const isText =
      typeof style === 'object' &&
      style !== null &&
      style.fontFamily === undefined &&
      (style.fontWeight !== undefined || (style.fontSize !== undefined && style.color !== undefined));
    if (!isText) {
      out[name] = value;
      continue;
    }
    const { fontWeight, ...rest } = style;
    out[name] = { ...rest, fontFamily: familyForWeight(fontWeight) };
  }
  return StyleSheet.create(out as never) as T;
}

/** The bundled font files, keyed by family name, for expo-font's useFonts(). */
export const FONT_FILES = {
  [FONT.regular]: require('../../assets/apk/fonts/OpenSans-Regular.ttf'),
  [FONT.medium]: require('../../assets/apk/fonts/OpenSans-Medium.ttf'),
  [FONT.semibold]: require('../../assets/apk/fonts/OpenSans-SemiBold.ttf'),
  [FONT.bold]: require('../../assets/apk/fonts/OpenSans-Bold.ttf'),
};
