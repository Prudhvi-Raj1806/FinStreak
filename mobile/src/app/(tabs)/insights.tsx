import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { formatRupees } from '@/domain/money';
import { monthLabel } from '@/domain/activity';
import {
  categoryBreakdown,
  forecastMonth,
  monthPatterns,
  monthTotal,
  shiftMonth,
  type InsightTone,
} from '@/domain/insights';
import { colors, makeStyles } from '@/ui/theme';

type Tab = 'expense' | 'income';

const TONE_COLOR: Record<InsightTone, string> = {
  good: '#2E7D32',
  warn: '#B45309',
  info: '#1D4ED8',
};

/** Monthly spending and income breakdown, with a forecast and plain-language patterns. */
export default function InsightsScreen() {
  const styles = useStyles();
  const { txns } = useLedger();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [tab, setTab] = useState<Tab>('expense');
  const now = useMemo(() => new Date(), []);

  const totals = useMemo(() => monthTotal(txns, month), [txns, month]);
  const lines = useMemo(() => categoryBreakdown(txns, month, tab), [txns, month, tab]);
  const patterns = useMemo(() => monthPatterns(txns, month, formatRupees), [txns, month]);
  const isThisMonth = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
  const forecast = useMemo(() => (isThisMonth ? forecastMonth(txns, now) : null), [txns, now, isThisMonth]);

  const total = tab === 'expense' ? totals.expensePaise : totals.incomePaise;
  const largest = Math.max(1, ...lines.map((l) => l.paise));

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Insights</Text>

      <View style={styles.monthRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => setMonth((m) => shiftMonth(m, -1))} style={styles.navBtn}>
          <Ionicons name="chevron-back" size={22} color={colors.primary} />
        </Pressable>
        <Text style={styles.monthText}>{monthLabel(month)}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          disabled={isThisMonth}
          onPress={() => setMonth((m) => shiftMonth(m, 1))}
          style={[styles.navBtn, isThisMonth && styles.navDisabled]}
        >
          <Ionicons name="chevron-forward" size={22} color={colors.primary} />
        </Pressable>
      </View>

      <View style={styles.summary}>
        <Stat label="Income" value={formatRupees(totals.incomePaise)} />
        <Stat label="Expenses" value={formatRupees(totals.expensePaise)} />
        <Stat
          label="Saved"
          value={totals.savingsRate === null ? '—' : `${Math.round(totals.savingsRate * 100)}%`}
          tone={totals.savingsRate !== null && totals.savingsRate >= 0.2 ? 'good' : undefined}
        />
      </View>

      {forecast && forecast.daysElapsed > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Month-end forecast</Text>
          <Text style={styles.cardBig}>{formatRupees(forecast.projectedPaise)}</Text>
          <Text style={styles.muted}>
            At {formatRupees(forecast.dailyAveragePaise)} a day so far ({forecast.daysElapsed} of {forecast.daysInMonth} days).
          </Text>
        </View>
      )}

      <View style={styles.tabs}>
        {(['expense', 'income'] as const).map((t) => {
          const active = tab === t;
          return (
            <Pressable
              key={t}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setTab(t)}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{t === 'expense' ? 'Expenses' : 'Income'}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>By category</Text>
        {lines.length === 0 ? (
          <Text style={styles.muted}>No {tab === 'expense' ? 'expenses' : 'income'} this month.</Text>
        ) : (
          lines.map((l) => (
            <View key={l.label} style={styles.line}>
              <View style={styles.lineTop}>
                <Text style={styles.lineLabel} numberOfLines={1}>
                  {l.label}
                </Text>
                <Text style={styles.lineValue}>
                  {formatRupees(l.paise)} · {Math.round(l.share * 100)}%
                </Text>
              </View>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${Math.max(2, (l.paise / largest) * 100)}%` }]} />
              </View>
            </View>
          ))
        )}
        {lines.length > 0 && <Text style={styles.muted}>Total {formatRupees(total)}</Text>}
      </View>

      <Text style={styles.sectionTitle}>Patterns</Text>
      {patterns.length === 0 ? (
        <Text style={styles.muted}>Add a few transactions and patterns will appear here.</Text>
      ) : (
        patterns.map((c) => (
          <View key={c.title} style={styles.insight}>
            <View style={[styles.dot, { backgroundColor: TONE_COLOR[c.tone] }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.insightTitle}>{c.title}</Text>
              <Text style={styles.muted}>{c.body}</Text>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'good' }) {
  const styles = useStyles();
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, tone === 'good' && { color: TONE_COLOR.good }]}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, paddingBottom: 40, gap: 14 },
    title: { fontSize: 24, fontWeight: '800', color: colors.textDark },
    monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    navBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
    navDisabled: { opacity: 0.35 },
    navText: { fontSize: 22, color: colors.primary, fontWeight: '700' },
    monthText: { fontSize: 16, fontWeight: '700', color: colors.textDark },
    summary: { flexDirection: 'row', gap: 10 },
    stat: { flex: 1, backgroundColor: colors.surface, borderRadius: 14, padding: 12 },
    statLabel: { fontSize: 12, color: colors.textGray, fontWeight: '600' },
    statValue: { fontSize: 16, fontWeight: '800', color: colors.textDark, marginTop: 4 },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 10 },
    cardTitle: { fontSize: 14, fontWeight: '700', color: colors.textDark },
    cardBig: { fontSize: 24, fontWeight: '800', color: colors.primary },
    tabs: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 12, padding: 4 },
    tab: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
    tabActive: { backgroundColor: colors.accent },
    tabText: { fontWeight: '700', color: colors.textGray },
    tabTextActive: { color: colors.white },
    line: { gap: 6 },
    lineTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
    lineLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.textDark },
    lineValue: { fontSize: 13, color: colors.textGray },
    barTrack: { height: 8, borderRadius: 4, backgroundColor: colors.chipBorder, overflow: 'hidden' },
    barFill: { height: 8, borderRadius: 4, backgroundColor: colors.accent },
    sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.textDark, marginTop: 4 },
    insight: { flexDirection: 'row', gap: 12, backgroundColor: colors.surface, borderRadius: 14, padding: 14, alignItems: 'flex-start' },
    dot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
    insightTitle: { fontSize: 14, fontWeight: '700', color: colors.textDark, marginBottom: 2 },
    muted: { fontSize: 13, color: colors.textGray },
  }),
);
