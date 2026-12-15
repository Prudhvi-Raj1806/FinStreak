import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, makeStyles } from '@/ui/theme';

/** The "back" link used on every sub-screen: a chevron icon and a word. */
export function BackLabel({ label = 'Back' }: { label?: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Ionicons name="chevron-back" size={18} color={colors.primary} />
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    text: { fontSize: 15, fontWeight: '700', color: colors.primary },
  }),
);
