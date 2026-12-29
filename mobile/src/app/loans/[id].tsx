import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useLedger } from '@/data/transactions';
import { formatIsoDate } from '@/domain/dates';
import { formatRupees, parseRupeesToPaise } from '@/domain/money';
import { LOAN_TYPE_LABEL, interestLeftPaise, loanProgress, reconciledThisMonth } from '@/domain/loans';
import { colors, makeStyles } from '@/ui/theme';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * The Flutter app's Loan details: the outstanding figure with the paid-off bar,
 * the loan's rows (principal, EMI, rate, remaining months, interest left, dates,
 * last reconciled), Reconcile with statement, and Delete. The APK's separate
 * reconcile page is folded into this one.
 */
const GREEN = '#2E7D32';
const RED = '#EF4444';

export default function LoanDetailScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { loans, reconcileLoan, removeLoan } = useLedger();
  const loan = loans.find((l) => l.id === id);
  const [statement, setStatement] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!loan) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
        <View style={styles.header}>
          <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
            <Ionicons name="chevron-back" size={22} color={colors.textDark} />
          </Pressable>
          <Text style={styles.title}>Loan details</Text>
        </View>
        <Text style={styles.empty}>This loan no longer exists.</Text>
      </View>
    );
  }

  const paid = Math.round(loanProgress(loan) * 100);
  const reconciled = reconciledThisMonth(loan, new Date());
  const rows: [string, string][] = [
    ['Principal', formatRupees(loan.principalPaise)],
    ['EMI', formatRupees(loan.emiPaise)],
    ['Interest rate', `${loan.interestRate.toFixed(2)}% p.a.`],
    ['Remaining', `${loan.remainingMonths} of ${loan.tenureMonths} months`],
    ['Interest still to pay', formatRupees(interestLeftPaise(loan))],
    ['Start date', formatIsoDate(loan.startDate)],
    ['Next due', formatIsoDate(loan.nextDueDate)],
    ['Last reconciled', loan.monthlyReconciledAt ? formatIsoDate(loan.monthlyReconciledAt) : 'Not yet'],
  ];

  function reconcile() {
    const paise = parseRupeesToPaise(statement);
    if (paise === null) return setError('Enter the outstanding balance from your statement.');
    const adjustment = reconcileLoan(loan!.id, paise, new Date()) ?? 0;
    setStatement('');
    setError(null);
    setNotice(adjustment === 0 ? 'Matches your statement.' : `Adjusted by ${formatRupees(Math.abs(adjustment))}.`);
  }

  function confirmDelete() {
    Alert.alert('Delete loan?', `"${loan!.name}" and its tracking history will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          removeLoan(loan!.id);
          goBack();
        },
      },
    ]);
  }

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: 8 }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>Loan details</Text>
      </View>

      <View style={styles.hero}>
        <Text style={styles.heroName}>{loan.name}</Text>
        <Text style={styles.heroType}>{LOAN_TYPE_LABEL[loan.type]}</Text>
        <Text style={styles.outLabel}>Outstanding</Text>
        <Text style={styles.outValue}>{formatRupees(loan.outstandingPaise)}</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.min(Math.max(paid, 0), 100)}%` }]} />
        </View>
        <Text style={styles.paid}>{`${paid}% paid off`}</Text>
      </View>

      <View style={styles.card}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={styles.rowLabel}>{label}</Text>
            <Text style={styles.rowValue}>{value}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Reconcile with statement</Text>
        <Text style={styles.sub}>Enter the outstanding balance on your latest statement.</Text>
        <TextInput
          value={statement}
          onChangeText={(v) => {
            setStatement(v);
            setError(null);
          }}
          keyboardType="decimal-pad"
          placeholder="Outstanding balance"
          placeholderTextColor="#D1D5DB"
          style={styles.input}
          accessibilityLabel="Statement outstanding balance"
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
        <Pressable
          accessibilityRole="button"
          disabled={reconciled}
          onPress={reconcile}
          style={[styles.primary, reconciled && styles.primaryOff]}
        >
          <Text style={styles.primaryText}>{reconciled ? 'Reconciled this month' : 'Reconcile with statement'}</Text>
        </Pressable>
      </View>

      <Pressable accessibilityRole="button" onPress={confirmDelete} style={styles.danger}>
        <Text style={styles.dangerText}>Delete loan</Text>
      </Pressable>
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: 16, paddingBottom: 32 },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    back: { padding: 4, marginRight: 4 },
    title: { fontFamily: FONT.bold, fontSize: 20, color: GREEN },
    empty: { marginTop: 32, textAlign: 'center', fontFamily: FONT.regular, fontSize: 14, color: colors.textGray },
    hero: { padding: 18, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.mintBorder },
    heroName: { fontFamily: FONT.bold, fontSize: 18, color: colors.textDark },
    heroType: { marginTop: 2, fontFamily: FONT.regular, fontSize: 13, color: colors.textLight },
    outLabel: { marginTop: 14, fontFamily: FONT.regular, fontSize: 12, color: colors.textGray },
    outValue: { marginTop: 2, fontFamily: FONT.bold, fontSize: 26, color: colors.textDark },
    track: { marginTop: 12, height: 8, borderRadius: 4, backgroundColor: colors.chipBorder, overflow: 'hidden' },
    fill: { height: 8, borderRadius: 4, backgroundColor: GREEN },
    paid: { marginTop: 6, fontFamily: FONT.semibold, fontSize: 12, color: colors.textGray },
    card: { marginTop: 12, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.mintBorder, backgroundColor: colors.surface },
    row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.chipBorder },
    rowLabel: { fontFamily: FONT.regular, fontSize: 13, color: colors.textGray },
    rowValue: { fontFamily: FONT.bold, fontSize: 13, color: colors.textDark },
    sectionTitle: { fontFamily: FONT.bold, fontSize: 15, color: colors.textDark },
    sub: { marginTop: 4, fontFamily: FONT.regular, fontSize: 12, color: colors.textLight },
    input: {
      marginTop: 12,
      height: 48,
      paddingHorizontal: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.background,
      fontFamily: FONT.medium,
      fontSize: 15,
      color: colors.textDark,
    },
    error: { marginTop: 8, fontFamily: FONT.semibold, fontSize: 13, color: RED },
    notice: { marginTop: 8, fontFamily: FONT.semibold, fontSize: 13, color: GREEN },
    primary: { marginTop: 12, height: 50, borderRadius: 14, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    primaryOff: { backgroundColor: '#9CA3AF' },
    primaryText: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
    danger: { marginTop: 16, height: 50, borderRadius: 14, borderWidth: 1.4, borderColor: RED, alignItems: 'center', justifyContent: 'center' },
    dangerText: { fontFamily: FONT.bold, fontSize: 15, color: RED },
  }),
);
