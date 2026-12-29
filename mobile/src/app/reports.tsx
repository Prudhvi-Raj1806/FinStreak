import { BackLabel } from '@/ui/BackLabel';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLedger } from '@/data/transactions';
import { addDays, formatIsoDate } from '@/domain/dates';
import { shareTextFile, sharePdf } from '@/files/share-file';
import { percentChange } from '@/domain/insights';
import { reportDate, reportHtml } from '@/domain/reportHtml';
import { CalendarSheet } from '@/ui/CalendarSheet';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { formatRupees } from '@/domain/money';
import { buildReport, customRange, monthTrend, previousRange, rangeFor, reportCsv, spentIn, txnsToSpendRows, type ReportPeriod } from '@/domain/reports';
import { colors, makeStyles } from '@/ui/theme';
import { goBack } from '@/ui/nav';

const PERIODS: { value: ReportPeriod; label: string }[] = [
  { value: 'thisWeek', label: 'This week' },
  { value: 'thisMonth', label: 'This month' },
  { value: 'lastMonth', label: 'Last month' },
  { value: 'last3Months', label: 'Last 3 months' },
  { value: 'thisYear', label: 'This year' },
  { value: 'custom', label: 'Custom' },
];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function ReportsScreen() {
  const styles = useStyles();
  const { spend } = useLedger();
  const [period, setPeriod] = useState<ReportPeriod>('thisMonth');
  const [now] = useState(() => new Date());
  const [from, setFrom] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [to, setTo] = useState(now);
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);
  const [exporting, setExporting] = useState<'pdf' | 'csv' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rows = useMemo(() => txnsToSpendRows(spend), [spend]);
  const range = useMemo(() => rangeFor(period, now, customRange(from, to)), [period, now, from, to]);
  const report = useMemo(() => buildReport(rows, range), [rows, range]);
  const change = percentChange(spentIn(rows, previousRange(period, range, now)), report.expensePaise);
  const trend = useMemo(() => monthTrend(rows, now), [rows, now]);
  const trendMax = Math.max(1, ...trend.flatMap((m) => [m.incomePaise, m.expensePaise]));
  // The range ends at the midnight after its last day.
  const lastDay = addDays(range.end, -1);
  const periodLabel = `${reportDate(range.start)} – ${reportDate(lastDay)}`;

  async function share(kind: 'pdf' | 'csv') {
    if (exporting) return;
    setExporting(kind);
    setError(null);
    const name = `finstreak-report-${formatIsoDate(range.start)}-to-${formatIsoDate(lastDay)}.${kind}`;
    try {
      if (kind === 'pdf') await sharePdf(name, reportHtml(report, periodLabel, new Date()));
      else await shareTextFile(name, reportCsv(report.rows), 'text/csv');
    } catch {
      setError('Export failed. Try again.');
    } finally {
      setExporting(null);
    }
  }

  const maxMonthExpense = Math.max(1, ...report.months.map((m) => m.expensePaise));
  const categoryTotal = report.categories.reduce((s, c) => s + c.paise, 0);

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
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

      {period === 'custom' ? (
        <View style={styles.dates}>
          {(['from', 'to'] as const).map((which) => (
            <Pressable
              key={which}
              accessibilityRole="button"
              accessibilityLabel={which === 'from' ? 'From date' : 'To date'}
              onPress={() => setPicking(which)}
              style={styles.date}
            >
              <Text style={styles.dateText}>{reportDate(which === 'from' ? from : to)}</Text>
              <Ionicons name="calendar-outline" size={18} color={colors.textGray} />
            </Pressable>
          ))}
        </View>
      ) : null}
      <Text style={styles.hint}>{periodLabel}</Text>

      <View style={styles.summary}>
        <View style={styles.summaryRow}>
          <View>
            <Text style={styles.label}>Income</Text>
            <Text style={styles.value}>{formatRupees(report.incomePaise, true)}</Text>
          </View>
          <View>
            <Text style={styles.label}>Spent</Text>
            <Text style={styles.value}>{formatRupees(report.expensePaise)}</Text>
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
        <Text style={styles.summaryHint}>
          {report.transactionCount} {report.transactionCount === 1 ? 'transaction' : 'transactions'} in this period
        </Text>
        {change !== null ? (
          <Text style={styles.summaryHint}>
            {change === 0 ? 'Spending is the same as last period' : `Spending ${change > 0 ? 'up' : 'down'} ${Math.abs(change)}% vs last period`}
          </Text>
        ) : null}
      </View>

      <Text style={styles.section}>6-Month Trend</Text>
      <View style={styles.card}>
        <View style={styles.trend}>
          {trend.map((m) => (
            <View
              key={m.month.getTime()}
              accessible
              accessibilityLabel={`${SHORT_MONTHS[m.month.getMonth()]}: income ${formatRupees(m.incomePaise)}, spent ${formatRupees(m.expensePaise)}`}
              style={styles.trendMonth}
            >
              <View style={styles.trendBars}>
                <View style={[styles.trendBar, { height: `${(m.incomePaise / trendMax) * 100}%`, backgroundColor: colors.income }]} />
                <View style={[styles.trendBar, { height: `${(m.expensePaise / trendMax) * 100}%`, backgroundColor: colors.expense }]} />
              </View>
              <Text style={styles.trendLabel}>{SHORT_MONTHS[m.month.getMonth()]}</Text>
            </View>
          ))}
        </View>
        <View style={styles.legend}>
          {(['income', 'expense'] as const).map((key) => (
            <View key={key} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors[key] }]} />
              <Text style={styles.trendLabel}>{key === 'income' ? 'Income' : 'Spent'}</Text>
            </View>
          ))}
        </View>
      </View>

      {report.months.length > 1 ? (
        <>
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
        </>
      ) : null}

      <Text style={styles.section}>Spending by category</Text>
      <View style={styles.card}>
        {report.categories.length === 0 ? (
          <Text style={styles.empty}>No spending data for this period.</Text>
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
          <Text style={styles.empty}>No merchant spending in this period.</Text>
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
        {report.rows.length === 0 ? (
          <Text style={styles.empty}>No activity to report.</Text>
        ) : (
          <View style={styles.exports}>
            {(['pdf', 'csv'] as const).map((kind) => (
              <Pressable
                key={kind}
                accessibilityRole="button"
                accessibilityState={{ busy: exporting === kind, disabled: exporting !== null }}
                disabled={exporting !== null}
                onPress={() => void share(kind)}
                style={[styles.export, exporting !== null && styles.exportBusy]}
              >
                <Ionicons name={kind === 'pdf' ? 'document-text-outline' : 'grid-outline'} size={18} color={colors.primary} />
                <Text style={styles.exportText}>
                  {exporting === kind ? 'Preparing…' : kind === 'pdf' ? 'Export PDF' : 'Export CSV'}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>

      {picking ? (
        <CalendarSheet
          value={picking === 'from' ? from : to}
          max={now}
          onChange={picking === 'from' ? setFrom : setTo}
          onClose={() => setPicking(null)}
        />
      ) : null}
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    trend: { height: 140, flexDirection: 'row', gap: 8 },
    trendMonth: { flex: 1, alignItems: 'center' },
    trendBars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
    trendBar: { width: 12, minHeight: 2, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
    trendLabel: { marginTop: 4, fontSize: 12, color: colors.textGray },
    legend: { flexDirection: 'row', gap: 16, marginTop: 10 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    legendDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontSize: 18, fontWeight: '700', color: colors.textDark },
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
    summaryHint: { fontSize: 12, color: '#E8F5E9', marginTop: 4 },
    dates: { flexDirection: 'row', gap: 12, marginTop: 12 },
    date: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 48,
      paddingHorizontal: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    dateText: { fontSize: 14, fontWeight: '600', color: colors.textDark },
    exports: { flexDirection: 'row', gap: 12 },
    export: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 48,
      borderRadius: 14,
      borderWidth: 1.4,
      borderColor: colors.primary,
    },
    exportBusy: { opacity: 0.6 },
    exportText: { marginLeft: 6, fontSize: 14, fontWeight: '700', color: colors.primary },
    error: { marginTop: 10, fontSize: 13, fontWeight: '600', color: colors.expense },
  }),
);
