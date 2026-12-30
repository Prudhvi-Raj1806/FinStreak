import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useLedger } from '@/data/transactions';
import { useStreak } from '@/data/streak';
import { useSession } from '@/auth/session';
import { usePremium } from '@/premium/usePremium';
import { useStreakRecoveryPrompt } from '@/data/streakRecovery';
import { useDailyReminder } from '@/reminders/useDailyReminder';
import { useBillReminders } from '@/reminders/useBillReminders';
import { budgetsForMonth } from '@/domain/budgets';
import { BudgetsPreview } from '@/ui/BudgetsPreview';
import { NotificationsSheet } from '@/ui/NotificationsSheet';
import { ScoreExplainerSheet } from '@/ui/ScoreExplainerSheet';
import { useLessonResults } from '@/data/lessonStore';
import { accountsState, type AccountType } from '@/domain/accounts';
import { computeFinScore } from '@/domain/finscore';
import { formatDay, monthConsistency } from '@/domain/streak';
import { statusOf } from '@/domain/recurring';
import { formatRupees } from '@/domain/money';
import { signedPaise, type Txn } from '@/domain/activity';
import { forecastMonth } from '@/domain/insights';
import { formatTxDate } from '@/ui/MerchantRow';
import { colors, makeStyles } from '@/ui/theme';
import { AvatarFace } from '@/ui/AvatarFace';
import { FONT } from '@/ui/fonts';
import { AddFab } from '@/ui/AddFab';

/**
 * The Flutter app's Home on phones and narrow browsers, section for section:
 * app bar, FinScore ring, account cards, liquid net worth, R-Streak calendar,
 * and the add button. The greens for the header buttons and the add button
 * stay fixed, as they are in the Flutter app.
 */
const GREEN = '#2E7D32';
/** The bottom bar's height, which the add button sits above. */
const ADD_BUTTON = 56;

const MONTHS_FULL = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
];
const MONTH_ABBR = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
/** The months labelled under the net-worth chart: every other month, then the current one. */
const CHART_MONTHS = [0, 2, 4, 6, 8, 10, 11];

function scoreLabel(score: number): string {
  if (score >= 80) return 'Excellent';
  if (score >= 60) return 'Good';
  if (score >= 40) return 'Fair';
  return 'Needs work';
}

/** Liquid net worth for each of the last 12 months (paise), ending at today's real value. */
function netWorthTrend(txns: readonly Txn[], currentPaise: number, now: Date): number[] {
  const points: number[] = [];
  for (let m = 11; m >= 0; m--) {
    const end = new Date(now.getFullYear(), now.getMonth() - m + 1, 1);
    let v = 0;
    for (const t of txns) {
      if (t.occurredOn < end) v += signedPaise(t);
    }
    points.push(v);
  }
  const offset = currentPaise - (points[points.length - 1] ?? 0);
  return points.map((p) => p + offset);
}

/** A smooth curve through the points (Catmull-Rom, as the chart's curved line). */
function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length < 2) return '';
  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`;
  }
  return d;
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    scroll: { paddingBottom: 16 + ADD_BUTTON + 16 },

    appBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 10,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.mintBorder,
    },
    greeting: { flexDirection: 'row', alignItems: 'center' },
    avatar: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.income,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 9,
    },
    avatarText: { fontFamily: FONT.bold, fontSize: 13, color: '#FFFFFF' },
    welcome: { fontFamily: FONT.regular, fontSize: 11, color: colors.muted },
    nameRow: { flexDirection: 'row', alignItems: 'center' },
    name: { fontFamily: FONT.bold, fontSize: 16, color: colors.textDark },
    headerButtons: { flexDirection: 'row', alignItems: 'center' },
    headerButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: GREEN,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bellDot: {
      position: 'absolute',
      top: 5,
      right: 6,
      width: 7,
      height: 7,
      borderRadius: 3.5,
      backgroundColor: '#EF5350',
      borderWidth: 1.5,
      borderColor: GREEN,
    },

    scoreSection: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 14,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.mintBorder,
    },
    scoreHeader: { flexDirection: 'row', alignItems: 'center' },
    dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: colors.income, marginRight: 5 },
    scoreHeaderText: { fontFamily: FONT.bold, fontSize: 10, letterSpacing: 1.2, color: colors.income },
    ringWrap: { width: 110, height: 110, marginTop: 10, alignItems: 'center', justifyContent: 'center' },
    ringCentre: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
    ringScore: { fontFamily: FONT.bold, fontSize: 28, color: colors.headline },
    ringLabel: { fontFamily: FONT.semibold, fontSize: 11, color: colors.income },
    topPill: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 10,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 20,
      backgroundColor: colors.mintFill,
    },
    topPillText: { fontFamily: FONT.regular, fontSize: 11, color: colors.primary },

    accounts: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4, gap: 8 },
    accountCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.mintBorder,
      paddingHorizontal: 13,
      paddingVertical: 12,
    },
    accountIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },
    accountBody: { flex: 1 },
    accountTag: { fontFamily: FONT.bold, fontSize: 9, letterSpacing: 0.8, color: colors.muted },
    accountSub: { fontFamily: FONT.regular, fontSize: 10, color: colors.textLight },
    accountAmount: { fontFamily: FONT.bold, fontSize: 14, letterSpacing: -0.4, marginTop: 1 },
    accountStatus: { fontFamily: FONT.semibold, fontSize: 9, marginTop: 1 },
    accountSide: { alignItems: 'flex-end' },
    balanceLabel: { fontFamily: FONT.semibold, fontSize: 9, letterSpacing: 0.5, color: colors.faint },
    balanceAmount: { fontFamily: FONT.bold, fontSize: 12, marginTop: 1 },
    balanceCount: { fontFamily: FONT.regular, fontSize: 9, color: colors.faint, marginTop: 2 },
    chevron: { fontSize: 18, color: colors.faint, marginLeft: 6 },

    netCard: {
      marginTop: 4,
      marginBottom: 8,
      marginHorizontal: 12,
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.mintBorder,
      padding: 14,
    },
    netHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    netLabelRow: { flexDirection: 'row', alignItems: 'center' },
    netLabel: { fontFamily: FONT.bold, fontSize: 10, letterSpacing: 0.8, color: colors.muted },
    infoCircle: {
      width: 13,
      height: 13,
      borderRadius: 6.5,
      borderWidth: 1,
      borderColor: colors.faint,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 5,
    },
    infoText: { fontFamily: FONT.bold, fontSize: 8, color: colors.textLight },
    rangeChip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      backgroundColor: colors.mintFill,
    },
    rangeText: { fontFamily: FONT.semibold, fontSize: 10, color: colors.primary, marginRight: 3 },
    netValue: { fontFamily: FONT.bold, fontSize: 22, letterSpacing: -0.8, marginTop: 8 },
    netChange: { fontFamily: FONT.medium, fontSize: 11, marginTop: 2 },
    chart: { marginTop: 10, height: 60 },
    monthRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 },
    monthLabel: { fontFamily: FONT.medium, fontSize: 9, color: colors.faint },
    homeCard: { marginHorizontal: 12, marginTop: 12, padding: 16, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.mintBorder },
    homeCardLabel: { fontFamily: FONT.bold, fontSize: 12, color: colors.textGray },
    homeCardValue: { marginTop: 4, fontFamily: FONT.bold, fontSize: 20, color: colors.textDark },
    homeCardSub: { marginTop: 4, fontFamily: FONT.regular, fontSize: 12, color: colors.textGray },
    recentRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
    recentBody: { flex: 1, marginRight: 12 },
    recentName: { fontFamily: FONT.semibold, fontSize: 14, color: colors.textDark },
    recentAmount: { fontFamily: FONT.bold, fontSize: 14 },
    detailsButton: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      marginTop: 10,
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 9,
      backgroundColor: colors.mintFill,
    },
    detailsText: { fontFamily: FONT.semibold, fontSize: 11, color: colors.primary, marginRight: 4 },

    streakCard: {
      marginHorizontal: 12,
      marginBottom: 10,
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.mintBorder,
      padding: 13,
    },
    streakHeader: { flexDirection: 'row', alignItems: 'center' },
    streakIcon: {
      width: 26,
      height: 26,
      borderRadius: 7,
      backgroundColor: colors.mintFill,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 7,
    },
    streakTitle: { fontFamily: FONT.bold, fontSize: 11, letterSpacing: 1, color: colors.headline },
    streakBody: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 10 },
    streakLeft: { width: 92 },
    streakLabel: { fontFamily: FONT.semibold, fontSize: 9, letterSpacing: 0.5, color: colors.faint },
    streakPercent: { fontFamily: FONT.bold, fontSize: 28, letterSpacing: -1, color: colors.income, marginTop: 2 },
    streakCopy: { fontFamily: FONT.regular, fontSize: 10, lineHeight: 14, color: colors.textLight, marginTop: 4 },
    legendRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
    legendDot: { width: 7, height: 7, borderRadius: 3.5, marginRight: 5 },
    legendText: { fontFamily: FONT.regular, fontSize: 10, color: colors.muted },
    calendar: { flex: 1, marginLeft: 10, alignItems: 'center' },
    monthTitle: { fontFamily: FONT.bold, fontSize: 10, color: colors.headline },
    weekRow: { flexDirection: 'row', justifyContent: 'space-around', width: '100%', marginTop: 6 },
    weekLabel: { fontFamily: FONT.bold, fontSize: 8, color: colors.faint },
    grid: { flexDirection: 'row', flexWrap: 'wrap', width: '100%', marginTop: 4 },
    cellWrap: { width: '14.2857%', aspectRatio: 1, padding: 1 },
    cell: { flex: 1, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
    cellToday: { borderWidth: 1.5, borderColor: colors.income },
    cellText: { fontFamily: FONT.bold, fontSize: 11 },

    addButton: {
      position: 'absolute',
      right: 16,
      bottom: 16,
      width: ADD_BUTTON,
      height: ADD_BUTTON,
      borderRadius: ADD_BUTTON / 2,
      backgroundColor: GREEN,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000000',
      shadowOpacity: 0.2,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
      elevation: 4,
    },
  }),
);

type Styles = ReturnType<typeof useStyles>;

/** The FinScore ring: a green arc on a pale track, starting at the top. */
function ScoreRing({ score }: { score: number }) {
  const size = 110;
  const radius = size / 2 - 6;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(Math.max(score / 100, 0), 1);
  return (
    // One point of room all round, so the screen's rounding does not shave the ring's edge.
    <Svg width={size + 2} height={size + 2} viewBox={`-1 -1 ${size + 2} ${size + 2}`} style={{ margin: -1 }}>
      <Circle cx={size / 2} cy={size / 2} r={radius} stroke={colors.track} strokeWidth={12} fill="none" />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke={colors.income}
        strokeWidth={12}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${circumference * progress} ${circumference}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  );
}

function AccountCard({
  styles,
  tag,
  sub,
  paise,
  count,
  icon,
  positive,
}: {
  styles: Styles;
  tag: string;
  sub: string;
  paise: number;
  count: number;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  positive: boolean;
}) {
  const amount = `${positive ? '' : '−'}${formatRupees(Math.abs(paise))}`;
  const tone = positive ? colors.primary : colors.expense;
  return (
    <View style={styles.accountCard}>
      <View style={[styles.accountIcon, { backgroundColor: positive ? colors.mintFill : colors.negativeSoft }]}>
        <Ionicons name={icon} size={18} color={tone} />
      </View>
      <View style={styles.accountBody}>
        <Text style={styles.accountTag}>{tag}</Text>
        <Text style={styles.accountSub}>{sub}</Text>
        <Text style={[styles.accountAmount, { color: tone }]}>{amount}</Text>
        <Text style={[styles.accountStatus, { color: positive ? colors.income : colors.expense }]}>
          {positive ? '+ Positive Balance' : '+ Negative Balance'}
        </Text>
      </View>
      <View style={styles.accountSide}>
        <Text style={styles.balanceLabel}>BALANCE</Text>
        <Text style={[styles.balanceAmount, { color: tone }]}>{amount}</Text>
        <Text style={styles.balanceCount}>{`${count} account${count === 1 ? '' : 's'}`}</Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </View>
  );
}

function NetWorthChart({ trend, width, height }: { trend: number[]; width: number; height: number }) {
  if (trend.length < 2 || width <= 0) return null;
  const min = Math.min(...trend);
  const max = Math.max(...trend);
  const span = max - min || 1;
  const points = trend.map((v, i) => ({
    x: (i / (trend.length - 1)) * width,
    y: height - 4 - ((v - min) / span) * (height - 8),
  }));
  const line = smoothPath(points);
  const area = `${line} L${width},${height} L0,${height} Z`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="netWorthFill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.income} stopOpacity="0.2" />
          <Stop offset="1" stopColor={colors.income} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Path d={area} fill="url(#netWorthFill)" />
      <Path d={line} stroke={colors.income} strokeWidth={2} fill="none" />
    </Svg>
  );
}

function StreakCalendar({ styles, now, history }: { styles: Styles; now: Date; history: string[] }) {
  const logged = new Set(history);
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leading = (new Date(year, month, 1).getDay() + 6) % 7; // Monday first
  const startOfToday = new Date(year, month, now.getDate());

  const cells: (number | null)[] = [];
  for (let i = 0; i < leading; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <View style={styles.grid}>
      {cells.map((day, i) => {
        if (day === null) return <View key={`blank-${i}`} style={styles.cellWrap} />;
        const date = new Date(year, month, day);
        const isToday = day === now.getDate();
        const isLogged = logged.has(formatDay(date));
        const isMissed = !isToday && !isLogged && date < startOfToday;
        let background = 'transparent';
        let textColor: string = colors.textLight;
        if (isToday) textColor = colors.primary;
        else if (isLogged) {
          background = colors.mintFill;
          textColor = colors.primary;
        } else if (isMissed) {
          background = colors.negativeSoft;
          textColor = colors.expense;
        }
        return (
          <View key={`day-${day}`} style={styles.cellWrap}>
            <View style={[styles.cell, { backgroundColor: background }, isToday && styles.cellToday]}>
              <Text style={[styles.cellText, { color: textColor }]}>{day}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function PhoneHome() {
  const styles = useStyles();
  useStreakRecoveryPrompt(usePremium());
  useDailyReminder();
  useBillReminders();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ledger = useLedger();
  const { streak } = useStreak();
  const session = useSession();
  const now = useMemo(() => new Date(), []);

  const name = (session.displayName ?? '').trim().split(/\s+/)[0] ?? '';
  const display = name.length === 0 || name === 'there' ? 'FinStreak User' : name;
  const initial = display[0].toUpperCase();

  const dueBills = ledger.bills.filter((bill) => {
    const status = statusOf(bill, now);
    return status === 'overdue' || status === 'dueSoon';
  });
  const billsDue = dueBills.length;
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [scoreOpen, setScoreOpen] = useState(false);
  const budgetState = useMemo(
    () => budgetsForMonth(ledger.budgets, ledger.spend, now.getFullYear(), now.getMonth() + 1),
    [ledger.budgets, ledger.spend, now],
  );

  const lessons = useLessonResults(ledger.uid);
  const finScore = useMemo(
    () =>
      computeFinScore({
        now,
        txns: ledger.spend,
        accounts: ledger.accounts,
        budgets: ledger.budgets,
        goals: ledger.goals,
        contributions: ledger.contributions,
        loans: ledger.loans,
        streak,
        learning: Object.values(lessons),
      }).score,
    [now, ledger, streak, lessons],
  );
  const topPercent = Math.min(Math.max(100 - finScore, 1), 99);

  const acc = useMemo(() => accountsState(ledger.accounts, ledger.txns), [ledger.accounts, ledger.txns]);
  const forecast = useMemo(() => forecastMonth(ledger.spend, now), [ledger.spend, now]);
  const recent = useMemo(
    () => [...ledger.txns].filter((t) => t.type !== 'transfer_in').sort((a, b) => b.occurredOn.getTime() - a.occurredOn.getTime()).slice(0, 3),
    [ledger.txns],
  );
  const trend = useMemo(
    () => netWorthTrend(ledger.txns, acc.totalPaise, now),
    [ledger.txns, acc.totalPaise, now],
  );
  const change = trend.length >= 2 ? trend[trend.length - 1] - trend[trend.length - 2] : 0;
  const previous = trend.length >= 2 ? Math.abs(trend[trend.length - 2]) : 0;
  const changePercent = previous > 0 ? (change / previous) * 100 : 0;
  const up = change >= 0;
  const netWorth = acc.totalPaise;

  const chartMonthLabels = CHART_MONTHS.map(
    (i) => MONTH_ABBR[new Date(now.getFullYear(), now.getMonth() - 11 + i, 1).getMonth()],
  );
  const consistency = monthConsistency(streak, now);

  const accountGroups: { type: AccountType; tag: string; sub: string; icon: React.ComponentProps<typeof Ionicons>['name']; liability: boolean }[] = [
    { type: 'bank', tag: 'BANK ACCOUNTS', sub: 'Total Balance', icon: 'business-outline', liability: false },
    { type: 'cash', tag: 'CASH', sub: 'Total Balance', icon: 'cash-outline', liability: false },
    { type: 'credit_card', tag: 'CREDIT CARDS', sub: 'Total Outstanding', icon: 'card-outline', liability: true },
  ];
  const groupCards = accountGroups.flatMap((group) => {
    const members = acc.accounts.filter((a) => a.account.type === group.type);
    if (members.length === 0) return [];
    const paise = members.reduce((sum, a) => sum + a.currentPaise, 0);
    return [{ ...group, paise, count: members.length, positive: group.liability ? false : paise >= 0 }];
  });

  const chartWidth = Math.max(0, width - 24 - 28);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.appBar}>
          <Pressable onPress={() => router.push('/profile')} accessibilityRole="link" style={styles.greeting}>
            <View style={styles.avatar}>
              <AvatarFace photoURL={session.photoURL} initial={initial} size={34} textStyle={styles.avatarText} />
            </View>
            <View>
              <Text style={styles.welcome}>Welcome back</Text>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{display}</Text>
                <Ionicons name="chevron-down" size={16} color={colors.textDark} style={{ marginLeft: 3 }} />
              </View>
            </View>
          </Pressable>
          <View style={styles.headerButtons}>
            <Pressable
              onPress={() => setNotificationsOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={billsDue > 0 ? `Notifications, ${billsDue} bills due` : 'Notifications'}
              style={styles.headerButton}
            >
              <Ionicons name="notifications-outline" size={17} color="#FFFFFF" />
              {billsDue > 0 ? <View style={styles.bellDot} /> : null}
            </Pressable>
            <Pressable
              onPress={() => router.push('/settings')}
              accessibilityRole="link"
              accessibilityLabel="Settings"
              style={[styles.headerButton, { marginLeft: 2 }]}
            >
              <Ionicons name="settings-outline" size={17} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>

        <View style={styles.scoreSection}>
          <View style={styles.scoreHeader}>
            <View style={styles.dot} />
            <Text style={styles.scoreHeaderText}>FINSCO · FINANCIAL HEALTH SCORE</Text>
          </View>
          <Pressable
            onPress={() => setScoreOpen(true)}
            accessibilityRole="link"
            accessibilityLabel={`FINSCO ${finScore}, ${scoreLabel(finScore)}. See how it is made`}
            style={styles.ringWrap}
          >
            <ScoreRing score={finScore} />
            <View style={styles.ringCentre}>
              <Text style={styles.ringScore}>{finScore}</Text>
              <Text style={styles.ringLabel}>{scoreLabel(finScore)}</Text>
            </View>
          </Pressable>
          <View style={styles.topPill}>
            <View style={[styles.dot, { marginRight: 4 }]} />
            <Text style={styles.topPillText}>{`Top ${topPercent}% of users`}</Text>
          </View>
        </View>

        <View style={styles.accounts}>
          {groupCards.map((card) => (
            <AccountCard
              key={card.type}
              styles={styles}
              tag={card.tag}
              sub={card.sub}
              paise={card.paise}
              count={card.count}
              icon={card.icon}
              positive={card.positive}
            />
          ))}
        </View>

        <View style={styles.netCard}>
          <View style={styles.netHeader}>
            <View style={styles.netLabelRow}>
              <Text style={styles.netLabel}>LIQUID NET WORTH</Text>
              <View style={styles.infoCircle}>
                <Text style={styles.infoText}>i</Text>
              </View>
            </View>
            <View style={styles.rangeChip}>
              <Text style={styles.rangeText}>12 Months</Text>
              <Ionicons name="chevron-down" size={12} color={colors.primary} />
            </View>
          </View>
          <Text style={[styles.netValue, { color: netWorth < 0 ? colors.expense : colors.headline }]}>
            {`${netWorth < 0 ? '−' : ''}${formatRupees(Math.abs(netWorth))}`}
          </Text>
          <Text style={[styles.netChange, { color: up ? colors.income : colors.expense }]}>
            {`${up ? '↑' : '↓'} ${formatRupees(Math.abs(change))} (${Math.abs(changePercent).toFixed(2)}%) vs last month`}
          </Text>
          <View style={styles.chart}>
            <NetWorthChart trend={trend} width={chartWidth} height={60} />
          </View>
          <View style={styles.monthRow}>
            {chartMonthLabels.map((label, i) => (
              <Text key={`${label}-${i}`} style={styles.monthLabel}>
                {label}
              </Text>
            ))}
          </View>
          <Pressable onPress={() => router.push('/accounts')} accessibilityRole="link" style={styles.detailsButton}>
            <Text style={styles.detailsText}>View details</Text>
            <Text style={{ fontSize: 12, color: colors.primary }}>›</Text>
          </Pressable>
        </View>

        <View style={styles.homeCard}>
          <Text style={styles.homeCardLabel}>Month-end forecast</Text>
          <Text style={styles.homeCardValue}>{formatRupees(forecast.projectedPaise)}</Text>
          <Text style={styles.homeCardSub}>{`At current pace, month-end total: ${formatRupees(forecast.projectedPaise)}. You have spent ${formatRupees(forecast.spentSoFarPaise)} so far.`}</Text>
        </View>

        <ScoreExplainerSheet
          visible={scoreOpen}
          score={finScore}
          onClose={() => setScoreOpen(false)}
          onSeeBreakdown={() => {
            setScoreOpen(false);
            router.push('/finscore');
          }}
        />

        <NotificationsSheet visible={notificationsOpen} bills={dueBills} onClose={() => setNotificationsOpen(false)} />

        <BudgetsPreview
          summaries={budgetState.budgets.slice(0, 3)}
          onSeeAll={() => router.push('/budgets')}
          onOpen={(id) => router.push({ pathname: '/budget-category', params: { id } })}
        />

        <View style={styles.homeCard}>
          <Text style={styles.homeCardLabel}>Recent Activity</Text>
          {recent.length === 0 ? (
            <Text style={styles.homeCardSub}>No transactions yet.</Text>
          ) : (
            recent.map((t) => (
              <View key={t.id} style={styles.recentRow}>
                <View style={styles.recentBody}>
                  <Text style={styles.recentName} numberOfLines={1}>{t.payee || t.category}</Text>
                  <Text style={styles.homeCardSub}>{`${t.category} · ${formatTxDate(t.occurredOn)}`}</Text>
                </View>
                <Text style={[styles.recentAmount, { color: signedPaise(t) >= 0 ? colors.income : colors.expense }]}>
                  {formatRupees(Math.abs(signedPaise(t)), signedPaise(t) >= 0)}
                </Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.streakCard}>
          <View style={styles.streakHeader}>
            <View style={styles.streakIcon}>
              <Ionicons name="calendar-outline" size={14} color={colors.primary} />
            </View>
            <Text style={styles.streakTitle}>R STREAK</Text>
          </View>
          <View style={styles.streakBody}>
            <View style={styles.streakLeft}>
              <Text style={styles.streakLabel}>FINANCIAL CONSISTENCY</Text>
              <Text style={styles.streakPercent}>{`${consistency}%`}</Text>
              <Text style={styles.streakCopy}>{'Keep showing up.\nConsistency builds wealth.'}</Text>
              <View style={[styles.legendRow, { marginTop: 7 }]}>
                <View style={[styles.legendDot, { backgroundColor: colors.income }]} />
                <Text style={styles.legendText}>Logged</Text>
              </View>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, { backgroundColor: colors.expense }]} />
                <Text style={styles.legendText}>Missed</Text>
              </View>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, { borderWidth: 1.5, borderColor: colors.faint, backgroundColor: 'transparent' }]} />
                <Text style={styles.legendText}>Today</Text>
              </View>
            </View>
            <View style={styles.calendar}>
              <Text style={styles.monthTitle}>{`${MONTHS_FULL[now.getMonth()]} ${now.getFullYear()}`}</Text>
              <View style={styles.weekRow}>
                {WEEKDAYS.map((d, i) => (
                  <Text key={`${d}-${i}`} style={styles.weekLabel}>
                    {d}
                  </Text>
                ))}
              </View>
              <StreakCalendar styles={styles} now={now} history={streak.history} />
            </View>
          </View>
        </View>
      </ScrollView>

      <AddFab />
    </View>
  );
}
