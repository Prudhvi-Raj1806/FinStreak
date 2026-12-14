import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { formatIsoDate } from '@/domain/dates';
import { formatRupees, parseRupeesToPaise } from '@/domain/money';
import { LOAN_TYPE_LABEL, interestLeftPaise, loanProgress, reconciledThisMonth } from '@/domain/loans';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

export default function LoanDetailScreen() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { loans, reconcileLoan, removeLoan } = useLedger();
  const loan = loans.find((l) => l.id === id);

  const [statement, setStatement] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  if (!loan) {
    return (
      <View style={styles.screen}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={() => goBack()}>
            <Text style={styles.link}>‹ Back</Text>
          </Pressable>
        </View>
        <Text style={styles.empty}>This loan no longer exists.</Text>
      </View>
    );
  }

  const done = reconciledThisMonth(loan, new Date());

  function reconcile() {
    const paise = parseRupeesToPaise(statement);
    if (paise === null) return setError('Enter the outstanding balance from your statement.');
    const adjustment = reconcileLoan(loan!.id, paise, new Date());
    setStatement('');
    setError(null);
    setResult(
      adjustment === null || adjustment === 0
        ? 'Matches your tracked balance.'
        : `The statement is ${formatRupees(Math.abs(adjustment))} ${adjustment > 0 ? 'higher' : 'lower'} than your tracked balance. The balance is now the statement's figure.`,
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <Text style={styles.link}>‹ Back</Text>
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {loan.name}
        </Text>
        <View style={{ width: 56 }} />
      </View>

      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Current outstanding</Text>
        <Text style={styles.totalValue}>{formatRupees(loan.outstandingPaise)}</Text>
        <Text style={styles.totalMeta}>
          {Math.round(loanProgress(loan) * 100)}% of {formatRupees(loan.principalPaise)} paid off
        </Text>
      </View>

      <View style={styles.card}>
        <Row label="Type" value={LOAN_TYPE_LABEL[loan.type]} />
        <Row label="Principal" value={formatRupees(loan.principalPaise)} />
        <Row label="Monthly EMI" value={formatRupees(loan.emiPaise)} />
        <Row label="Interest rate" value={`${loan.interestRate.toFixed(2)}% a year`} />
        <Row label="Remaining" value={`${loan.remainingMonths} of ${loan.tenureMonths} months`} />
        <Row label="Interest still to pay" value={formatRupees(interestLeftPaise(loan))} />
        <Row label="Start date" value={formatIsoDate(loan.startDate)} />
        <Row label="Next EMI" value={formatIsoDate(loan.nextDueDate)} />
        <Row label="Last reconciled" value={loan.monthlyReconciledAt ? formatIsoDate(loan.monthlyReconciledAt) : 'Not yet'} />
      </View>

      <Text style={styles.section}>Monthly reconciliation</Text>
      <View style={styles.card}>
        {done ? (
          <Text style={styles.body}>Reconciled this month.</Text>
        ) : (
          <>
            <Text style={styles.body}>Enter the outstanding balance on your lender statement.</Text>
            <TextInput
              value={statement}
              onChangeText={(v) => {
                setStatement(v);
                setError(null);
              }}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={colors.textLight}
              style={styles.input}
              accessibilityLabel="Outstanding balance on statement"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable accessibilityRole="button" style={styles.save} onPress={reconcile}>
              <Text style={styles.saveText}>Reconcile with statement</Text>
            </Pressable>
          </>
        )}
        {result ? <Text style={styles.result}>{result}</Text> : null}
      </View>

      <Pressable
        accessibilityRole="button"
        style={styles.remove}
        onPress={() => {
          removeLoan(loan.id);
          goBack();
        }}
      >
        <Text style={styles.removeText}>Delete loan</Text>
      </Pressable>
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 56, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark, flex: 1, textAlign: 'center', marginHorizontal: 8 },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    totalCard: { backgroundColor: colors.primary, borderRadius: 20, padding: 20 },
    totalLabel: { fontSize: 14, color: '#B7C9C1', fontWeight: '600' },
    totalValue: { fontSize: 28, fontWeight: '800', color: colors.white, marginTop: 6 },
    totalMeta: { fontSize: 12, color: '#B7C9C1', marginTop: 6 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 12 },
    row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
    rowLabel: { fontSize: 13, color: colors.textGray, fontWeight: '600' },
    rowValue: { fontSize: 13, color: colors.textDark, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
    section: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginTop: 20, marginBottom: 4 },
    body: { fontSize: 14, color: colors.textDark, marginBottom: 8 },
    input: { fontSize: 16, color: colors.textDark, backgroundColor: colors.background, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
    error: { color: colors.expense, fontSize: 13, marginTop: 8 },
    save: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 12 },
    saveText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    result: { fontSize: 13, color: colors.primary, fontWeight: '700', marginTop: 12 },
    empty: { textAlign: 'center', marginTop: 32, color: colors.textGray, fontSize: 14 },
    remove: { backgroundColor: colors.surface, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 24, borderWidth: 1, borderColor: colors.expense },
    removeText: { color: colors.expense, fontSize: 15, fontWeight: '700' },
  }),
);
