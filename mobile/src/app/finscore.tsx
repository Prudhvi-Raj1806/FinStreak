import { BackLabel } from '@/ui/BackLabel';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLedger } from '@/data/transactions';
import { useStreak } from '@/data/streak';
import { computeFinScore } from '@/domain/finscore';
import { goBack } from '@/ui/nav';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';

/** The FinScore breakdown: the total, then each part with its score and what to do next. */
export default function FinScoreScreen() {
  const styles = useStyles();
  const ledger = useLedger();
  const { streak } = useStreak();
  const now = useMemo(() => new Date(), []);
  const result = useMemo(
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
      }),
    [now, ledger.spend, ledger.accounts, ledger.budgets, ledger.goals, ledger.contributions, ledger.loans, streak],
  );

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable accessibilityRole="button" onPress={goBack}>
        <BackLabel />
      </Pressable>
      <Text style={styles.title}>FinScore</Text>

      <View style={styles.hero}>
        <Text style={styles.heroScore}>{result.score}</Text>
        <Text style={styles.heroLabel}>{result.label}</Text>
        <Text style={styles.heroMeta}>Top {result.topPercent}% of users</Text>
      </View>

      {result.components.map((c) => (
        <View key={c.category} style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.cardTitle}>{c.title}</Text>
            <Text style={[styles.cardScore, !c.applicable && styles.dim]}>
              {c.applicable ? `${Math.round(c.foundation + c.earnedPerformance)} / ${c.foundation + c.maxPerformance}` : 'Not yet'}
            </Text>
          </View>
          <Text style={styles.summary}>{c.summary}</Text>
          <Text style={styles.recommendation}>{c.recommendation}</Text>
        </View>
      ))}
    </ScreenScroll>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingTop: 8, paddingBottom: 32, gap: 12 },
    link: { fontSize: 15, fontWeight: '700', color: colors.primary },
    title: { fontSize: 22, fontWeight: '700', color: colors.textDark },
    hero: { backgroundColor: colors.surface, borderRadius: 16, padding: 20, alignItems: 'center', gap: 4 },
    heroScore: { fontSize: 44, fontWeight: '800', color: colors.primary },
    heroLabel: { fontSize: 16, fontWeight: '700', color: colors.textDark },
    heroMeta: { fontSize: 12, color: colors.textGray },
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 6 },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardTitle: { fontSize: 15, fontWeight: '700', color: colors.textDark },
    cardScore: { fontSize: 14, fontWeight: '700', color: colors.primary },
    dim: { color: colors.textLight },
    summary: { fontSize: 13, color: colors.textDark, lineHeight: 19 },
    recommendation: { fontSize: 12, color: colors.textGray, lineHeight: 18 },
  }),
);
