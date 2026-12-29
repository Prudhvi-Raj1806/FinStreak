import { useMemo, type ComponentProps, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { computeFinScore } from '@/domain/finscore';
import { Ionicons } from '@expo/vector-icons';
import { useLedger } from '@/data/transactions';
import { useStreak, useStreakTarget } from '@/data/streak';
import { router } from 'expo-router';
import { effectiveStreak, formatDay, hasReconciledToday, monthConsistency, type StreakState } from '@/domain/streak';
import { accountsState } from '@/domain/accounts';
import { budgetsForMonth } from '@/domain/budgets';
import { goalProgress } from '@/domain/goals';
import { signedPaise, type Txn } from '@/domain/activity';
import { formatRupees } from '@/domain/money';
import { TxnRow } from '@/ui/TxnRow';
import { WEB_SIDEBAR_WIDTH, useWideWeb } from '@/ui/WebSidebar';
import { monthTotals } from '@/domain/activity';
import { colors, makeStyles } from '@/ui/theme';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_ABBR = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** Content width below which the four metric cards go 2 × 2 (as in the Flutter Overview). */
const METRIC_ROW_MIN = 760;
/** Content width below which the paired cards stack. */
const PAIR_MIN = 960;

/**
 * The Overview's colours, read from the active theme so it follows dark mode.
 * The dark hero card keeps its own fixed colours.
 */
const WEB = {
  get surface() {
    return colors.surface;
  },
  get ink() {
    return colors.textDark;
  },
  get muted() {
    return colors.textGray;
  },
  get line() {
    return colors.chipBorder;
  },
  get green() {
    return colors.primary;
  },
  get soft() {
    return colors.searchBg;
  },
  hero: '#104235',
  heroInk: '#B4D0C1',
  get red() {
    return colors.expense;
  },
  get bg() {
    return colors.background;
  },
};

/** Liquid net worth for each of the last 12 months, anchored to the real current value. */
function netWorthTrend(txns: readonly Txn[], nowPaise: number, now: Date): number[] {
  const points: number[] = [];
  for (let m = 11; m >= 0; m--) {
    const end = new Date(now.getFullYear(), now.getMonth() - m + 1, 1);
    let v = 0;
    for (const t of txns) {
      if (t.occurredOn < end) v += signedPaise(t);
    }
    points.push(v);
  }
  const offset = nowPaise - (points[points.length - 1] ?? 0);
  return points.map((p) => p + offset);
}

function lastMonthLabels(now: Date): string[] {
  const labels: string[] = [];
  for (let i = 11; i >= 0; i--) {
    labels.push(MONTH_ABBR[new Date(now.getFullYear(), now.getMonth() - i, 1).getMonth()]);
  }
  return labels;
}

/** Desktop Overview for the web: metrics, net worth, activity, budgets and goals. */
export function WebOverview() {
  const styles = useStyles();
  const { txns, spend, accounts, budgets, goals, contributions } = useLedger();
  const { width } = useWindowDimensions();
  const wide = useWideWeb();
  const now = useMemo(() => new Date(), []);

  const contentWidth = width - (wide ? WEB_SIDEBAR_WIDTH : 0) - (wide ? 64 : 32);
  const totals = useMemo(() => monthTotals(txns, now), [txns, now]);
  const netPaise = totals.incomePaise - totals.expensePaise;
  const metricsInRow = contentWidth >= METRIC_ROW_MIN;
  const pairsSideBySide = contentWidth >= PAIR_MIN;

  const acc = useMemo(() => accountsState(accounts, txns), [accounts, txns]);
  const bank = acc.accounts.filter((a) => a.account.type === 'bank').reduce((s, a) => s + a.currentPaise, 0);
  const bankCount = acc.accounts.filter((a) => a.account.type === 'bank').length;
  const cash = acc.accounts.filter((a) => a.account.type === 'cash').reduce((s, a) => s + a.currentPaise, 0);
  const cashCount = acc.accounts.filter((a) => a.account.type === 'cash').length;

  const trend = useMemo(() => netWorthTrend(txns, acc.totalPaise, now), [txns, acc.totalPaise, now]);
  const budgetState = useMemo(
    () => budgetsForMonth(budgets, spend, now.getFullYear(), now.getMonth() + 1),
    [budgets, spend, now],
  );
  const recent = useMemo(
    () => [...txns].sort((a, b) => b.occurredOn.getTime() - a.occurredOn.getTime()).slice(0, 5),
    [txns],
  );

  const metrics = (
    <View style={[styles.grid, metricsInRow ? styles.gridRow : styles.gridWrap]}>
      <Metric
        hero
        label="Liquid net worth"
        value={formatRupees(acc.totalPaise, acc.totalPaise > 0)}
        sub={`${accounts.length} accounts`}
        icon="wallet-outline"
        negative={acc.totalPaise < 0}
        wide={metricsInRow}
      />
      <Metric label="Bank accounts" value={formatRupees(bank)} sub={`${bankCount} bank accounts`} icon="business-outline" wide={metricsInRow} />
      <Metric label="Cash" value={formatRupees(cash)} sub={`${cashCount} cash accounts`} icon="cash-outline" wide={metricsInRow} />
      <ScoreCard now={now} wide={metricsInRow} />
    </View>
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { padding: wide ? 32 : 16 }]}>
      <View style={styles.headerRow}>
        <View style={styles.header}>
          <Text style={styles.title}>Welcome back.</Text>
          <Text style={styles.subtitle}>
            Your financial overview · {MONTHS[now.getMonth()]} {now.getFullYear()}
          </Text>
        </View>
        <Pressable accessibilityRole="button" style={styles.reconcileButton} onPress={() => router.push('/reconcile')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Ionicons name="checkmark" size={16} color="#FFFFFF" /><Text style={styles.reconcileText}>Reconcile today</Text></View>
        </Pressable>
      </View>

      <View style={styles.monthCard}>
        <View>
          <Text style={styles.monthLabel}>This month, net</Text>
          <Text style={[styles.monthNet, { color: netPaise < 0 ? WEB.red : WEB.ink }]}>{formatRupees(netPaise, netPaise > 0)}</Text>
        </View>
        <View style={styles.monthSide}>
          <View>
            <Text style={styles.monthLabel}>Money in</Text>
            <Text style={[styles.monthValue, { color: WEB.green }]}>{formatRupees(totals.incomePaise, true)}</Text>
          </View>
          <View>
            <Text style={styles.monthLabel}>Money out</Text>
            <Text style={[styles.monthValue, { color: WEB.red }]}>{formatRupees(totals.expensePaise)}</Text>
          </View>
        </View>
      </View>

      {metrics}

      <Pair side={pairsSideBySide} a={<NetWorthCard netPaise={acc.totalPaise} trend={trend} now={now} />} b={<StreakCard />} />

      <Pair side={pairsSideBySide} a={<ActivityCard txns={recent} />} b={<Placeholder title="AI insights" text="FinStreak AI is coming soon." />} />

      <Pair
        side={pairsSideBySide}
        a={<BudgetsCard summaries={budgetState.budgets} />}
        b={<GoalsCard goals={goals} contributions={contributions} />}
      />
    </ScrollView>
  );
}

function Pair({ side, a, b }: { side: boolean; a: ReactNode; b: ReactNode }) {
  const styles = useStyles();
  return <View style={side ? styles.pairRow : styles.pairStack}>
    <View style={side ? styles.pairLeft : styles.pairFull}>{a}</View>
    <View style={side ? styles.pairRight : styles.pairFull}>{b}</View>
  </View>;
}

function Card({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

function Metric(props: {
  label: string;
  value: string;
  sub: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  hero?: boolean;
  negative?: boolean;
  wide: boolean;
}) {
  const styles = useStyles();
  const ink = props.hero ? '#FFFFFF' : WEB.ink;
  const muted = props.hero ? WEB.heroInk : WEB.muted;
  return (
    <View style={[styles.metric, props.hero ? styles.metricHero : null, props.wide ? styles.metricWide : styles.metricNarrow]}>
      <View style={styles.metricTop}>
        <Text style={[styles.metricLabel, { color: muted }]}>{props.label}</Text>
        <Ionicons name={props.icon} size={18} color={muted} />
      </View>
      <Text style={[styles.metricValue, { color: props.negative && !props.hero ? WEB.red : props.negative ? '#FFB4B4' : ink }]} numberOfLines={1}>
        {props.value}
      </Text>
      <Text style={[styles.metricSub, { color: muted }]}>{props.sub}</Text>
    </View>
  );
}

function Placeholder({ title, text, wide }: { title: string; text: string; wide?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.metric, wide === false ? styles.metricNarrow : styles.metricWide, styles.placeholder]}>
      <Text style={styles.metricLabel}>{title}</Text>
      <Text style={styles.placeholderText}>{text}</Text>
    </View>
  );
}

/** The FinScore card: a ring with the score. Tapping it opens the breakdown. */
function ScoreCard({ now, wide }: { now: Date; wide: boolean }) {
  const styles = useStyles();
  const ledger = useLedger();
  const { streak } = useStreak();
  const result = computeFinScore({
    now,
    txns: ledger.spend,
    accounts: ledger.accounts,
    budgets: ledger.budgets,
    goals: ledger.goals,
    contributions: ledger.contributions,
    loans: ledger.loans,
    streak,
  });
  const size = 62;
  const radius = (size - 6) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push('/finscore')}
      style={[styles.metric, wide ? styles.metricWide : styles.metricNarrow]}
    >
      <View style={styles.scoreRow}>
        <View style={styles.ringWrap}>
          <Svg width={size} height={size}>
            <Circle cx={size / 2} cy={size / 2} r={radius} stroke={WEB.soft} strokeWidth={6} fill="none" />
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={WEB.green}
              strokeWidth={6}
              fill="none"
              strokeDasharray={`${(circumference * result.score) / 100} ${circumference}`}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          </Svg>
          <Text style={styles.ringText}>{result.score}</Text>
        </View>
        <View style={styles.flex}>
          <Text style={styles.scoreLabel}>FinScore</Text>
          <Text style={styles.scoreValue}>{result.label}</Text>
          <Text style={styles.scoreMeta}>Top {result.topPercent}% of users</Text>
        </View>
      </View>
    </Pressable>
  );
}

function StreakCard() {
  const styles = useStyles();
  const { streak } = useStreak();
  const now = new Date();
  const days = effectiveStreak(streak, now);
  const done = hasReconciledToday(streak, now);
  const { target } = useStreakTarget();
  return (
    <Card title="R-Streak" right={<Ionicons name="flame-outline" size={20} color="#A46619" />}>
      <Text style={styles.bigValue}>{monthConsistency(streak, now)}%</Text>
      <Text style={styles.hint}>Financial consistency this month</Text>
      <StreakCalendar now={now} history={streak.history} />
      <View style={styles.legend}>
        <Legend color={WEB.soft} label="Logged" />
        <Legend color="#FBE9E7" label="Missed" />
        <Legend outlined label="Today" />
      </View>
      <Text style={styles.hint}>
        Current streak: {days} day{days === 1 ? '' : 's'} · Total: {streak.totalDays}/{target}
      </Text>
      {!done && (
        <Pressable accessibilityRole="button" style={styles.reconcileButton} onPress={() => router.push('/reconcile')}>
          <Text style={styles.reconcileText}>Reconcile today</Text>
        </Pressable>
      )}
    </Card>
  );
}

function StreakCalendar({ now, history }: { now: Date; history: StreakState['history'] }) {
  const styles = useStyles();
  const logged = new Set(history);
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leading = (new Date(year, month, 1).getDay() + 6) % 7; // Monday first
  const cells: (number | null)[] = [...Array(leading).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const todayKey = formatDay(now);
  return (
    <View>
      <View style={styles.weekRow}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Text key={`${d}-${i}`} style={styles.weekday}>{d}</Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, row) => (
        <View key={row} style={styles.weekRow}>
          {cells.slice(row * 7, row * 7 + 7).map((day, col) => {
            if (day === null) return <View key={col} style={styles.dayCell} />;
            const key = formatDay(new Date(year, month, day));
            const isToday = key === todayKey;
            const isLogged = logged.has(key);
            const isMissed = !isToday && !isLogged && key < todayKey;
            return (
              <View
                key={col}
                style={[
                  styles.dayCell,
                  styles.dayBox,
                  isLogged && !isToday ? { backgroundColor: WEB.soft } : null,
                  isMissed ? { backgroundColor: '#FBE9E7' } : null,
                  isToday ? { borderWidth: 1.5, borderColor: WEB.green } : null,
                ]}
              >
                <Text style={[styles.dayText, { color: isToday ? WEB.green : isMissed ? WEB.red : WEB.muted }]}>{day}</Text>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Legend({ color, label, outlined }: { color?: string; label: string; outlined?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, outlined ? { borderWidth: 1.5, borderColor: WEB.green } : { backgroundColor: color }]} />
      <Text style={styles.hint}>{label}</Text>
    </View>
  );
}

function NetWorthCard({ netPaise, trend, now }: { netPaise: number; trend: number[]; now: Date }) {
  const styles = useStyles();
  const last = trend[trend.length - 1] ?? 0;
  const prev = trend[trend.length - 2] ?? 0;
  const change = last - prev;
  const up = change >= 0;
  const pct = Math.abs(prev) > 0 ? (Math.abs(change) / Math.abs(prev)) * 100 : 0;
  return (
    <Card title="Liquid net worth" right={<Text style={styles.pill}>12 months</Text>}>
      <Text style={[styles.bigValue, { color: netPaise < 0 ? WEB.red : WEB.ink }]}>{formatRupees(netPaise, netPaise > 0)}</Text>
      <Text style={[styles.change, { color: up ? WEB.green : WEB.red }]}>
        {up ? '↑' : '↓'} {formatRupees(Math.abs(change))} ({pct.toFixed(2)}%) vs last month
      </Text>
      <View style={styles.chart}>
        <TrendChart values={trend} />
      </View>
      <View style={styles.axis}>
        {lastMonthLabels(now).map((m, i) => (
          <Text key={`${m}-${i}`} style={styles.axisLabel}>{m}</Text>
        ))}
      </View>
    </Card>
  );
}

function TrendChart({ values }: { values: number[] }) {
  const W = 600;
  const H = 200;
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => ({
    x: (i / (values.length - 1)) * W,
    y: H - ((v - min) / span) * (H - 10) - 5,
  }));
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L${W},${H} L0,${H} Z`;
  return (
    <Svg width="100%" height={200} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={WEB.green} stopOpacity="0.18" />
          <Stop offset="1" stopColor={WEB.green} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Path d={area} fill="url(#fill)" />
      <Path d={line} stroke={WEB.green} strokeWidth={2.5} fill="none" />
    </Svg>
  );
}

function ActivityCard({ txns }: { txns: Txn[] }) {
  const styles = useStyles();
  return (
    <Card title="Recent activity" right={<Text style={styles.link}>All activity</Text>}>
      {txns.length === 0 ? (
        <Text style={styles.empty}>No transactions yet. Add one, or sync from your phone.</Text>
      ) : (
        txns.map((t) => <TxnRow key={t.id} txn={t} />)
      )}
    </Card>
  );
}

function BudgetsCard({ summaries }: { summaries: ReturnType<typeof budgetsForMonth>['budgets'] }) {
  const styles = useStyles();
  return (
    <Card title="Budgets" right={<Text style={styles.link}>See all</Text>}>
      {summaries.length === 0 ? (
        <Text style={styles.empty}>No budgets yet. Set a monthly limit.</Text>
      ) : (
        summaries.map((s) => (
          <View key={s.budget.id} style={styles.row}>
            <View style={styles.rowTop}>
              <Text style={styles.rowName}>{s.budget.categoryName}</Text>
              <Text style={[styles.rowMeta, { color: s.isOver ? WEB.red : WEB.muted }]}>
                {formatRupees(s.spentPaise)} of {formatRupees(s.budget.limitPaise)}
              </Text>
            </View>
            <Bar value={s.progress} color={s.isOver ? WEB.red : WEB.green} />
          </View>
        ))
      )}
    </Card>
  );
}

function GoalsCard({ goals, contributions }: { goals: ReturnType<typeof useLedger>['goals']; contributions: ReturnType<typeof useLedger>['contributions'] }) {
  const styles = useStyles();
  return (
    <Card title="Your goals" right={<Text style={styles.link}>See all</Text>}>
      {goals.length === 0 ? (
        <Text style={styles.empty}>No goals yet. Start saving for something.</Text>
      ) : (
        goals.map((g) => {
          const p = goalProgress(g, contributions.filter((c) => c.goalId === g.id));
          return (
            <View key={g.id} style={styles.row}>
              <View style={styles.rowTop}>
                <Text style={styles.rowName}>{g.name}</Text>
                <Text style={styles.rowMeta}>
                  {formatRupees(p.savedPaise)} of {formatRupees(g.targetPaise)}
                </Text>
              </View>
              <Bar value={p.percentage / 100} color={WEB.green} />
            </View>
          );
        })
      )}
    </Card>
  );
}

function Bar({ value, color }: { value: number; color: string }) {
  const styles = useStyles();
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: WEB.bg },
    content: { paddingBottom: 48, gap: 16 },
    monthCard: { backgroundColor: WEB.surface, borderRadius: 12, borderWidth: 1, borderColor: WEB.line, padding: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 },
    monthLabel: { fontSize: 12, color: WEB.muted, fontWeight: '600' },
    monthNet: { fontSize: 26, fontWeight: '800', marginTop: 2 },
    monthSide: { flexDirection: 'row', gap: 28 },
    monthValue: { fontSize: 16, fontWeight: '700', marginTop: 2 },
    headerRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginBottom: 8 },
    header: { flex: 1 },
    reconcileButton: { backgroundColor: colors.accent, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 12 },
    reconcileText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
    title: { fontSize: 30, fontWeight: '700', color: WEB.ink, marginTop: 5 },
    subtitle: { fontSize: 13, color: WEB.muted, marginTop: 4 },
    grid: { gap: 16 },
    gridRow: { flexDirection: 'row' },
    gridWrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 10, rowGap: 12 },
    metric: { backgroundColor: WEB.surface, borderRadius: 12, borderWidth: 1, borderColor: WEB.line, padding: 18, minHeight: 126, justifyContent: 'space-between' },
    metricWide: { flexGrow: 1, flexBasis: 0, minWidth: 0 },
    metricNarrow: { width: '48%', minHeight: 110 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 },
  flex: { flex: 1 },
  ringWrap: { width: 62, height: 62, alignItems: 'center', justifyContent: 'center' },
  ringText: { position: 'absolute', fontSize: 18, fontWeight: '700', color: WEB.ink },
  scoreLabel: { fontSize: 12, color: WEB.muted },
  scoreValue: { fontSize: 18, fontWeight: '700', color: WEB.ink },
  scoreMeta: { fontSize: 11, color: WEB.muted },
    metricHero: { backgroundColor: WEB.hero, borderColor: WEB.hero },
    metricTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    metricLabel: { fontSize: 12, color: WEB.muted },
    metricValue: { fontSize: 28, fontWeight: '700', marginVertical: 6 },
    metricSub: { fontSize: 11 },
    placeholder: { justifyContent: 'flex-start', gap: 8 },
    placeholderText: { fontSize: 13, color: WEB.muted },
    pairRow: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
    pairStack: { gap: 16 },
    pairLeft: { flex: 17, minWidth: 0 },
    pairRight: { flex: 10, minWidth: 0 },
    pairFull: { width: '100%' },
    card: { backgroundColor: WEB.surface, borderRadius: 12, borderWidth: 1, borderColor: WEB.line, padding: 20, gap: 12 },
    cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardTitle: { fontSize: 17, fontWeight: '700', color: WEB.ink },
    pill: { fontSize: 11, fontWeight: '600', color: WEB.muted, backgroundColor: WEB.bg, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' },
    link: { fontSize: 13, fontWeight: '600', color: WEB.green },
    bigValue: { fontSize: 28, fontWeight: '700' },
    change: { fontSize: 12 },
    chart: { height: 200, marginTop: 8 },
    axis: { flexDirection: 'row', justifyContent: 'space-between' },
    axisLabel: { fontSize: 10, color: WEB.muted, flex: 1, textAlign: 'center' },
    empty: { fontSize: 14, color: WEB.muted },
    row: { gap: 6 },
    rowTop: { flexDirection: 'row', justifyContent: 'space-between' },
    rowName: { fontSize: 14, fontWeight: '600', color: WEB.ink },
    rowMeta: { fontSize: 12, color: WEB.muted },
    track: { height: 8, borderRadius: 4, backgroundColor: WEB.soft, overflow: 'hidden' },
    fill: { height: 8, borderRadius: 4 },
    hint: { fontSize: 12, color: WEB.muted },
    weekRow: { flexDirection: 'row' },
    weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: WEB.muted, paddingVertical: 4 },
    dayCell: { flex: 1, aspectRatio: 1.25, padding: 2 },
    dayBox: { borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
    dayText: { fontSize: 12, fontWeight: '600' },
    legend: { flexDirection: 'row', gap: 14 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
  }),
);
