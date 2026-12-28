import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from './theme';
import { FONT } from './fonts';

/**
 * A short AI tip shown on a goal for premium users. Ported from the APK's
 * premium_ai_card.dart: a green edge, a PREMIUM AI tag, and one line of text.
 */
const GREEN = '#2E7D32';

export function PremiumAiCard({ icon, text }: { icon: 'bulb-outline' | 'sparkles-outline'; text: string }) {
  return (
    <View style={styles.card}>
      <View style={styles.edge} />
      <View style={styles.body}>
        <View style={styles.iconBox}>
          <Ionicons name={icon} size={13} color={GREEN} />
        </View>
        <View style={styles.text}>
          <View style={styles.tag}>
            <Text style={styles.tagText}>PREMIUM AI</Text>
          </View>
          <Text style={styles.line}>{text}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 8,
    flexDirection: 'row',
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  edge: { width: 3, backgroundColor: GREEN },
  body: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 10, paddingVertical: 8 },
  iconBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  text: { flex: 1 },
  tag: { alignSelf: 'flex-start', backgroundColor: GREEN, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  tagText: { fontFamily: FONT.bold, fontSize: 7, color: '#FFFFFF', letterSpacing: 0.5 },
  line: { marginTop: 3, fontFamily: FONT.semibold, fontSize: 11, color: '#374151' },
});
