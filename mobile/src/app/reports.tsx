import { BackLabel } from '@/ui/BackLabel';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { formatRupees } from '@/domain/money';
import { buildReport, rangeFor, reportCsv, txnsToSpendRows, type ReportPeriod } from '@/domain/reports';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

const PERIODS: { value: ReportPeriod; label: string }[] = [
  { value: 'thisMonth', label: 'This month' },
  { value: 'lastMonth', label: 'Last month' },
  { value: 'last3Months', label: 'Last 3 months' },
  { value: 'thisYear', label: 'This year' },
];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function ReportsScreen() {
  const styles = useStyles();
  const { spend } = useLedger();
  const [period, setPeriod] = useState<ReportPeriod>('thisMonth');
  const [showCsv, setShowCsv] = useState(false);

  const report = useMemo(
    () => buildReport(txnsToSpendRows(spend), rangeFor(period, new Date())),
    [spend, period],
  );
  const csv = useMemo(() => (showCsv ? reportCsv(report.rows) : ''), [showCsv, report.rows]);

  const maxMonthExpense = Math.max(1, ...report.months.map((m) => m.expensePaise));
  const categoryTotal = report.categories.reduce((s, c) => s + c.paise, 0);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>Reports</Text>
        <View style={{ width: 56 }} />
      </View>

      <View style={styles.chips}>
        {PERIODS.map((p) => {
          const active = p.value === period;
          return (
            <Pressable
              key={p.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setPeriod(p.value)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{p.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.summary}>
        <View style={styles.summaryRow}>
          <View>
            <Text style={styles.label}>Income</Text>
            <Text style={[styles.value, { color: colors.income }]}>{formatRupees(report.incomePaise, true)}</Text>
          </View>
          <View>
            <Text style={styles.label}>Spent</Text>
            <Text style={[styles.value, { color: colors.expense }]}>{formatRupees(report.expensePaise)}</Text>
          </View>
        </View>
        <View style={styles.summaryRow}>
          <View>
            <Text style={styles.label}>Left over</Text>
            <Text style={styles.value}>{formatRupees(report.netPaise, report.netPaise > 0)}</Text>
          </View>
          <View>
            <Text style={styles.label}>Savings rate</Text>
            <Text style={styles.value}>
              {report.savingsRate === null ? '—' : `${Math.round(report.savingsRate)}%`}
            </Text>
          </View>
        </View>
        <Text style={styles.hint}>{report.transactionCount} transactions in this period</Text>
      </View>

      <Text style={styles.section}>Income and spending by month</Text>
      <View style={styles.card}>
        {report.months.map((m) => (
          <View key={m.month.getTime()} style={styles.monthRow}>
            <Text style={styles.monthLabel}>{SHORT_MONTHS[m.month.getMonth()]}</Text>
            <View style={styles.monthBars}>
              <Text style={styles.barText}>
                In {formatRupees(m.incomePaise)} · Out {formatRupees(m.expensePaise)}
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${(m.expensePaise / maxMonthExpense) * 100}%` }]} />
              </View>
            </View>
          </View>
        ))}
      </View>

      <Text style={styles.section}>Spending by category</Text>
      <View style={styles.card}>
        {report.categories.length === 0 ? (
          <Text style={styles.empty}>No expenses in this period.</Text>
        ) : (
          report.categories.map((c) => (
            <View key={c.label} style={styles.line}>
              <View style={styles.lineTop}>
                <Text style={styles.name}>{c.label}</Text>
                <Text style={styles.meta}>
                  {formatRupees(c.paise)} · {categoryTotal === 0 ? 0 : Math.round((c.paise / categoryTotal) * 100)}%
                </Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${categoryTotal === 0 ? 0 : (c.paise / categoryTotal) * 100}%` }]} />
              </View>
            </View>
          ))
        )}
      </View>

      <Text style={styles.section}>Top merchants</Text>
      <View style={styles.card}>
        {report.merchants.length === 0 ? (
          <Text style={styles.empty}>No payees in this period.</Text>
        ) : (
          report.merchants.map((m) => (
            <View key={m.label} style={styles.lineTop}>
              <Text style={styles.name}>{m.label}</Text>
              <Text style={styles.meta}>
                {formatRupees(m.paise)} · {m.count} {m.count === 1 ? 'visit' : 'visits'}
              </Text>
            </View>
          ))
        )}
      </View>

      <Text style={styles.section}>Export</Text>
      <View style={styles.card}>
        <Pressable accessibilityRole="button" onPress={() => setShowCsv((v) => !v)}>
          <Text style={styles.link}>{showCsv ? 'Hide CSV' : 'Show CSV'}</Text>
        </Pressable>
        {showCsv ? (
          <ScrollView horizontal style={styles.csvBox}>
            <Text selectable style={styles.csv}>
              {csv}
            </Text>
          </ScrollView>
        ) : null}
        <Text style={styles.hint}>Saving a PDF is coming soon. You can share the CSV from the device share sheet.</Text>
      </View>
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
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    chipActive: { backgroundColor: colors.accent, borderColor: colors.primary },
    chipText: { fontSize: 12, fontWeight: '700', color: colors.chipText },
    chipTextActive: { color: colors.white },
    summary: { backgroundColor: colors.accent, borderRadius: 20, padding: 20, marginTop: 16 },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
    label: { fontSize: 12, color: '#E8F5E9', fontWeight: '600' },
    value: { fontSize: 18, fontWeight: '800', color: colors.white, marginTop: 2 },
    hint: { fontSize: 12, color: colors.textGray, marginTop: 8 },
    section: { fontSize: 12, fontWeight: '700', color: colors.textGray, marginTop: 20, marginBottom: 8 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16 },
    empty: { color: colors.textGray, fontSize: 14 },
    monthRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
    monthLabel: { width: 40, fontSize: 13, fontWeight: '800', color: colors.textDark, marginTop: 1 },
    monthBars: { flex: 1 },
    barText: { fontSize: 12, color: colors.textGray },
    line: { marginBottom: 12 },
    lineTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
    name: { fontSize: 14, fontWeight: '700', color: colors.textDark, flex: 1, paddingRight: 8 },
    meta: { fontSize: 12, color: colors.textGray, fontWeight: '600' },
    track: { height: 8, borderRadius: 6, backgroundColor: colors.searchBg, marginTop: 4, overflow: 'hidden' },
    fill: { height: 8, borderRadius: 6, backgroundColor: colors.accent },
    csvBox: { marginTop: 12, backgroundColor: colors.background, borderRadius: 10, padding: 10, maxHeight: 220 },
    csv: { fontFamily: 'monospace', fontSize: 12, color: colors.textDark },
  }),
);
