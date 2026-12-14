import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useLedger } from '@/data/transactions';
import { useStreak } from '@/data/streak';
import { parseSignedRupeesToPaise, formatRupees } from '@/domain/money';
import { reconcileSummary, effectiveStreak, hasReconciledToday, type ReconcileOutcome } from '@/domain/streak';
import { TxnRow } from '@/ui/TxnRow';
import { colors, makeStyles } from '@/ui/theme';

/** Reconcile the day's closing balance against the bank, as in the Flutter app. */
export default function ReconcileScreen() {
  const styles = useStyles();
  const { txns, accounts } = useLedger();
  const { streak, reconcileNow } = useStreak();
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReconcileOutcome | null>(null);

  const now = new Date();
  const summary = reconcileSummary(accounts, txns, now);
  const days = effectiveStreak(streak, now);
  const alreadyDone = hasReconciledToday(streak, now);
  const todayTxns = txns
    .filter((t) => t.occurredOn.toDateString() === now.toDateString())
    .sort((a, b) => b.occurredOn.getTime() - a.occurredOn.getTime());

  const submit = () => {
    const actual = parseSignedRupeesToPaise(input);
    if (actual === null) {
      setError('Enter your current bank balance.');
      return;
    }
    setError(null);
    setResult(reconcileNow(actual, summary.expectedPaise, new Date()));
  };

  if (result?.matched) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <View style={styles.success}>
          <Text style={styles.successTitle}>Reconciled</Text>
          <Text style={styles.successText}>Your balance matches. Streak: {days} day{days === 1 ? '' : 's'}.</Text>
          <Pressable accessibilityRole="button" style={styles.primary} onPress={() => router.back()}>
            <Text style={styles.primaryText}>Done</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>Reconcile</Text>
      <Text style={styles.title}>Let&apos;s close your day</Text>
      <Text style={styles.subtitle}>
        {alreadyDone ? 'You already reconciled today.' : 'Add your closing bank balance to reconcile today.'} Current streak: {days} day{days === 1 ? '' : 's'}.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Today&apos;s summary</Text>
        <Line label="Opening balance" value={formatRupees(summary.openingPaise)} />
        <Line label="Total income" value={formatRupees(summary.incomePaise, true)} color={colors.income} />
        <Line label="Total expenses" value={`- ${formatRupees(summary.expensePaise)}`} color={colors.expense} />
        <View style={styles.expected}>
          <Text style={styles.expectedLabel}>Expected closing balance</Text>
          <Text style={styles.expectedValue}>{formatRupees(summary.expectedPaise)}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Current bank balance</Text>
        <TextInput
          accessibilityLabel="Current bank balance"
          value={input}
          onChangeText={setInput}
          keyboardType="decimal-pad"
          placeholder="Enter amount"
          style={styles.input}
        />
        <Text style={styles.hint}>As per your bank statement or passbook. ₹5 difference is allowed.</Text>
        {error && <Text style={styles.error}>{error}</Text>}
        {result && !result.matched && (
          <Text style={styles.error}>
            Doesn&apos;t match. The difference is {formatRupees(Math.abs(result.differencePaise))}. Check for a missed transaction, then try again.
          </Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Today&apos;s transactions</Text>
        {todayTxns.length === 0 ? (
          <Text style={styles.hint}>No transactions today yet.</Text>
        ) : (
          todayTxns.map((t) => <TxnRow key={t.id} txn={t} />)
        )}
      </View>

      <Pressable accessibilityRole="button" style={styles.primary} onPress={submit}>
        <Text style={styles.primaryText}>Reconcile now</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={styles.later} onPress={() => router.back()}>
        <Text style={styles.laterText}>Reconcile later</Text>
      </Pressable>
    </ScrollView>
  );
}

function Line({ label, value, color }: { label: string; value: string; color?: string }) {
  const styles = useStyles();
  return (
    <View style={styles.line}>
      <Text style={styles.lineLabel}>{label}</Text>
      <Text style={[styles.lineValue, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, gap: 14, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
    kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, color: colors.primary },
    title: { fontSize: 26, fontWeight: '700', color: colors.textDark },
    subtitle: { fontSize: 13, color: colors.textGray },
    card: { backgroundColor: colors.surface, borderRadius: 14, padding: 16, gap: 10, borderWidth: 1, borderColor: colors.chipBorder },
    cardTitle: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    line: { flexDirection: 'row', justifyContent: 'space-between' },
    lineLabel: { fontSize: 13, color: colors.textGray },
    lineValue: { fontSize: 13, fontWeight: '600', color: colors.textDark },
    expected: { marginTop: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.chipBorder, gap: 2 },
    expectedLabel: { fontSize: 12, color: colors.textGray },
    expectedValue: { fontSize: 22, fontWeight: '700', color: colors.primary },
    input: { borderWidth: 1, borderColor: colors.chipBorder, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 18, color: colors.textDark },
    hint: { fontSize: 12, color: colors.textGray },
    error: { fontSize: 13, color: colors.expense, fontWeight: '600' },
    primary: { backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
    primaryText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    later: { alignItems: 'center', paddingVertical: 10 },
    laterText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
    success: { backgroundColor: colors.surface, borderRadius: 14, padding: 24, gap: 12, marginTop: 40 },
    successTitle: { fontSize: 22, fontWeight: '700', color: colors.primary },
    successText: { fontSize: 14, color: colors.textDark },
  }),
);
