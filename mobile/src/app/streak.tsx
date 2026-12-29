import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useStreak, useStreakTarget } from '@/data/streak';
import { effectiveStreak, formatDay, hasReconciledToday, STREAK_TARGETS } from '@/domain/streak';
import { colors, makeStyles } from '@/ui/theme';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';
import { PickerSheet } from '@/ui/PickerSheet';

/**
 * The Flutter app's Your Streak screen: the day count out of the chosen target, the progress
 * bar, the reward promise, the heatmap of reconciled days, the current, longest
 * and total stats, the reward milestones, and the reconcile button.
 */
const GREEN = '#2E7D32';
const DARK = '#0A3D2E';
const WEEKS = 12;
const LEVELS = ['#2E7D32', '#1A7A50', '#4CAF85', '#9FE1CB'];

const MILESTONES = [
  { days: 50, title: '50 Days', sub: 'Exclusive Badge', emoji: '🎖️', color: '#CD7F32' },
  { days: 100, title: '100 Days', sub: 'Cashback Reward', emoji: '💰', color: '#22C55E' },
  { days: 250, title: '250 Days', sub: 'Free Premium\n+ Tax Returns', emoji: '⭐', color: '#D4AF37' },
];

/** The heatmap: one column per week, Monday at the top, ending in the current week. */
function heatCells(history: readonly string[], now: Date): { key: string; color: string; today: boolean; future: boolean }[][] {
  const logged = new Set(history);
  const todayKey = formatDay(now);
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const mondayOffset = (startOfWeek.getDay() + 6) % 7;
  const firstMonday = new Date(startOfWeek.getFullYear(), startOfWeek.getMonth(), startOfWeek.getDate() - mondayOffset - (WEEKS - 1) * 7);
  const weeks: { key: string; color: string; today: boolean; future: boolean }[][] = [];
  for (let w = 0; w < WEEKS; w++) {
    const column = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(firstMonday.getFullYear(), firstMonday.getMonth(), firstMonday.getDate() + w * 7 + d);
      const key = formatDay(date);
      const future = date > startOfWeek;
      const ageDays = Math.round((startOfWeek.getTime() - date.getTime()) / 86400000);
      let color = colors.track;
      if (logged.has(key) && !future) {
        color = ageDays < 7 ? LEVELS[0] : ageDays < 21 ? LEVELS[1] : ageDays < 42 ? LEVELS[2] : LEVELS[3];
      }
      column.push({ key, color, today: key === todayKey, future });
    }
    weeks.push(column);
  }
  return weeks;
}

export default function StreakScreen() {
  const styles = useStyles();
  const { streak } = useStreak();
  const { target, setTarget } = useStreakTarget();
  const [choosing, setChoosing] = useState(false);
  const now = useMemo(() => new Date(), []);
  const days = effectiveStreak(streak, now);
  const done = hasReconciledToday(streak, now);
  const percent = Math.min(100, Math.floor((streak.totalDays / target) * 100));
  const weeks = useMemo(() => heatCells(streak.history, now), [streak.history, now]);
  const remaining = Math.max(target - streak.totalDays, 0);

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: 8 }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.textDark} />
        </Pressable>
        <Text style={styles.title}>Your Streak</Text>
        <Text style={styles.flame}>🔥</Text>
      </View>

      <Pressable
        accessibilityRole="button"
        disabled={done}
        onPress={() => router.push('/reconcile')}
        style={[styles.reconcile, done && styles.reconcileDone]}
      >
        <Ionicons name={done ? 'checkmark-circle' : 'locate-outline'} size={20} color={done ? GREEN : '#FFFFFF'} />
        <Text style={[styles.reconcileText, done && styles.reconcileTextDone]}>
          {done ? 'Reconciled Today!' : "Reconcile Today's Accounts"}
        </Text>
      </Pressable>

      <View style={styles.hero}>
        <View>
          <View style={styles.heroNumberRow}>
            <Text style={styles.heroNumber}>{String(streak.totalDays)}</Text>
            <Text style={styles.heroOf}>{` /${target} Days`}</Text>
          </View>
          <Text style={styles.heroLabel}>Daily Streak</Text>
        </View>
        <Text style={styles.heroFlame}>🔥</Text>
      </View>

      <View style={styles.progress}>
        <View style={[styles.progressFill, { width: `${Math.min(Math.max(percent, 4), 100)}%` }]}>
          <Text style={styles.progressText}>{`${percent}%`}</Text>
        </View>
      </View>
      <Text style={styles.toGo}>
        {remaining === 0 ? 'Target reached!' : `${remaining} ${remaining === 1 ? 'day' : 'days'} to go!`}
      </Text>
      <Pressable accessibilityRole="button" onPress={() => setChoosing(true)} hitSlop={8} style={styles.target}>
        <Text style={styles.targetText}>{`Target ${target} days`}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.primary} />
      </Pressable>
      <Text style={styles.promise}>{'Reconcile 250 days this year and get FREE:\nNext Year Premium + Tax Returns Filing!'}</Text>

      <View style={styles.card}>
        <View style={styles.heatWrap}>
          {weeks.map((column, w) => (
            <View key={`week-${w}`} style={styles.heatColumn}>
              {column.map((cell) => (
                <View
                  key={cell.key}
                  style={[
                    styles.heatCell,
                    { backgroundColor: cell.color },
                    cell.today && styles.heatToday,
                  ]}
                />
              ))}
            </View>
          ))}
        </View>
        <View style={styles.legend}>
          <Text style={styles.legendText}>Less  </Text>
          {LEVELS.slice().reverse().map((c) => (
            <View key={c} style={[styles.legendCell, { backgroundColor: c }]} />
          ))}
          <Text style={styles.legendText}>  More</Text>
        </View>

        <View style={styles.stats}>
          <Stat emoji="🔥" label="Current" value={`${days} days`} styles={styles} />
          <View style={styles.statDivider} />
          <Stat emoji="🏆" label="Longest" value={`${streak.longestStreak} days`} styles={styles} />
          <View style={styles.statDivider} />
          <Stat emoji="📅" label="Total" value={`${streak.totalDays} days`} styles={styles} />
        </View>
      </View>

      <Text style={styles.milestonesTitle}>Reward Milestones</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.milestones}>
        {MILESTONES.map((m) => {
          const reached = streak.totalDays >= m.days;
          return (
            <View key={m.days} style={[styles.milestone, reached && { borderColor: m.color, borderWidth: 2 }]}>
              <Text style={[styles.milestoneTitle, { color: reached ? m.color : '#374151' }]}>{m.title}</Text>
              <Text style={styles.milestoneSub}>{m.sub}</Text>
              <Text style={styles.milestoneEmoji}>{m.emoji}</Text>
              {reached ? (
                <View style={styles.achieved}>
                  <Text style={styles.achievedText}>Achieved!</Text>
                </View>
              ) : (
                <Text style={styles.milestoneLeft}>{`${Math.max(m.days - streak.totalDays, 0)} days left`}</Text>
              )}
            </View>
          );
        })}
      </ScrollView>

      {choosing ? (
        <PickerSheet
          title="Choose the streak target you want to reach."
          options={STREAK_TARGETS.map((t) => ({ key: String(t), label: `${t} days` }))}
          selectedKey={String(target)}
          onSelect={(key) => setTarget(Number(key))}
          onClose={() => setChoosing(false)}
        />
      ) : null}
    </ScreenScroll>
  );
}

function Stat({ emoji, label, value, styles }: { emoji: string; label: string; value: string; styles: Styles }) {
  return (
    <View style={styles.stat}>
      <View style={styles.statTop}>
        <Text style={styles.statEmoji}>{emoji}</Text>
        <Text style={styles.statValue}>{value}</Text>
      </View>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: 16, paddingBottom: 32 },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    target: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 4, minHeight: 36, marginTop: 4 },
    targetText: { fontFamily: FONT.bold, fontSize: 13, color: colors.primary },
    back: { padding: 4, marginRight: 4 },
    title: { fontFamily: FONT.bold, fontSize: 20, color: GREEN },
    flame: { marginLeft: 6, fontSize: 20 },
    reconcile: {
      height: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: DARK,
    },
    reconcileDone: { backgroundColor: '#D1FADF' },
    reconcileText: { marginLeft: 8, fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
    reconcileTextDone: { color: GREEN },
    hero: {
      marginTop: 14,
      padding: 20,
      borderRadius: 18,
      backgroundColor: GREEN,
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
    },
    heroNumberRow: { flexDirection: 'row', alignItems: 'baseline' },
    heroNumber: { fontFamily: FONT.bold, fontSize: 64, lineHeight: 66, color: '#FFFFFF' },
    heroOf: { marginLeft: 6, fontFamily: FONT.medium, fontSize: 18, color: 'rgba(255,255,255,0.7)' },
    heroLabel: { marginTop: 4, fontFamily: FONT.regular, fontSize: 14, color: 'rgba(255,255,255,0.7)' },
    heroFlame: { fontSize: 52 },
    progress: { marginTop: 14, height: 28, borderRadius: 14, backgroundColor: colors.chipBorder, overflow: 'hidden' },
    progressFill: { height: 28, minWidth: 40, borderRadius: 14, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    progressText: { fontFamily: FONT.bold, fontSize: 12, color: '#FFFFFF' },
    toGo: { marginTop: 6, textAlign: 'center', fontFamily: FONT.bold, fontSize: 13, color: GREEN },
    promise: { marginTop: 14, textAlign: 'center', fontFamily: FONT.regular, fontSize: 14, lineHeight: 21, color: colors.chipText },
    card: {
      marginTop: 16,
      padding: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    heatWrap: { flexDirection: 'row', justifyContent: 'space-between' },
    heatColumn: { gap: 3 },
    heatCell: { width: 14, height: 14, borderRadius: 3 },
    heatToday: { borderWidth: 1.5, borderColor: GREEN },
    legend: { marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
    legendText: { fontFamily: FONT.regular, fontSize: 10, color: colors.textLight },
    legendCell: { width: 12, height: 12, borderRadius: 3, marginHorizontal: 2 },
    stats: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.chipBorder, flexDirection: 'row', alignItems: 'center' },
    stat: { flex: 1, alignItems: 'center' },
    statTop: { flexDirection: 'row', alignItems: 'center' },
    statEmoji: { fontSize: 13, marginRight: 4 },
    statValue: { fontFamily: FONT.bold, fontSize: 13, color: colors.textDark },
    statLabel: { marginTop: 2, fontFamily: FONT.regular, fontSize: 10, color: colors.textLight },
    statDivider: { width: 1, height: 28, backgroundColor: colors.chipBorder },
    milestonesTitle: { marginTop: 20, marginBottom: 10, fontFamily: FONT.bold, fontSize: 16, color: colors.textDark },
    milestones: { gap: 12 },
    milestone: {
      width: 148,
      padding: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
      alignItems: 'center',
    },
    milestoneTitle: { fontFamily: FONT.bold, fontSize: 13 },
    milestoneSub: { marginTop: 2, fontFamily: FONT.regular, fontSize: 11, lineHeight: 15, color: colors.textLight, textAlign: 'center' },
    milestoneEmoji: { marginTop: 10, fontSize: 40 },
    achieved: { marginTop: 8, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: '#D1FADF' },
    achievedText: { fontFamily: FONT.bold, fontSize: 9, color: GREEN },
    milestoneLeft: { marginTop: 8, fontFamily: FONT.regular, fontSize: 10, color: '#D1D5DB' },
  }),
);

type Styles = ReturnType<typeof useStyles>;
