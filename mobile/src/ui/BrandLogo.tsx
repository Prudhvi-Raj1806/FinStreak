import { Image, StyleSheet, Text, View } from 'react-native';
import { FONT } from '@/ui/fonts';
import { colors } from '@/ui/theme';

/**
 * The FinStreak mark (dark green tile, white F, green check) and wordmark.
 * Mark artwork: assets/brand/finstreak-mark.png. Use onDark on a dark
 * background; otherwise the wordmark uses the theme's primary colour.
 */
const MARK = require('../../assets/brand/finstreak-mark.png');

export function BrandLogo({ onDark = false, size = 'large' }: { onDark?: boolean; size?: 'small' | 'large' }) {
  const large = size === 'large';
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="FinStreak">
      <Image source={MARK} style={large ? styles.markLarge : styles.markSmall} accessibilityIgnoresInvertColors />
      <Text style={[styles.word, large ? styles.wordLarge : styles.wordSmall, { color: onDark ? '#FFFFFF' : colors.primary }]}>
        FinStreak
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  markLarge: { width: 36, height: 36 },
  markSmall: { width: 28, height: 28 },
  word: { fontFamily: FONT.bold },
  wordLarge: { fontSize: 22 },
  wordSmall: { fontSize: 17 },
});
