import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useLedger } from '@/data/transactions';
import { budgetAlert, budgetDetail } from '@/domain/budgetDetail';
import { wholeRupees } from '@/domain/money';
import { usePremium } from '@/premium/usePremium';
import { goBack } from '@/ui/nav';
import { ScreenScroll } from '@/ui/ScreenScroll';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';

/**
 * The old app's budget alert page: what happened, what it means for the month
 * and what to do, all worked out from the user's own payments.
 */
export default function BudgetAlertScreen() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { budgets, spend } = useLedger();
  const premium = usePremium() === true;
  const now = useMemo(() => new Date(), []);
  const budget = budgets.find((b) => b.id === id);
  const alert = budget ? budgetAlert(budgetDetail(budget, spend, now), wholeRupees) : null;

  return (
    <ScreenScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.textDark} />
        </Pressable>
        <Text style={styles.heading}>Budget Alert</Text>
      </View>

      {alert ? (
        <>
          <View style={styles.hero}>
            <Ionicons name="alert-circle" size={28} color={colors.expense} />
            <Text style={styles.title}>{alert.title}</Text>
          </View>
          <Section label="EVIDENCE" text={alert.evidence} styles={styles} />
          <Section label="IMPACT" text={alert.impact} styles={styles} />
          <Section label="RECOMMENDATION" text={alert.recommendation} styles={styles} />
          <Pressable
            accessibilityRole="button"
            // FIN AI answers are part of Premium.
            onPress={() => (premium ? router.push({ pathname: '/ai-chat', params: { q: alert.question } }) : router.push('/premium'))}
            style={styles.ask}
          >
            <Ionicons name={premium ? 'sparkles' : 'lock-closed'} size={18} color="#FFFFFF" />
            <Text style={styles.askText}>Ask Fin for a plan</Text>
          </Pressable>
        </>
      ) : (
        <Text style={styles.fine}>{budget ? `${budget.categoryName} is on track.` : 'This budget was removed.'}</Text>
      )}
    </ScreenScroll>
  );
}

function Section({ label, text, styles }: { label: string; text: string; styles: ReturnType<typeof useStyles> }) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32 },
    header: { flexDirection: 'row', alignItems: 'center' },
    back: { width: 44, height: 44, marginLeft: -8, alignItems: 'center', justifyContent: 'center' },
    heading: { fontFamily: FONT.bold, fontSize: 20, color: colors.textDark },
    hero: { flexDirection: 'row', alignItems: 'center', marginTop: 8, padding: 16, borderRadius: 20, backgroundColor: colors.negativeSoft },
    title: { flex: 1, marginLeft: 12, fontFamily: FONT.bold, fontSize: 18, color: colors.textDark },
    card: {
      marginTop: 12,
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.chipBorder,
      backgroundColor: colors.surface,
    },
    label: { fontFamily: FONT.bold, fontSize: 11, letterSpacing: 0.6, color: colors.textLight },
    text: { marginTop: 6, fontFamily: FONT.medium, fontSize: 15, lineHeight: 22, color: colors.textDark },
    ask: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: 52,
      marginTop: 20,
      borderRadius: 14,
      backgroundColor: colors.accent,
    },
    askText: { marginLeft: 8, fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
    fine: { marginTop: 32, textAlign: 'center', fontFamily: FONT.medium, fontSize: 15, color: colors.textGray },
  }),
);
