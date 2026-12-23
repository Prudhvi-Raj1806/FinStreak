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

/** The bundled font files, keyed by family name, for expo-font's useFonts(). */
export const FONT_FILES = {
  [FONT.regular]: require('../../assets/apk/fonts/OpenSans-Regular.ttf'),
  [FONT.medium]: require('../../assets/apk/fonts/OpenSans-Medium.ttf'),
  [FONT.semibold]: require('../../assets/apk/fonts/OpenSans-SemiBold.ttf'),
  [FONT.bold]: require('../../assets/apk/fonts/OpenSans-Bold.ttf'),
};
