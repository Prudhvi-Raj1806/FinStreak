import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { formatRupees } from '@/domain/money';
import { colors, makeStyles } from '@/ui/theme';
import { FONT } from '@/ui/fonts';
import { goBack } from '@/ui/nav';

/** The Flutter app's Reconciliation Successful screen: the badge, expected, actual and difference, and the streak going up. */
const GREEN = '#2E7D32';
const SOFT = '#E6F4EC';

export default function ReconcileSuccessScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { expected, actual, previous, next } = useLocalSearchParams<{
    expected: string;
    actual: string;
    previous: string;
    next: string;
  }>();
  const expectedPaise = Number(expected ?? 0);
  const actualPaise = Number(actual ?? 0);
  const previousDays = Number(previous ?? 0);
  const nextDays = Number(next ?? previous ?? 0);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.textDark} />
        </Pressable>
        <Text style={styles.headerTitle}>Reconciliation Successful</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.ring}>
            <View style={styles.ringInner}>
              <Text style={styles.ringText}>R⚡</Text>
            </View>
          </View>
          <View style={styles.check}>
            <Ionicons name="checkmark" size={22} color="#FFFFFF" />
          </View>
        </View>

        <Text style={styles.great}>Great Job! 🎉</Text>
        <Text style={styles.lead}>{'You have successfully reconciled\nyour accounts for today.'}</Text>

        <View style={styles.card}>
          <Row label="Expected Balance" value={formatRupees(expectedPaise)} muted />
          <Row label="Actual Balance" value={formatRupees(actualPaise)} />
          <View style={styles.divider} />
          <Row label="Difference" value={formatRupees(Math.abs(actualPaise - expectedPaise))} bold />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>R-Streak Increased!</Text>
          <View style={styles.streakRow}>
            <StreakNumber days={previousDays} />
            <Ionicons name="arrow-forward" size={22} color="#9CA3AF" />
            <StreakNumber days={nextDays} highlight />
          </View>
          <Text style={styles.keep}>Keep your money streak alive! 🔥</Text>
        </View>

        <View style={[styles.card, styles.consistency]}>
          <View style={styles.trend}>
            <Ionicons name="trending-up" size={22} color={GREEN} />
          </View>
          <View style={styles.consistencyBody}>
            <Text style={styles.consistencyTitle}>Consistency is the key</Text>
            <Text style={styles.consistencyText}>Amazing! You are one step closer to financial freedom.</Text>
          </View>
        </View>

        <Pressable accessibilityRole="button" onPress={() => router.replace('/')} style={styles.primary}>
          <Text style={styles.primaryText}>Back to Home</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/(tabs)/activity')} style={styles.secondary}>
          <Text style={styles.secondaryText}>View Today&apos;s Summary</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function Row({ label, value, muted, bold }: { label: string; value: string; muted?: boolean; bold?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, bold && styles.rowLabelBold]}>{label}</Text>
      <Text style={[styles.rowValue, muted && styles.rowMuted, bold && styles.rowValueBold]}>{value}</Text>
    </View>
  );
}

function StreakNumber({ days, highlight }: { days: number; highlight?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.streakNumber, highlight && styles.streakNumberOn]}>
      <View style={styles.streakTop}>
        <Text style={styles.flame}>🔥</Text>
        <Text style={[styles.streakDays, highlight && { color: GREEN }]}>{String(days)}</Text>
      </View>
      <Text style={[styles.streakLabel, highlight && { color: GREEN }]}>Days</Text>
    </View>
  );
}

const useStyles = makeStyles(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12 },
    back: { padding: 4, marginRight: 4 },
    headerTitle: { fontFamily: FONT.bold, fontSize: 17, color: GREEN },
    content: { padding: 20, paddingBottom: 32, alignItems: 'stretch' },
    hero: { alignSelf: 'center', width: 150, height: 150, alignItems: 'center', justifyContent: 'center' },
    ring: {
      width: 150,
      height: 150,
      borderRadius: 75,
      backgroundColor: SOFT,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ringInner: {
      width: 110,
      height: 110,
      borderRadius: 55,
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
    },
    ringText: { fontFamily: FONT.bold, fontSize: 34, color: GREEN },
    check: {
      position: 'absolute',
      right: 6,
      bottom: 6,
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.income,
      borderWidth: 3,
      borderColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    great: { marginTop: 16, textAlign: 'center', fontFamily: FONT.bold, fontSize: 26, color: colors.textDark },
    lead: { marginTop: 8, marginBottom: 20, textAlign: 'center', fontFamily: FONT.regular, fontSize: 14, lineHeight: 21, color: colors.textGray },
    card: {
      marginBottom: 14,
      padding: 18,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.mintBorder,
      backgroundColor: colors.surface,
    },
    row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
    rowLabel: { fontFamily: FONT.medium, fontSize: 14, color: colors.chipText },
    rowLabelBold: { fontFamily: FONT.bold },
    rowValue: { fontFamily: FONT.bold, fontSize: 14, color: colors.textDark },
    rowMuted: { color: colors.textGray },
    rowValueBold: { fontFamily: FONT.bold, fontSize: 16, color: GREEN },
    divider: { height: 1, marginVertical: 8, backgroundColor: colors.track },
    cardTitle: { fontFamily: FONT.bold, fontSize: 15, color: colors.textDark },
    streakRow: { marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
    streakNumber: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 14 },
    streakNumberOn: { backgroundColor: SOFT },
    streakTop: { flexDirection: 'row', alignItems: 'center' },
    flame: { fontSize: 22, marginRight: 4 },
    streakDays: { fontFamily: FONT.bold, fontSize: 34, color: colors.textDark },
    streakLabel: { fontFamily: FONT.semibold, fontSize: 12, color: colors.textGray },
    keep: { marginTop: 12, textAlign: 'center', fontFamily: FONT.medium, fontSize: 13, color: colors.textGray },
    consistency: { flexDirection: 'row', alignItems: 'center', backgroundColor: SOFT, borderColor: SOFT },
    trend: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
    },
    consistencyBody: { flex: 1, marginLeft: 14 },
    consistencyTitle: { fontFamily: FONT.bold, fontSize: 14, color: '#111827' },
    consistencyText: { marginTop: 2, fontFamily: FONT.regular, fontSize: 12, lineHeight: 17, color: '#4B5563' },
    primary: { height: 54, marginTop: 8, borderRadius: 14, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
    primaryText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
    secondary: { alignItems: 'center', paddingVertical: 14 },
    secondaryText: { fontFamily: FONT.bold, fontSize: 15, color: GREEN },
  }),
);
