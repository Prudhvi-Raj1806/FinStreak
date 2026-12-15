import { BackLabel } from '@/ui/BackLabel';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { formatIsoDate, parseIsoDate } from '@/domain/dates';
import { formatRupees, parseRupeesToPaise } from '@/domain/money';
import { LOAN_TYPE_LABEL, loanProgress, monthlyEmiTotal, sortLoans, type LoanType } from '@/domain/loans';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

const TYPES = Object.keys(LOAN_TYPE_LABEL) as LoanType[];

export default function LoansScreen() {
  const styles = useStyles();
  const { loans, addLoan } = useLedger();
  const sorted = sortLoans(loans);

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<LoanType>('personal');
  const [principal, setPrincipal] = useState('');
  const [emi, setEmi] = useState('');
  const [rate, setRate] = useState('');
  const [tenure, setTenure] = useState('');
  const [remaining, setRemaining] = useState('');
  const [startDate, setStartDate] = useState('');
  const [nextDue, setNextDue] = useState('');
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (name.trim() === '') return setError('Give the loan a name.');
    const principalPaise = parseRupeesToPaise(principal);
    if (principalPaise === null) return setError('Enter the principal amount.');
    const emiPaise = parseRupeesToPaise(emi);
    if (emiPaise === null) return setError('Enter the monthly EMI.');
    const interestRate = Number(rate);
    if (!(interestRate >= 0) || rate.trim() === '') return setError('Enter the interest rate, such as 8.5.');
    const tenureMonths = Number(tenure);
    if (!Number.isInteger(tenureMonths) || tenureMonths <= 0) return setError('Enter the total tenure in months.');
    const remainingMonths = Number(remaining === '' ? tenure : remaining);
    if (!Number.isInteger(remainingMonths) || remainingMonths < 0 || remainingMonths > tenureMonths) {
      return setError('Remaining months must be between 0 and the total tenure.');
    }
    const start = parseIsoDate(startDate);
    if (start === null) return setError('Enter the start date as YYYY-MM-DD.');
    const due = parseIsoDate(nextDue);
    if (due === null) return setError('Enter the next EMI date as YYYY-MM-DD.');

    addLoan({
      name: name.trim(),
      type,
      principalPaise,
      outstandingPaise: principalPaise,
      emiPaise,
      interestRate,
      tenureMonths,
      remainingMonths,
      startDate: start,
      nextDueDate: due,
    });
    setName('');
    setPrincipal('');
    setEmi('');
    setRate('');
    setTenure('');
    setRemaining('');
    setStartDate('');
    setNextDue('');
    setError(null);
    setAdding(false);
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>Loans</Text>
        <Pressable accessibilityRole="button" onPress={() => setAdding((v) => !v)}>
          <Text style={styles.link}>{adding ? 'Close' : '+ Add'}</Text>
        </Pressable>
      </View>

      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Monthly EMIs</Text>
        <Text style={styles.totalValue}>{formatRupees(monthlyEmiTotal(loans))}</Text>
      </View>

      {adding ? (
        <View style={styles.form}>
          <Text style={styles.fieldLabel}>Loan name</Text>
          <TextInput value={name} onChangeText={setName} placeholder="For example, HDFC home loan" placeholderTextColor={colors.textLight} style={styles.input} accessibilityLabel="Loan name" />
          <Text style={styles.fieldLabel}>Type</Text>
          <View style={styles.chips}>
            {TYPES.map((t) => {
              const active = t === type;
              return (
                <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setType(t)} style={[styles.chip, active && styles.chipActive]}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{LOAN_TYPE_LABEL[t]}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.fieldLabel}>Principal (₹)</Text>
          <TextInput value={principal} onChangeText={setPrincipal} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={colors.textLight} style={styles.input} accessibilityLabel="Principal in rupees" />
          <Text style={styles.fieldLabel}>Monthly EMI (₹)</Text>
          <TextInput value={emi} onChangeText={setEmi} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={colors.textLight} style={styles.input} accessibilityLabel="Monthly EMI in rupees" />
          <Text style={styles.fieldLabel}>Interest rate (% a year)</Text>
          <TextInput value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder="8.5" placeholderTextColor={colors.textLight} style={styles.input} accessibilityLabel="Interest rate" />
          <Text style={styles.fieldLabel}>Total tenure (months)</Text>
          <TextInput value={tenure} onChangeText={setTenure} keyboardType="number-pad" placeholder="48" placeholderTextColor={colors.textLight} style={styles.input} accessibilityLabel="Total tenure in months" />
          <Text style={styles.fieldLabel}>Months remaining (leave empty for the full tenure)</Text>
          <TextInput value={remaining} onChangeText={setRemaining} keyboardType="number-pad" placeholder="" placeholderTextColor={colors.textLight} style={styles.input} accessibilityLabel="Months remaining" />
          <Text style={styles.fieldLabel}>Start date (YYYY-MM-DD)</Text>
          <TextInput value={startDate} onChangeText={setStartDate} placeholder="2025-01-05" placeholderTextColor={colors.textLight} style={styles.input} accessibilityLabel="Start date" />
          <Text style={styles.fieldLabel}>Next EMI date (YYYY-MM-DD)</Text>
          <TextInput value={nextDue} onChangeText={setNextDue} placeholder="2027-01-05" placeholderTextColor={colors.textLight} style={styles.input} accessibilityLabel="Next EMI date" />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" style={styles.save} onPress={save}>
            <Text style={styles.saveText}>Add loan</Text>
          </Pressable>
        </View>
      ) : null}

      {sorted.length === 0 ? (
        <Text style={styles.empty}>No loans yet. Add one to track EMIs and paid-off progress.</Text>
      ) : (
        sorted.map((l) => {
          const progress = Math.round(loanProgress(l) * 100);
          return (
            <Pressable key={l.id} accessibilityRole="button" onPress={() => router.push(`/loans/${l.id}`)} style={[styles.card, !l.isActive && styles.cardClosed]}>
              <View style={styles.cardTop}>
                <Text style={styles.cardName}>{l.name}</Text>
                {!l.isActive ? <Text style={styles.closed}>CLOSED</Text> : null}
              </View>
              <Text style={styles.meta}>
                {LOAN_TYPE_LABEL[l.type]} · EMI {formatRupees(l.emiPaise)} · next {formatIsoDate(l.nextDueDate)}
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${progress}%` }]} />
              </View>
              <Text style={styles.meta}>
                {progress}% paid off · {formatRupees(l.outstandingPaise)} outstanding
              </Text>
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 56, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    totalCard: { backgroundColor: colors.accent, borderRadius: 20, padding: 20 },
    totalLabel: { fontSize: 14, color: '#E8F5E9', fontWeight: '600' },
    totalValue: { fontSize: 28, fontWeight: '800', color: colors.white, marginTop: 6 },
    form: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 16 },
    fieldLabel: { fontSize: 13, fontWeight: '700', color: colors.textGray, marginTop: 10, marginBottom: 6 },
    input: { fontSize: 16, color: colors.textDark, backgroundColor: colors.background, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderWidth: 1.5, borderColor: colors.chipBorder, backgroundColor: colors.surface },
    chipActive: { backgroundColor: colors.accent, borderColor: colors.primary },
    chipText: { fontSize: 12, fontWeight: '700', color: colors.chipText },
    chipTextActive: { color: colors.white },
    error: { color: colors.expense, fontSize: 13, marginTop: 10 },
    save: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
    saveText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    empty: { textAlign: 'center', marginTop: 32, color: colors.textGray, fontSize: 14 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginTop: 12 },
    cardClosed: { opacity: 0.6 },
    cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardName: { fontSize: 16, fontWeight: '800', color: colors.textDark, flex: 1 },
    closed: { fontSize: 10, fontWeight: '800', color: colors.textGray },
    meta: { fontSize: 12, color: colors.textGray, marginTop: 4, fontWeight: '600' },
    track: { height: 6, borderRadius: 4, backgroundColor: colors.searchBg, marginTop: 10, overflow: 'hidden' },
    fill: { height: 6, borderRadius: 4, backgroundColor: colors.accent },
  }),
);
