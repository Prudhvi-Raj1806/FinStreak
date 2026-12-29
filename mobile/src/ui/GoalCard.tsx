import { StyleSheet, Text, View } from 'react-native';
import { groupIndian } from '@/domain/money';
import type { GoalProgress } from '@/domain/goals';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { PremiumAiCard } from '@/ui/PremiumAiCard';

/** The goal card from the Flutter Goals list: name and percentage, saved of target, the bar, and the five milestone badges. */
const BADGES = [
  { emoji: '🥉', label: 'Bronze', percent: 10 },
  { emoji: '🥈', label: 'Silver', percent: 20 },
  { emoji: '🥇', label: 'Gold', percent: 50 },
  { emoji: '💎', label: 'Diamond', percent: 90 },
  { emoji: '🏆', label: 'Trophy', percent: 100 },
];

/** Compact money as the Flutter card shows it: ₹1.2L, ₹5K, or ₹250. */
export function compactRupees(paise: number): string {
  const v = paise / 100;
  if (v >= 100000) return `₹${(v / 100000).toFixed(1)}L`;
  if (v >= 1000) return `₹${Math.round(v / 1000)}K`;
  return `₹${groupIndian(String(Math.round(v)))}`;
}

export function GoalCard({
  name,
  targetPaise,
  progress,
  premium = false,
  aiTip = null,
  aiTimeline = null,
}: {
  name: string;
  targetPaise: number;
  progress: GoalProgress;
  /** Premium users see the AI tips, when the goal has them. */
  premium?: boolean;
  aiTip?: string | null;
  aiTimeline?: string | null;
}) {
  const styles = useStyles();
  const pct = progress.percentage;
  return (
    <View style={styles.card}>
      <View style={styles.titleRow}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.percent}>{`${pct.toFixed(1)}%`}</Text>
      </View>
      <View style={styles.amountRow}>
        <Text style={styles.amount}>{compactRupees(progress.savedPaise)}</Text>
        <Text style={styles.of}> saved of </Text>
        <Text style={styles.amount}>{compactRupees(targetPaise)}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>
      <Text style={styles.remaining}>{`${compactRupees(progress.remainingPaise)} remaining`}</Text>
      <View style={styles.badges}>
        {BADGES.map((b) => {
          const reached = pct >= b.percent;
          return (
            <View key={b.label} style={styles.badge}>
              <View style={[styles.badgeCircle, reached && styles.badgeCircleOn]}>
                <Text style={reached ? styles.badgeEmoji : styles.badgePercent}>{reached ? b.emoji : `${b.percent}%`}</Text>
              </View>
              <Text style={[styles.badgeLabel, reached && styles.badgeLabelOn]}>{b.label}</Text>
            </View>
          );
        })}
      </View>
      {premium && aiTip ? <PremiumAiCard icon="bulb-outline" text={aiTip} /> : null}
      {premium && aiTimeline ? <PremiumAiCard icon="sparkles-outline" text={aiTimeline} /> : null}
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    card: {
      marginBottom: 14,
      padding: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
      shadowColor: '#000000',
      shadowOpacity: 0.05,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
    titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    name: { flex: 1, marginRight: 8, fontFamily: FONT.bold, fontSize: 16, color: colors.textDark },
    percent: { fontFamily: FONT.bold, fontSize: 14, color: colors.primary },
    amountRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 6 },
    amount: { fontFamily: FONT.bold, fontSize: 13, color: colors.textDark },
    of: { fontFamily: FONT.semibold, fontSize: 12, color: colors.textGray },
    track: { marginTop: 10, height: 8, borderRadius: 4, backgroundColor: colors.track, overflow: 'hidden' },
    fill: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
    remaining: { marginTop: 6, fontFamily: FONT.semibold, fontSize: 11, color: colors.textLight },
    badges: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 14 },
    badge: { alignItems: 'center' },
    badgeCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      borderWidth: 1.5,
      borderColor: '#D1D5DB',
      backgroundColor: colors.track,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeCircleOn: { borderColor: colors.primary, backgroundColor: '#F0FDF4' },
    badgeEmoji: { fontSize: 20 },
    badgePercent: { fontFamily: FONT.bold, fontSize: 9, color: colors.textLight },
    badgeLabel: { marginTop: 4, fontFamily: FONT.bold, fontSize: 9, color: colors.textLight },
    badgeLabelOn: { color: colors.primary },
  }),
);
