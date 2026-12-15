import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/ui/theme';

/**
 * The FinStreak mark (mint rounded square with a trend line) and wordmark.
 * Same artwork as the desktop sidebar. Use onDark on a dark background;
 * otherwise the wordmark uses the theme's primary colour.
 */
export function BrandLogo({ onDark = false, size = 'large' }: { onDark?: boolean; size?: 'small' | 'large' }) {
  const large = size === 'large';
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="FinStreak">
      <View style={[styles.mark, large ? styles.markLarge : styles.markSmall]}>
        <Ionicons name="trending-up" size={large ? 18 : 14} color="#102E25" />
      </View>
      <Text style={[styles.word, large ? styles.wordLarge : styles.wordSmall, { color: onDark ? '#FFFFFF' : colors.primary }]}>
        FinStreak
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { borderRadius: 10, backgroundColor: '#BCE6BD', alignItems: 'center', justifyContent: 'center' },
  markLarge: { width: 33, height: 33 },
  markSmall: { width: 26, height: 26, borderRadius: 8 },
  word: { fontWeight: '700' },
  wordLarge: { fontSize: 22 },
  wordSmall: { fontSize: 17 },
});
