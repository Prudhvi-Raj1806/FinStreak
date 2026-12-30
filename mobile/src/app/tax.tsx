import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BackLabel } from '@/ui/BackLabel';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';
import { useLedger } from '@/data/transactions';
import { addDays } from '@/domain/dates';
import { formatRupees } from '@/domain/money';
import { reportHtml, reportDate } from '@/domain/reportHtml';
import { reportCsv, txnsToSpendRows } from '@/domain/reports';
import { financialYearLabel, financialYearStart, recentFinancialYears, taxSummary } from '@/domain/tax';
import { sharePdf, shareTextFile } from '@/files/share-file';

/**
 * Tax summary for an Indian financial year (1 April to 31 March), built from the
 * user's own transactions. It does not file a return and it is not tax advice.
 */
export default function TaxScreen() {
  const styles = useStyles();
  const { spend } = useLedger();
  const [now] = useState(() => new Date());
  const years = useMemo(() => recentFinancialYears(now, 3), [now]);
  const [startYear, setStartYear] = useState(() => financialYearStart(now));
  const [exporting, setExporting] = useState<'pdf' | 'csv' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rows = useMemo(() => txnsToSpendRows(spend), [spend]);
  const summary = useMemo(() => taxSummary(rows, startYear), [rows, startYear]);
  const { report, taxRelated, taxRelatedPaise } = summary;
  const label = financialYearLabel(startYear);
  const periodLabel = `${reportDate(report.range.start)} – ${reportDate(addDays(report.range.end, -1))}`;
  const topCategories = report.categories.slice(0, 6);
  const categoryTotal = report.categories.reduce((s, c) => s + c.paise, 0);

  async function share(kind: 'pdf' | 'csv') {
    if (exporting) return;
    setExporting(kind);
    setError(null);
    const name = `finstreak-tax-${label.replace(/\s+/g, '-').toLowerCase()}.${kind}`;
    try {
      if (kind === 'pdf') await sharePdf(name, reportHtml(report, `${label} (${periodLabel})`, new Date()));
      else await shareTextFile(name, reportCsv(report.rows), 'text/csv');
    } catch {
      setError('Export failed. Try again.');
    } finally {
      setExporting(null);
    }
  }

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBack()}>
          <BackLabel />
        </Pressable>
        <Text style={styles.title}>Tax Returns</Text>
        <View style={{ width: 56 }} />
      </View>

      <Text style={styles.intro}>
        A summary of your own records for the financial year, from 1 April to 31 March. FinStreak does not file
        returns or give tax advice.
      </Text>

      <View style={styles.chips}>
        {years.map((year) => {
          const active = year === startYear;
          return (
            <Pressable
              key={year}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setStartYear(year)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{financialYearLabel(year)}</Text>
            </Pressable>
          );
        })}
      </View>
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
        <Text style={styles.summaryHint}>
          {report.transactionCount} {report.transactionCount === 1 ? 'transaction' : 'transactions'} in this year
        </Text>
      </View>

      <Text style={styles.section}>Tax-related spending</Text>
      <View style={styles.card}>
        <Text style={styles.note}>
          Totals for insurance, health and education spending. Which of these you can claim depends on your
          situation, so check with a tax professional.
        </Text>
        {taxRelated.length === 0 ? (
          <Text style={styles.empty}>No spending in these categories this year.</Text>
        ) : (
          <>
            {taxRelated.map((c) => (
              <View key={c.label} style={styles.lineTop}>
                <Text style={styles.name}>{c.label}</Text>
                <Text style={styles.meta}>
                  {formatRupees(c.paise)} · {c.count} {c.count === 1 ? 'payment' : 'payments'}
                </Text>
              </View>
            ))}
            <View style={[styles.lineTop, styles.totalRow]}>
              <Text style={styles.name}>Total</Text>
              <Text style={styles.meta}>{formatRupees(taxRelatedPaise)}</Text>
            </View>
          </>
        )}
      </View>

      <Text style={styles.section}>Spending by category</Text>
      <View style={styles.card}>
        {topCategories.length === 0 ? (
          <Text style={styles.empty}>No spending recorded for this year.</Text>
        ) : (
          topCategories.map((c) => (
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

      <Text style={styles.section}>Export</Text>
      <View style={styles.card}>
        {report.rows.length === 0 ? (
          <Text style={styles.empty}>No activity in this year to export.</Text>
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
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontFamily: FONT.bold, fontSize: 18, color: colors.textDark },
    intro: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: colors.textGray },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    chipActive: { backgroundColor: colors.accent, borderColor: colors.primary },
    chipText: { fontSize: 12, fontFamily: FONT.bold, color: colors.chipText },
    chipTextActive: { color: colors.white },
    hint: { fontSize: 12, color: colors.textGray, marginTop: 8 },
    summary: { backgroundColor: colors.accent, borderRadius: 20, padding: 20, marginTop: 12 },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
    label: { fontSize: 12, color: '#E8F5E9', fontFamily: FONT.semibold },
    value: { fontSize: 18, fontFamily: FONT.bold, color: colors.white, marginTop: 2 },
    summaryHint: { fontSize: 12, color: '#E8F5E9', marginTop: 4 },
    section: { fontSize: 12, fontFamily: FONT.bold, color: colors.textGray, marginTop: 20, marginBottom: 8 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16 },
    note: { fontSize: 12, lineHeight: 17, color: colors.textGray, marginBottom: 12 },
    empty: { color: colors.textGray, fontSize: 14 },
    line: { marginBottom: 12 },
    lineTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
    totalRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.chipBorder, paddingTop: 8, marginTop: 4 },
    name: { fontSize: 14, fontFamily: FONT.semibold, color: colors.textDark, flex: 1, paddingRight: 8 },
    meta: { fontSize: 12, color: colors.textGray, fontFamily: FONT.semibold },
    track: { height: 8, borderRadius: 6, backgroundColor: colors.searchBg, marginTop: 4, overflow: 'hidden' },
    fill: { height: 8, borderRadius: 6, backgroundColor: colors.accent },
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
    exportText: { marginLeft: 6, fontSize: 14, fontFamily: FONT.bold, color: colors.primary },
    error: { marginTop: 10, fontSize: 13, fontFamily: FONT.semibold, color: colors.expense },
  }),
);
