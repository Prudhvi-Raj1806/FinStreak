import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useLedger } from '@/data/transactions';
import { confirmAction } from '@/ui/confirm';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * The Flutter app's review queue for bank texts the parser could not read. Each
 * one can be entered by hand or dismissed. Nothing here is added to the ledger
 * on its own.
 */
const GREEN = '#2E7D32';

export default function UnparsedScreen() {
  const insets = useSafeAreaInsets();
  const { unparsed, dismissUnparsed } = useLedger();

  async function dismiss(id: string) {
    const ok = await confirmAction(
      'Dismiss this message?',
      "It won't be checked again. Enter it by hand first if it's a real transaction.",
      'Dismiss',
    );
    if (ok) dismissUnparsed(id);
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={20} color="#111827" />
        </Pressable>
        <Text style={styles.title}>Unreadable messages</Text>
      </View>

      {unparsed.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Nothing to review. Texts that cannot be read will show up here.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {unparsed.map((m) => (
            <View key={m.id} style={styles.card}>
              <Text style={styles.body} selectable>{m.body}</Text>
              <View style={styles.actions}>
                <Pressable
                  onPress={() => router.push('/add-transaction')}
                  accessibilityRole="button"
                  style={styles.enter}
                >
                  <Text style={styles.enterText}>Enter by hand</Text>
                </Pressable>
                <Pressable onPress={() => void dismiss(m.id)} accessibilityRole="button" style={styles.dismiss}>
                  <Text style={styles.dismissText}>Dismiss</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7FAF4' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  back: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  title: { fontFamily: FONT.bold, fontSize: 20, color: '#111827' },
  empty: { padding: 24 },
  emptyText: { fontFamily: FONT.regular, fontSize: 14, color: '#6B7280' },
  list: { padding: 16, gap: 10 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, gap: 12 },
  body: { fontFamily: FONT.regular, fontSize: 13, color: '#111827' },
  actions: { flexDirection: 'row', gap: 10 },
  enter: { flex: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center', backgroundColor: GREEN },
  enterText: { fontFamily: FONT.bold, fontSize: 14, color: '#FFFFFF' },
  dismiss: { flex: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  dismissText: { fontFamily: FONT.bold, fontSize: 14, color: '#374151' },
});
