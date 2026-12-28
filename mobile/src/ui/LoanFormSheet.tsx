import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { parseIsoDate } from '@/domain/dates';
import { parseRupeesToPaise } from '@/domain/money';
import { LOAN_TYPE_LABEL, type Loan, type LoanType } from '@/domain/loans';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';

/**
 * The Flutter app's Add Loan sheet: the name, the type, the principal and
 * outstanding amounts, the EMI, the rate, the tenure and remaining months, and
 * the start and next EMI dates (typed as YYYY-MM-DD).
 */
const GREEN = '#2E7D32';
const TYPES = Object.keys(LOAN_TYPE_LABEL) as LoanType[];
const SHORT_LABEL: Record<LoanType, string> = {
  home: 'Home Loan',
  personal: 'Personal',
  vehicle: 'Vehicle',
  education: 'Education',
  credit_card: 'Credit Card',
};

export type LoanDraft = Omit<Loan, 'id' | 'isActive' | 'monthlyReconciledAt'>;

export function LoanFormSheet({ onClose, onSave }: { onClose: () => void; onSave: (draft: LoanDraft) => void }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [type, setType] = useState<LoanType>('home');
  const [principal, setPrincipal] = useState('');
  const [outstanding, setOutstanding] = useState('');
  const [emi, setEmi] = useState('');
  const [rate, setRate] = useState('');
  const [tenure, setTenure] = useState('');
  const [remaining, setRemaining] = useState('');
  const [startDate, setStartDate] = useState('');
  const [nextDue, setNextDue] = useState('');
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (name.trim() === '') return setError('Please enter a loan name');
    const principalPaise = parseRupeesToPaise(principal);
    if (principalPaise === null) return setError('Enter the principal amount.');
    const outstandingPaise = outstanding.trim() === '' ? principalPaise : parseRupeesToPaise(outstanding);
    if (outstandingPaise === null) return setError('Enter the current outstanding amount.');
    const emiPaise = parseRupeesToPaise(emi);
    if (emiPaise === null) return setError('Enter the monthly EMI.');
    const interestRate = Number(rate);
    if (rate.trim() === '' || !(interestRate >= 0)) return setError('Enter the interest rate, such as 8.5.');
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
    onSave({
      name: name.trim(),
      type,
      principalPaise,
      outstandingPaise,
      emiPaise,
      interestRate,
      tenureMonths,
      remainingMonths,
      startDate: start,
      nextDueDate: due,
    });
  }

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.grabber} />
        <Text style={styles.title}>Add Loan</Text>
        <ScrollView keyboardShouldPersistTaps="handled">
          <Field label="Loan Name" value={name} onChange={setName} placeholder="e.g., HDFC Home Loan" styles={styles} />

          <Text style={styles.label}>Loan Type</Text>
          <View style={styles.types}>
            {TYPES.map((t) => {
              const on = t === type;
              return (
                <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setType(t)} style={[styles.typeChip, on && styles.typeChipOn]}>
                  <Text style={[styles.typeText, on && styles.typeTextOn]}>{SHORT_LABEL[t]}</Text>
                </Pressable>
              );
            })}
          </View>

          <Field label="Principal Amount" value={principal} onChange={setPrincipal} placeholder="5000000" numeric styles={styles} />
          <Field label="Current Outstanding" value={outstanding} onChange={setOutstanding} placeholder="Same as principal if empty" numeric styles={styles} />
          <Field label="Monthly EMI" value={emi} onChange={setEmi} placeholder="45000" numeric styles={styles} />
          <Field label="Interest Rate (% p.a.)" value={rate} onChange={setRate} placeholder="8.5" numeric styles={styles} />
          <Field label="Total Tenure (months)" value={tenure} onChange={setTenure} placeholder="240" numeric styles={styles} />
          <Field label="Remaining Months" value={remaining} onChange={setRemaining} placeholder="Full tenure if empty" numeric styles={styles} />
          <Field label="Start Date" value={startDate} onChange={setStartDate} placeholder="2025-01-05" styles={styles} />
          <Field label="Next EMI Due Date" value={nextDue} onChange={setNextDue} placeholder="2027-01-05" styles={styles} />

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" onPress={submit} style={styles.save}>
            <Text style={styles.saveText}>Add Loan</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  numeric,
  styles,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  numeric?: boolean;
  styles: Styles;
}) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#D1D5DB"
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        style={styles.input}
        accessibilityLabel={label}
      />
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      maxHeight: '90%',
      paddingHorizontal: 20,
      paddingTop: 12,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      backgroundColor: colors.surface,
    },
    grabber: { alignSelf: 'center', width: 40, height: 4, marginBottom: 12, borderRadius: 2, backgroundColor: '#D1D5DB' },
    title: { fontFamily: FONT.bold, fontSize: 24, color: colors.textDark, marginBottom: 12 },
    label: { marginTop: 14, marginBottom: 8, fontFamily: FONT.semibold, fontSize: 14, color: colors.textDark },
    input: {
      height: 50,
      paddingHorizontal: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.surface,
      fontFamily: FONT.medium,
      fontSize: 15,
      color: colors.textDark,
    },
    types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    typeChip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: '#E5E7EB',
      backgroundColor: colors.surface,
    },
    typeChipOn: { backgroundColor: GREEN, borderColor: GREEN },
    typeText: { fontFamily: FONT.bold, fontSize: 12, color: colors.chipText },
    typeTextOn: { color: '#FFFFFF' },
    error: { marginTop: 14, fontFamily: FONT.semibold, fontSize: 13, color: colors.expense },
    save: { height: 54, marginTop: 20, marginBottom: 8, borderRadius: 16, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    saveText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
  }),
);

type Styles = ReturnType<typeof useStyles>;
