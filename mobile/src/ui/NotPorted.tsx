import { StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';

/** Stand-in for screens that are not ported to the rewrite yet. */
export function NotPorted({ title }: { title: string }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>Not ported to the new app yet.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.background },
  title: { fontSize: 20, fontWeight: '700', color: colors.primary, marginBottom: 8 },
  body: { fontSize: 14, color: colors.textGray },
});
