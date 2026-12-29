import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useLedger } from '@/data/transactions';
import { formatRupees, groupIndian } from '@/domain/money';
import {
  categoryBreakdown,
  monthPatterns,
  monthTotal,
  shiftMonth,
  type CategoryShare,
  type InsightCard,
  type InsightTone,
} from '@/domain/insights';
import { useStreak } from '@/data/streak';
import { computeFinScore } from '@/domain/finscore';
import { usePremium } from '@/premium/usePremium';
import { budgetDetail } from '@/domain/budgetDetail';
import { budgetWarnings, topMoves } from '@/domain/topMoves';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type CategoryStyle } from '@/ui/categoryCatalog';
import { colors, makeStyles } from '@/ui/theme';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { FONT } from '@/ui/fonts';

/**
 * The Flutter app's Insights tab: the month selector, an Expenses/Income
 * switch, a donut chart with the total, the category list, then the premium
 * patterns (or the locked preview for free users).
 */
const GREEN = '#2E7D32';
const GOLD = '#D4AF37';
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const CHART = 220;
const RING_OUTER = 104;
const RING_INNER = 66;
const CATALOG: CategoryStyle[] = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
const FALLBACK: CategoryStyle = { id: 'other', name: 'Other', icon: 'more-horiz', bg: '#F3F4F6', fg: '#6B7280' };

type Tab = 'expense' | 'income';

/** The category's colours and icon, matched by name. */
function styleFor(name: string): CategoryStyle {
  const key = name.trim().toLowerCase();
  return CATALOG.find((c) => c.name.toLowerCase() === key) ?? FALLBACK;
}

/** Amounts as the Flutter app shows them: ₹x.xL from a lakh up, otherwise whole rupees with Indian commas. */
function shortAmount(paise: number): string {
  const rupees = paise / 100;
  if (rupees >= 100000) return `₹${(rupees / 100000).toFixed(1)}L`;
  return `₹${groupIndian(String(Math.trunc(rupees)))}`;
}

function monthName(d: Date): string {
  return `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

/** Points on the ring at an angle, 0 at the top and clockwise, in radians. */
function point(r: number, angle: number): [number, number] {
  return [CHART / 2 + r * Math.sin(angle), CHART / 2 - r * Math.cos(angle)];
}

/** One slice of the ring, from angle a0 to a1. */
function slicePath(a0: number, a1: number): string {
  const [x0o, y0o] = point(RING_OUTER, a0);
  const [x1o, y1o] = point(RING_OUTER, a1);
  const [x1i, y1i] = point(RING_INNER, a1);
  const [x0i, y0i] = point(RING_INNER, a0);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${x0o},${y0o} A${RING_OUTER},${RING_OUTER} 0 ${large} 1 ${x1o},${y1o} L${x1i},${y1i} A${RING_INNER},${RING_INNER} 0 ${large} 0 ${x0i},${y0i} Z`;
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 4,
    },
    heading: { fontFamily: FONT.bold, fontSize: 24, color: GREEN },
    monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
    monthButton: { padding: 8 },
    monthText: { fontFamily: FONT.bold, fontSize: 16, color: colors.textDark, marginHorizontal: 4 },
    tabs: {
      marginHorizontal: 16,
      height: 44,
      padding: 4,
      flexDirection: 'row',
      borderRadius: 25,
      backgroundColor: colors.searchBg,
    },
    tab: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
    tabActive: { backgroundColor: GREEN },
    tabText: { fontFamily: FONT.bold, fontSize: 13, color: colors.textGray },
    tabTextActive: { color: '#FFFFFF' },
    chartCard: {
      marginTop: 14,
      marginHorizontal: 16,
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.mintBorder,
      backgroundColor: colors.background,
      alignItems: 'center',
    },
    chart: { width: CHART, height: CHART, alignItems: 'center', justifyContent: 'center' },
    centre: { position: 'absolute', alignItems: 'center' },
    centreLabel: { fontFamily: FONT.semibold, fontSize: 12, color: colors.textLight },
    centreAmount: { marginTop: 2, fontFamily: FONT.bold, fontSize: 20, color: colors.textDark },
    percent: { position: 'absolute', width: 36, textAlign: 'center', fontFamily: FONT.bold, fontSize: 11, color: '#FFFFFF' },
    noData: { height: 200, alignItems: 'center', justifyContent: 'center' },
    noDataText: { fontFamily: FONT.regular, fontSize: 14, color: colors.textGray },
    list: { marginTop: 14, marginHorizontal: 16 },
    emptyNote: { marginHorizontal: 16, marginBottom: 8, fontFamily: FONT.regular, fontSize: 14, color: colors.textGray },
    sectionTitle: { marginTop: 22, marginHorizontal: 16, marginBottom: 8, fontFamily: FONT.bold, fontSize: 16, color: colors.textDark },
    budgetRow: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 14, backgroundColor: colors.surface },
    budgetTrack: { marginTop: 8, height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden' },
    budgetFill: { height: 6, borderRadius: 3 },
    item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
    itemIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    itemBody: { flex: 1 },
    itemName: { fontFamily: FONT.bold, fontSize: 15, color: colors.textDark },
    itemSub: { marginTop: 2, fontFamily: FONT.semibold, fontSize: 12, color: colors.textLight },
    itemAmount: { fontFamily: FONT.bold, fontSize: 15, color: colors.textDark },
    itemDivider: { height: 1, marginLeft: 56, backgroundColor: '#C8E6C9' },
    locked: {
      marginTop: 16,
      marginHorizontal: 16,
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.searchBg,
    },
    lockedBlock: { marginBottom: 16 },
    lockedTitleRow: { flexDirection: 'row', alignItems: 'center' },
    lockedTitle: { marginLeft: 8, fontFamily: FONT.bold, fontSize: 16, color: colors.chipText },
    lockedPreview: { flexDirection: 'row', marginTop: 10 },
    lockedCard: {
      flex: 1,
      height: 72,
      marginRight: 8,
      padding: 10,
      borderRadius: 8,
      justifyContent: 'space-between',
      backgroundColor: '#E5E7EB',
    },
    lockedLine: { height: 5, borderRadius: 2, backgroundColor: '#D1D5DB' },
    lockedBar: { height: 18, borderRadius: 4, backgroundColor: '#C4C9D4' },
    unlock: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', marginTop: 4 },
    unlockText: { fontFamily: FONT.bold, fontSize: 14, color: GREEN, marginRight: 4 },
    premiumHead: { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginHorizontal: 16, marginBottom: 10 },
    premiumTitle: { fontFamily: FONT.bold, fontSize: 18, color: colors.textDark, marginRight: 6 },
    card: {
      flexDirection: 'row',
      marginHorizontal: 16,
      marginBottom: 10,
      overflow: 'hidden',
      borderTopRightRadius: 12,
      borderBottomRightRadius: 12,
      borderWidth: 1,
      borderColor: '#F3F4F6',
      backgroundColor: colors.surface,
    },
    cardBar: { width: 3 },
    cardBody: { flex: 1, flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 12 },
    cardIcon: { width: 38, height: 38, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    cardText: { flex: 1, marginLeft: 12 },
    cardTitle: { fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
    cardBodyText: { marginTop: 3, fontFamily: FONT.semibold, fontSize: 12, lineHeight: 17, color: colors.textGray },
  }),
);

const TONE_STYLE: Record<InsightTone, { border: string; iconBg: string; iconColor: string; icon: 'bar-chart' | 'trending-up' | 'checkmark-circle-outline' }> = {
  warn: { border: GOLD, iconBg: '#FEF9C3', iconColor: '#B45309', icon: 'bar-chart' },
  info: { border: '#3B82F6', iconBg: '#EFF6FF', iconColor: '#1D4ED8', icon: 'trending-up' },
  good: { border: GREEN, iconBg: '#F0FDF4', iconColor: '#065F46', icon: 'checkmark-circle-outline' },
};

export default function InsightsScreen() {
  const styles = useStyles();
  const premium = usePremium() === true;
  const ledger = useLedger();
  const { txns, spend } = ledger;
  const { streak } = useStreak();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [tab, setTab] = useState<Tab>('expense');

  const now = useMemo(() => new Date(), []);
  const totals = useMemo(() => monthTotal(txns, month), [txns, month]);
  const lines = useMemo(() => categoryBreakdown(spend, month, tab), [spend, month, tab]);
  const score = useMemo(
    () => computeFinScore({ now, txns: ledger.spend, accounts: ledger.accounts, budgets: ledger.budgets, goals: ledger.goals, contributions: ledger.contributions, loans: ledger.loans, streak }),
    [now, ledger, streak],
  );
  const patterns = useMemo<InsightCard[]>(
    () => (premium ? monthPatterns(spend, month, formatRupees, txns) : []),
    [premium, spend, txns, month],
  );
  const total = tab === 'expense' ? totals.expensePaise : totals.incomePaise;
  const warnings = useMemo(() => budgetWarnings(ledger.budgets, spend, month, now, formatRupees), [ledger.budgets, spend, month, now]);
  const moves = useMemo(() => topMoves(warnings, score.components), [warnings, score.components]);
  const monthBudgets = useMemo(
    () => ledger.budgets.filter((b) => b.year === month.getFullYear() && b.month === month.getMonth() + 1),
    [ledger.budgets, month],
  );

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={{ paddingBottom: 80 }}>
      <View style={styles.header}>
        <Text style={styles.heading}>Insights</Text>
        {premium ? <Ionicons name="sparkles" size={22} color={GOLD} /> : null}
      </View>

      <View style={styles.monthRow}>
        <Pressable onPress={() => setMonth((m) => shiftMonth(m, -1))} accessibilityRole="button" accessibilityLabel="Previous month" style={styles.monthButton}>
          <MaterialIcons name="chevron-left" size={24} color="#374151" />
        </Pressable>
        <Text style={styles.monthText}>{monthName(month)}</Text>
        <Pressable onPress={() => setMonth((m) => shiftMonth(m, 1))} accessibilityRole="button" accessibilityLabel="Next month" style={styles.monthButton}>
          <MaterialIcons name="chevron-right" size={24} color="#374151" />
        </Pressable>
      </View>

      <View style={styles.tabs}>
        {(['expense', 'income'] as const).map((t) => {
          const active = tab === t;
          return (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{t === 'expense' ? 'Expenses' : 'Income'}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.chartCard}>
        {lines.length === 0 ? (
          <View style={styles.noData}>
            <Text style={styles.noDataText}>No data</Text>
          </View>
        ) : (
          <Donut lines={lines} total={total} styles={styles} />
        )}
      </View>

      {moves.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>Your Top 3 Moves</Text>
          {moves.map((m) => (
            <View key={m.key} style={styles.card}>
              <View style={[styles.cardBar, { backgroundColor: GREEN }]} />
              <View style={styles.cardBody}>
                <View style={styles.cardText}>
                  <Text style={styles.cardTitle}>{m.title}</Text>
                  <Text style={styles.cardBodyText}>{m.body}</Text>
                </View>
              </View>
            </View>
          ))}
        </>
      ) : null}

      {warnings.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>Budget Alerts</Text>
          {warnings.map((w) => {
            const look = TONE_STYLE[w.detail.status === 'over' ? 'warn' : 'info'];
            return (
              <Pressable
                key={w.detail.budget.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/budget-alert', params: { id: w.detail.budget.id } })}
                style={styles.card}
              >
                <View style={[styles.cardBar, { backgroundColor: look.border }]} />
                <View style={styles.cardBody}>
                  <View style={[styles.cardIcon, { backgroundColor: look.iconBg }]}>
                    <Ionicons name={look.icon} size={20} color={look.iconColor} />
                  </View>
                  <View style={styles.cardText}>
                    <Text style={styles.cardTitle}>{w.title}</Text>
                    <Text style={styles.cardBodyText}>{w.evidence}</Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </>
      ) : null}

      <Text style={styles.sectionTitle}>Budget by Category</Text>
      {monthBudgets.length > 0 ? (
        <>
          <View style={styles.list}>
            {monthBudgets.map((b) => {
              const d = budgetDetail(b, spend, now);
              return (
                <Pressable
                  key={b.id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/budget-category', params: { id: b.id } })}
                  style={styles.budgetRow}
                >
                  <View style={styles.itemBody}>
                    <Text style={styles.itemName}>{b.categoryName}</Text>
                    <Text style={styles.itemSub}>{`${shortAmount(d.spentPaise)} of ${shortAmount(b.limitPaise)} · ${d.usedPercent}% used`}</Text>
                    <View style={styles.budgetTrack}>
                      <View style={[styles.budgetFill, { width: `${Math.min(d.usedPercent, 100)}%`, backgroundColor: d.status === 'over' ? colors.expense : GREEN }]} />
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : (
        <Text style={styles.emptyNote}>No budgets set for this month yet.</Text>
      )}

      <Text style={styles.sectionTitle}>Budget by Tag</Text>
      <Text style={styles.emptyNote}>Tag budgets aren’t set up yet.</Text>

      <View style={styles.list}>
        {lines.map((line, i) => (
          <CategoryRow key={line.label} line={line} showDivider={i < lines.length - 1} styles={styles} />
        ))}
      </View>

      {premium ? (
        <>
          <View style={styles.premiumHead}>
            <Text style={styles.premiumTitle}>Premium Insights</Text>
            <Ionicons name="sparkles" size={16} color={GOLD} />
          </View>
          {patterns.map((p) => {
            const look = TONE_STYLE[p.tone];
            return (
              <View key={p.title} style={styles.card}>
                <View style={[styles.cardBar, { backgroundColor: look.border }]} />
                <View style={styles.cardBody}>
                  <View style={[styles.cardIcon, { backgroundColor: look.iconBg }]}>
                    <Ionicons name={look.icon} size={20} color={look.iconColor} />
                  </View>
                  <View style={styles.cardText}>
                    <Text style={styles.cardTitle}>{p.title}</Text>
                    <Text style={styles.cardBodyText}>{p.body}</Text>
                  </View>
                </View>
              </View>
            );
          })}
        </>
      ) : (
        <View style={styles.locked}>
          <LockedBlock title="AI Patterns" styles={styles} />
          <LockedBlock title="Spending Forecasts" styles={styles} />
          <Pressable onPress={() => router.push('/settings')} accessibilityRole="button" style={styles.unlock}>
            <Text style={styles.unlockText}>Unlock with Premium</Text>
            <Ionicons name="arrow-forward" size={16} color={GREEN} />
          </Pressable>
        </View>
      )}
    </ScreenScroll>
  );
}

/** The donut: one slice per category, a small gap between slices, and the percentage in each. */
function Donut({ lines, total, styles }: { lines: CategoryShare[]; total: number; styles: Styles }) {
  const gap = 3 / ((RING_OUTER + RING_INNER) / 2);
  const slices: { line: CategoryShare; start: number; end: number; mid: number; style: CategoryStyle }[] = [];
  let cursor = 0;
  for (const line of lines) {
    const span = line.share * Math.PI * 2;
    const start = cursor + (lines.length > 1 ? gap / 2 : 0);
    const end = cursor + span - (lines.length > 1 ? gap / 2 : 0);
    const mid = cursor + span / 2;
    cursor += span;
    slices.push({ line, start, end, mid, style: styleFor(line.label) });
  }
  const mid = (RING_OUTER + RING_INNER) / 2;
  return (
    <View style={styles.chart}>
      <Svg width={CHART} height={CHART}>
        {slices.map((s) =>
          s.end - s.start >= Math.PI * 2 - 1e-6 ? (
            <Path key={s.line.label} d={slicePath(0, Math.PI)} fill={s.style.fg} />
          ) : (
            <Path key={s.line.label} d={slicePath(s.start, s.end)} fill={s.style.fg} />
          ),
        )}
        {slices.some((s) => s.end - s.start >= Math.PI * 2 - 1e-6) ? (
          <Path d={slicePath(Math.PI, Math.PI * 2)} fill={slices[0].style.fg} />
        ) : null}
      </Svg>
      {slices.map((s) => {
        const [x, y] = point(mid, s.mid);
        return (
          <Text key={`pct-${s.line.label}`} style={[styles.percent, { left: x - 18, top: y - 8 }]}>
            {`${Math.trunc(s.line.share * 100)}%`}
          </Text>
        );
      })}
      <View style={styles.centre}>
        <Text style={styles.centreLabel}>Total</Text>
        <Text style={styles.centreAmount}>{shortAmount(total)}</Text>
      </View>
    </View>
  );
}

function CategoryRow({ line, showDivider, styles }: { line: CategoryShare; showDivider: boolean; styles: Styles }) {
  const look = styleFor(line.label);
  const count = line.count === 1 ? 'transaction' : 'transactions';
  return (
    <View>
      <View style={styles.item}>
        <View style={[styles.itemIcon, { backgroundColor: look.bg }]}>
          <MaterialIcons name={look.icon as React.ComponentProps<typeof MaterialIcons>['name']} size={20} color={look.fg} />
        </View>
        <View style={styles.itemBody}>
          <Text style={styles.itemName}>{line.label}</Text>
          <Text style={styles.itemSub}>{`${line.count} ${count} · ${Math.trunc(line.share * 100)}%`}</Text>
        </View>
        <Text style={styles.itemAmount}>{shortAmount(line.paise)}</Text>
      </View>
      {showDivider ? <View style={styles.itemDivider} /> : null}
    </View>
  );
}

function LockedBlock({ title, styles }: { title: string; styles: Styles }) {
  return (
    <View style={styles.lockedBlock}>
      <View style={styles.lockedTitleRow}>
        <Ionicons name="lock-closed-outline" size={16} color={colors.textGray} />
        <Text style={styles.lockedTitle}>{title}</Text>
      </View>
      <View style={styles.lockedPreview}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.lockedCard, i === 2 && { marginRight: 0 }]}>
            <View style={[styles.lockedLine]} />
            <View style={[styles.lockedLine, { width: 50 }]} />
            <View style={[styles.lockedLine, { width: 35 }]} />
            <View style={styles.lockedBar} />
          </View>
        ))}
      </View>
    </View>
  );
}

type Styles = ReturnType<typeof useStyles>;
