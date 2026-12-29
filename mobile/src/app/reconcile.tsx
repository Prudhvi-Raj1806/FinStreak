import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useLedger } from '@/data/transactions';
import { useStreak } from '@/data/streak';
import { isMoneyIn } from '@/domain/activity';
import { parseSignedRupeesToPaise, formatRupees } from '@/domain/money';
import { reconcileSummary, effectiveStreak, formatDay, hasReconciledToday } from '@/domain/streak';
import { categoryStyleFor } from '@/ui/categoryCatalog';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/**
 * The Flutter app's reconcile screen: the dark header with the R-Streak badge,
 * today's summary, the bank balance field, the "why" note, today's transactions,
 * and Reconcile Now. A match goes to the success screen; otherwise the mismatch.
 */
const DARK = '#1A3C34';
const GREEN = '#2E7D32';
const RED = '#EF4444';
const MONTHS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function ReconcileScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { txns, accounts } = useLedger();
  const { streak, reconcileNow } = useStreak();
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const now = useMemo(() => new Date(), []);

  const summary = reconcileSummary(accounts, txns, now);
  const days = effectiveStreak(streak, now);
  const done = hasReconciledToday(streak, now);
  const today = formatDay(now);
  const todays = txns
    .filter((t) => formatDay(t.occurredOn) === today)
    .sort((a, b) => b.occurredOn.getTime() - a.occurredOn.getTime())
    .slice(0, 5);

  function submit() {
    const actual = parseSignedRupeesToPaise(input);
    if (actual === null) return setError('Enter your current bank balance');
    const outcome = reconcileNow(actual, summary.expectedPaise, new Date());
    const params = {
      expected: String(summary.expectedPaise),
      actual: String(actual),
      previous: String(streak.currentStreak),
    };
    if (outcome.matched) {
      router.replace({ pathname: '/reconcile-success', params: { ...params, next: String(outcome.state.currentStreak) } });
    } else {
      router.push({ pathname: '/reconcile-mismatch', params: { ...params, difference: String(outcome.differencePaise) } });
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </Pressable>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>{"Let's close your day 🎯"}</Text>
            <Text style={styles.headerSub}>Add your closing bank balance and reconcile to keep your R-Streak alive.</Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeLabel}>R⚡</Text>
            <Text style={styles.badgeDays}>{String(days)}</Text>
            <Text style={styles.badgeUnit}>Days</Text>
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.cardTitle}>Today&apos;s Summary</Text>
            <View style={styles.dateRow}>
              <Ionicons name="calendar-outline" size={14} color="#9CA3AF" />
              <Text style={styles.dateText}>{`${now.getDate()} ${MONTHS[now.getMonth() + 1]} ${now.getFullYear()}`}</Text>
            </View>
          </View>
          <Line label="Opening Balance" value={formatRupees(summary.openingPaise)} styles={styles} />
          <Line label="Total Income" value={formatRupees(summary.incomePaise, true)} tone={colors.income} styles={styles} />
          <Line label="Total Expenses" value={`- ${formatRupees(summary.expensePaise)}`} tone={RED} styles={styles} />
          <View style={styles.divider} />
          <View style={styles.expectedRow}>
            <View style={styles.expectedLabelRow}>
              <Text style={styles.expectedLabel}>Expected Closing Balance</Text>
              <Ionicons name="information-circle-outline" size={14} color="#9CA3AF" />
            </View>
            <Text style={styles.expectedValue}>{formatRupees(summary.expectedPaise)}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Enter Current Bank Balance</Text>
          <Text style={styles.cardSub}>{"What's the current balance in your bank?"}</Text>
          <View style={styles.field}>
            <Text style={styles.rupee}>₹</Text>
            <TextInput
              value={input}
              onChangeText={(v) => {
                setInput(v.replace(/[^0-9.]/g, ''));
                setError(null);
              }}
              keyboardType="decimal-pad"
              placeholder="Enter amount"
              placeholderTextColor="#D1D5DB"
              style={styles.fieldInput}
              accessibilityLabel="Current bank balance"
            />
          </View>
          <Text style={styles.footnote}>As per your bank statement / passbook</Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        <View style={styles.why}>
          <Text style={styles.whyIcon}>💡</Text>
          <View style={styles.whyBody}>
            <Text style={styles.whyTitle}>Why reconcile daily?</Text>
            <Text style={styles.whyText}>Daily reconciliation helps you stay accurate, spot missing transactions and build a strong money habit.</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recent Transactions Today</Text>
          {todays.length === 0 ? (
            <Text style={styles.emptyToday}>No transactions today yet.</Text>
          ) : (
            todays.map((t) => {
              const look = categoryStyleFor(t.category);
              const income = isMoneyIn(t);
              const time = t.occurredOn.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
              return (
                <View key={t.id} style={styles.txRow}>
                  <View style={[styles.txIcon, { backgroundColor: look.bg }]}>
                    <Ionicons name="pricetag-outline" size={19} color={look.fg} />
                  </View>
                  <View style={styles.txBody}>
                    <Text style={styles.txName} numberOfLines={1}>
                      {t.payee.trim() !== '' ? t.payee : t.category}
                    </Text>
                    <Text style={styles.txCategory}>{t.category}</Text>
                  </View>
                  <View style={styles.txSide}>
                    <Text style={[styles.txAmount, { color: income ? colors.income : RED }]}>
                      {`${income ? '+ ' : '- '}${formatRupees(t.amountPaise)}`}
                    </Text>
                    <Text style={styles.txTime}>{time}</Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        <Pressable accessibilityRole="button" onPress={submit} style={styles.primary}>
          <Text style={styles.primaryText}>{done ? 'Reconcile again' : 'Reconcile Now'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={goBack} style={styles.later}>
          <Text style={styles.laterText}>Reconcile Later</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function Line({ label, value, tone, styles }: { label: string; value: string; tone?: string; styles: Styles }) {
  return (
    <View style={styles.line}>
      <Text style={styles.lineLabel}>{label}</Text>
      <Text style={[styles.lineValue, tone ? { color: tone } : null]}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { paddingBottom: 32 },
    header: { backgroundColor: DARK, paddingHorizontal: 8, paddingBottom: 24 },
    back: { padding: 8, alignSelf: 'flex-start' },
    headerRow: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 12, marginTop: 4 },
    headerText: { flex: 1, paddingRight: 12 },
    headerTitle: { fontFamily: FONT.bold, fontSize: 22, color: '#FFFFFF' },
    headerSub: { marginTop: 8, fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.75)' },
    badge: {
      width: 92,
      height: 92,
      borderRadius: 46,
      borderWidth: 2,
      borderColor: '#7CD3A8',
      backgroundColor: 'rgba(255,255,255,0.06)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeLabel: { fontFamily: FONT.bold, fontSize: 13, color: '#7CD3A8' },
    badgeDays: { fontFamily: FONT.bold, fontSize: 22, color: '#FFFFFF' },
    badgeUnit: { fontFamily: FONT.regular, fontSize: 10, color: 'rgba(255,255,255,0.7)' },
    body: { padding: 16, gap: 16 },
    card: { padding: 18, borderRadius: 16, borderWidth: 1, borderColor: colors.mintBorder, backgroundColor: colors.surface },
    cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
    cardTitle: { fontFamily: FONT.bold, fontSize: 16, color: colors.textDark },
    cardSub: { marginTop: 4, fontFamily: FONT.medium, fontSize: 13, color: '#9CA3AF' },
    dateRow: { flexDirection: 'row', alignItems: 'center' },
    dateText: { marginLeft: 6, fontFamily: FONT.semibold, fontSize: 13, color: colors.textGray },
    line: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
    lineLabel: { fontFamily: FONT.medium, fontSize: 14, color: colors.chipText },
    lineValue: { fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
    divider: { height: 1, marginVertical: 14, backgroundColor: colors.track },
    expectedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    expectedLabelRow: { flexDirection: 'row', alignItems: 'center' },
    expectedLabel: { marginRight: 4, fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
    expectedValue: { fontFamily: FONT.bold, fontSize: 22, color: GREEN },
    field: {
      marginTop: 12,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#E5E7EB',
      backgroundColor: colors.background,
    },
    rupee: { fontFamily: FONT.bold, fontSize: 18, color: colors.textGray, marginRight: 8 },
    fieldInput: { flex: 1, paddingVertical: 14, fontFamily: FONT.bold, fontSize: 16, color: colors.textDark },
    footnote: { marginTop: 8, fontFamily: FONT.regular, fontSize: 12, color: '#9CA3AF' },
    error: { marginTop: 8, fontFamily: FONT.semibold, fontSize: 13, color: RED },
    why: {
      flexDirection: 'row',
      padding: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: '#FDE68A',
      backgroundColor: '#FEF9C3',
    },
    whyIcon: { fontSize: 18, marginRight: 12 },
    whyBody: { flex: 1 },
    whyTitle: { fontFamily: FONT.bold, fontSize: 14, color: '#92400E' },
    whyText: { marginTop: 4, fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: '#92400E' },
    emptyToday: { marginTop: 12, fontFamily: FONT.regular, fontSize: 13, color: '#9CA3AF' },
    txRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7 },
    txIcon: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    txBody: { flex: 1, marginLeft: 12 },
    txName: { fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
    txCategory: { marginTop: 1, fontFamily: FONT.regular, fontSize: 12, color: '#9CA3AF' },
    txSide: { alignItems: 'flex-end' },
    txAmount: { fontFamily: FONT.bold, fontSize: 14 },
    txTime: { marginTop: 1, fontFamily: FONT.regular, fontSize: 11, color: '#9CA3AF' },
    primary: { height: 54, borderRadius: 14, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    primaryText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
    later: { alignItems: 'center', paddingVertical: 10 },
    laterText: { fontFamily: FONT.bold, fontSize: 15, color: GREEN },
  }),
);

type Styles = ReturnType<typeof useStyles>;
