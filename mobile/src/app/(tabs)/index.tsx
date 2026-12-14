import { router } from 'expo-router';
import { WebOverview } from '@/ui/WebOverview';
import { useWideWeb } from '@/ui/WebSidebar';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTransactions } from '@/data/transactions';
import { filterTxns, monthTotals } from '@/domain/activity';
import { formatRupees } from '@/domain/money';
import { TxnRow } from '@/ui/TxnRow';
import { colors } from '@/ui/theme';

const RECENT_COUNT = 5;

/** Wide web gets the desktop Overview; phones keep the compact home. */
export default function HomeScreen() {
  const wide = useWideWeb();
  return wide ? <WebOverview /> : <PhoneHome />;
}

function PhoneHome() {
  const { txns } = useTransactions();
  const now = new Date();
  const totals = monthTotals(txns, now);
  const netPaise = totals.incomePaise - totals.expensePaise;
  const recent = filterTxns(txns, 'All', '').slice(0, RECENT_COUNT);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>FinStreak</Text>

      <View style={styles.summary}>
        <Text style={styles.summaryLabel}>This month, net</Text>
        <Text style={[styles.netAmount, { color: netPaise < 0 ? colors.expense : colors.textDark }]}>
          {formatRupees(netPaise, netPaise > 0)}
        </Text>
        <View style={styles.summaryRow}>
          <View>
            <Text style={styles.summaryLabel}>Money in</Text>
            <Text style={[styles.summaryValue, { color: colors.income }]}>
              {formatRupees(totals.incomePaise, true)}
            </Text>
          </View>
          <View>
            <Text style={styles.summaryLabel}>Money out</Text>
            <Text style={[styles.summaryValue, { color: colors.expense }]}>
              {formatRupees(totals.expensePaise)}
            </Text>
          </View>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        style={styles.addButton}
        onPress={() => router.push('/add-transaction')}
      >
        <Text style={styles.addButtonText}>+ Add transaction</Text>
      </Pressable>

      <Text style={styles.sectionTitle}>Recent</Text>
      {recent.length === 0 ? (
        <Text style={styles.empty}>No transactions yet. Add one to get started.</Text>
      ) : (
        <View style={styles.list}>
          {recent.map((t) => (
            <TxnRow key={t.id} txn={t} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 56, paddingBottom: 32 },
  heading: { fontSize: 24, fontWeight: '700', color: colors.primary, marginBottom: 16 },
  summary: { backgroundColor: colors.white, borderRadius: 16, padding: 16 },
  summaryLabel: { fontSize: 12, color: colors.textGray, fontWeight: '600' },
  netAmount: { fontSize: 28, fontWeight: '800', marginTop: 4 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  summaryValue: { fontSize: 16, fontWeight: '700', marginTop: 2 },
  addButton: { backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
  addButtonText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: colors.textDark, marginTop: 24, marginBottom: 8 },
  empty: { fontSize: 14, color: colors.textGray },
  list: { borderRadius: 16, overflow: 'hidden' },
});
